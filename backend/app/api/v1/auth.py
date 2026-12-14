"""
Auth endpoints — register, login, Google OAuth, 2FA, password reset, sessions.
"""

import uuid
import logging
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_client_ip, get_current_user, require_user
from app.core.limits import get_limits
from app.core.security import (
    create_access_token,
    create_pending_token,
    decode_pending_token,
    generate_refresh_token,
    generate_reset_token,
    hash_password,
    hash_refresh_token,
    verify_password,
)
from app.core.config import settings
from app.db.models import ActivityLog, Task, UsageLog, User, UserSession
from app.db.session import get_db
from app.schemas.auth import (
    AccessTokenResponse,
    ChangePasswordRequest,
    ForgotPasswordRequest,
    GoogleAuthRequest,
    LoginRequest,
    RefreshTokenRequest,
    RegisterRequest,
    ResetPasswordRequest,
    TokenResponse,
    TotpDisableRequest,
    TotpSetupResponse,
    TotpValidateRequest,
    TotpVerifyRequest,
    UsageStatsOut,
    UserOut,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["Auth"])


def utcnow():
    return datetime.now(timezone.utc)


async def _create_session(user: User, db: AsyncSession, ip: str, ua: str) -> str:
    raw_token = generate_refresh_token()
    session = UserSession(
        user_id=user.id,
        refresh_token_hash=hash_refresh_token(raw_token),
        ip_address=ip,
        user_agent=ua,
        expires_at=utcnow() + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    db.add(session)
    await db.commit()
    return raw_token


async def _log_activity(user_id: uuid.UUID, action: str, description: str, ip: str, db: AsyncSession):
    db.add(ActivityLog(user_id=user_id, action=action, description=description, ip_address=ip))
    await db.commit()


@router.post("/register", response_model=TokenResponse, status_code=201)
async def register(body: RegisterRequest, request: Request, db: AsyncSession = Depends(get_db)):
    existing = await db.execute(select(User).where(User.email == body.email.lower()))
    if existing.scalar_one_or_none():
        raise HTTPException(400, "Email already registered.")

    user = User(
        email=body.email.lower(),
        password_hash=hash_password(body.password),
        full_name=body.full_name,
        plan_tier="free",
        is_active=True,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)

    ip = get_client_ip(request)
    ua = request.headers.get("user-agent", "")
    access_token = create_access_token(str(user.id))
    refresh_token = await _create_session(user, db, ip, ua)
    await _log_activity(user.id, "register", "Account created", ip, db)

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=UserOut.model_validate(user),
    )


@router.post("/login", response_model=TokenResponse)
async def login(body: LoginRequest, request: Request, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == body.email.lower()))
    user = result.scalar_one_or_none()

    if not user or not user.password_hash:
        raise HTTPException(401, "Invalid email or password.")
    if not verify_password(body.password, user.password_hash):
        raise HTTPException(401, "Invalid email or password.")
    if not user.is_active:
        raise HTTPException(403, "Account is disabled.")

    ip = get_client_ip(request)
    ua = request.headers.get("user-agent", "")

    # 2FA required — return pending token instead of full access token
    if user.totp_enabled:
        pending = create_pending_token(str(user.id))
        return TokenResponse(totp_required=True, pending_token=pending)

    access_token = create_access_token(str(user.id))
    refresh_token = await _create_session(user, db, ip, ua)
    await _log_activity(user.id, "login", "Signed in with email", ip, db)

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=UserOut.model_validate(user),
    )


@router.post("/google", response_model=TokenResponse)
async def google_auth(body: GoogleAuthRequest, request: Request, db: AsyncSession = Depends(get_db)):
    """Verify a Google ID token and sign in or create account."""
    try:
        import httpx
        async with httpx.AsyncClient() as client:
            resp = await client.get(
                f"https://oauth2.googleapis.com/tokeninfo?id_token={body.id_token}"
            )
        if resp.status_code != 200:
            raise HTTPException(401, "Invalid Google token.")
        info = resp.json()
    except ImportError:
        raise HTTPException(503, "Google OAuth not available (httpx not installed).")
    except Exception as e:
        logger.warning(f"Google token verification failed: {e}")
        raise HTTPException(401, "Google token verification failed.")

    # Validate audience if GOOGLE_CLIENT_ID is configured
    if settings.GOOGLE_CLIENT_ID and info.get("aud") != settings.GOOGLE_CLIENT_ID:
        raise HTTPException(401, "Token audience mismatch.")

    google_id = info.get("sub")
    email = info.get("email", "").lower()
    name = info.get("name")
    avatar = info.get("picture")

    if not email or not google_id:
        raise HTTPException(400, "Incomplete Google token payload.")

    # Find by google_id or email
    result = await db.execute(select(User).where(User.google_id == google_id))
    user = result.scalar_one_or_none()

    if not user:
        result = await db.execute(select(User).where(User.email == email))
        user = result.scalar_one_or_none()

    if user:
        # Update Google fields if needed
        if not user.google_id:
            user.google_id = google_id
            user.auth_provider = "google"
        if avatar and not user.avatar_url:
            user.avatar_url = avatar
        await db.commit()
        await db.refresh(user)
    else:
        user = User(
            email=email,
            google_id=google_id,
            full_name=name,
            avatar_url=avatar,
            auth_provider="google",
            plan_tier="free",
            is_active=True,
            is_verified=True,
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)

    ip = get_client_ip(request)
    ua = request.headers.get("user-agent", "")
    access_token = create_access_token(str(user.id))
    refresh_token = await _create_session(user, db, ip, ua)
    await _log_activity(user.id, "login_google", "Signed in with Google", ip, db)

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=UserOut.model_validate(user),
    )


@router.post("/refresh", response_model=AccessTokenResponse)
async def refresh(body: RefreshTokenRequest, request: Request, db: AsyncSession = Depends(get_db)):
    token_hash = hash_refresh_token(body.refresh_token)
    result = await db.execute(
        select(UserSession).where(
            UserSession.refresh_token_hash == token_hash,
            UserSession.is_active == True,
            UserSession.expires_at > utcnow(),
        )
    )
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(401, "Invalid or expired refresh token.")

    session.last_used_at = utcnow()
    await db.commit()

    access_token = create_access_token(str(session.user_id))
    return AccessTokenResponse(access_token=access_token)


@router.post("/logout")
async def logout(
    body: RefreshTokenRequest,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    token_hash = hash_refresh_token(body.refresh_token)
    result = await db.execute(
        select(UserSession).where(
            UserSession.refresh_token_hash == token_hash,
            UserSession.user_id == user.id,
        )
    )
    session = result.scalar_one_or_none()
    if session:
        session.is_active = False
        await db.commit()
    return {"message": "Logged out."}


@router.post("/logout-all")
async def logout_all(user: User = Depends(require_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(UserSession).where(UserSession.user_id == user.id, UserSession.is_active == True)
    )
    sessions = result.scalars().all()
    for s in sessions:
        s.is_active = False
    await db.commit()
    return {"message": f"Revoked {len(sessions)} session(s)."}


@router.post("/forgot-password")
async def forgot_password(body: ForgotPasswordRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == body.email.lower()))
    user = result.scalar_one_or_none()

    # Always return 200 to prevent email enumeration
    if not user or not user.password_hash:
        return {"message": "If that email is registered, a reset link has been sent."}

    token = generate_reset_token()
    user.reset_token = token
    user.reset_token_expires = utcnow() + timedelta(hours=1)
    await db.commit()

    reset_link = f"{settings.FRONTEND_URL}/reset-password?token={token}"

    # Try SMTP if configured; otherwise log for dev use
    if settings.SMTP_HOST:
        try:
            import smtplib
            from email.mime.text import MIMEText
            msg = MIMEText(f"Reset your DoxPDF password:\n\n{reset_link}\n\nExpires in 1 hour.")
            msg["Subject"] = "DoxPDF — Password Reset"
            msg["From"] = settings.FROM_EMAIL
            msg["To"] = user.email
            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as smtp:
                smtp.starttls()
                smtp.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
                smtp.send_message(msg)
        except Exception as e:
            logger.error(f"Failed to send reset email: {e}")
    else:
        logger.info(f"[DEV] Password reset link for {user.email}: {reset_link}")

    return {"message": "If that email is registered, a reset link has been sent."}


@router.post("/reset-password")
async def reset_password(body: ResetPasswordRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(User).where(
            User.reset_token == body.token,
            User.reset_token_expires > utcnow(),
        )
    )
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(400, "Invalid or expired reset token.")

    user.password_hash = hash_password(body.new_password)
    user.reset_token = None
    user.reset_token_expires = None
    await db.commit()
    return {"message": "Password updated successfully."}


# ── 2FA ──────────────────────────────────────────────────────────────────────

@router.post("/2fa/setup", response_model=TotpSetupResponse)
async def setup_2fa(user: User = Depends(require_user), db: AsyncSession = Depends(get_db)):
    import pyotp
    secret = pyotp.random_base32()
    totp = pyotp.TOTP(secret)
    uri = totp.provisioning_uri(user.email, issuer_name="DoxPDF")

    # Store temporarily (not enabled yet until verified)
    user.totp_secret = secret
    await db.commit()

    return TotpSetupResponse(secret=secret, uri=uri)


@router.post("/2fa/verify")
async def verify_2fa(
    body: TotpVerifyRequest,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    import pyotp
    if not user.totp_secret:
        raise HTTPException(400, "2FA setup not initiated. Call /auth/2fa/setup first.")
    totp = pyotp.TOTP(user.totp_secret)
    if not totp.verify(body.code, valid_window=1):
        raise HTTPException(400, "Invalid TOTP code.")
    user.totp_enabled = True
    await db.commit()
    return {"message": "Two-factor authentication enabled."}


@router.post("/2fa/disable")
async def disable_2fa(
    body: TotpDisableRequest,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    import pyotp
    if not user.totp_enabled or not user.totp_secret:
        raise HTTPException(400, "2FA is not enabled.")
    if not user.password_hash or not verify_password(body.password, user.password_hash):
        raise HTTPException(400, "Incorrect password.")
    totp = pyotp.TOTP(user.totp_secret)
    if not totp.verify(body.code, valid_window=1):
        raise HTTPException(400, "Invalid TOTP code.")
    user.totp_enabled = False
    user.totp_secret = None
    await db.commit()
    return {"message": "Two-factor authentication disabled."}


@router.post("/2fa/validate", response_model=TokenResponse)
async def validate_2fa(
    body: TotpValidateRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    import pyotp
    user_id_str = decode_pending_token(body.pending_token)
    if not user_id_str:
        raise HTTPException(401, "Invalid or expired session.")
    try:
        uid = uuid.UUID(user_id_str)
    except ValueError:
        raise HTTPException(401, "Invalid session.")

    result = await db.execute(select(User).where(User.id == uid))
    user = result.scalar_one_or_none()
    if not user or not user.is_active:
        raise HTTPException(401, "Account not found or disabled.")
    if not user.totp_enabled or not user.totp_secret:
        raise HTTPException(400, "2FA not enabled on this account.")

    totp = pyotp.TOTP(user.totp_secret)
    if not totp.verify(body.code, valid_window=1):
        raise HTTPException(400, "Invalid TOTP code.")

    ip = get_client_ip(request)
    ua = request.headers.get("user-agent", "")
    access_token = create_access_token(str(user.id))
    refresh_token = await _create_session(user, db, ip, ua)
    await _log_activity(user.id, "login_2fa", "Signed in with 2FA", ip, db)

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=UserOut.model_validate(user),
    )


# ── Existing endpoints ────────────────────────────────────────────────────────

@router.get("/me", response_model=UserOut)
async def get_me(user: User = Depends(require_user)):
    return UserOut.model_validate(user)


@router.patch("/me/password")
async def change_password(
    body: ChangePasswordRequest,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    if not user.password_hash or not verify_password(body.current_password, user.password_hash):
        raise HTTPException(400, "Current password is incorrect.")
    user.password_hash = hash_password(body.new_password)
    await db.commit()
    return {"message": "Password updated successfully."}


@router.get("/me/sessions")
async def get_my_sessions(user: User = Depends(require_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(UserSession).where(
            UserSession.user_id == user.id,
            UserSession.is_active == True,
            UserSession.expires_at > utcnow(),
        ).order_by(UserSession.last_used_at.desc())
    )
    sessions = result.scalars().all()
    return [
        {
            "id": str(s.id),
            "ip_address": s.ip_address,
            "user_agent": s.user_agent,
            "created_at": s.created_at.isoformat(),
            "last_used_at": s.last_used_at.isoformat(),
            "expires_at": s.expires_at.isoformat(),
        }
        for s in sessions
    ]


@router.delete("/me/sessions/{session_id}")
async def revoke_session(
    session_id: uuid.UUID,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(UserSession).where(UserSession.id == session_id, UserSession.user_id == user.id)
    )
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(404, "Session not found.")
    session.is_active = False
    await db.commit()
    return {"message": "Session revoked."}


@router.get("/me/usage", response_model=UsageStatsOut)
async def get_my_usage(
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    total_res = await db.execute(select(func.count()).where(UsageLog.user_id == user.id))
    total = total_res.scalar() or 0

    rows = await db.execute(
        select(UsageLog.tool_type, func.count().label("n"))
        .where(UsageLog.user_id == user.id)
        .group_by(UsageLog.tool_type)
    )
    by_tool = {r.tool_type: r.n for r in rows}

    limits = get_limits(user.plan_tier)
    return UsageStatsOut(
        total_tasks=total,
        tasks_by_tool=by_tool,
        plan_tier=user.plan_tier,
        max_file_mb=limits.max_file_mb,
        max_batch_files=limits.max_batch_files,
        daily_tasks_limit="unlimited" if limits.daily_tasks == 0 else str(limits.daily_tasks),
    )


@router.get("/me/tasks")
async def get_my_tasks(
    limit: int = 20,
    offset: int = 0,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    rows = await db.execute(
        select(Task)
        .where(Task.user_id == user.id)
        .order_by(Task.created_at.desc())
        .limit(min(limit, 100))
        .offset(offset)
    )
    tasks = rows.scalars().all()
    return [
        {
            "task_id": str(t.id),
            "tool_type": t.tool_type,
            "status": t.status,
            "created_at": t.created_at.isoformat(),
            "expires_at": t.expires_at.isoformat(),
            "download_url": f"/api/v1/tasks/{t.id}/download" if t.status == "completed" else None,
            "metadata": t.metadata_json,
        }
        for t in tasks
    ]
