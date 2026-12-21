"""
Auth endpoints — register, login, Google OAuth, 2FA, password reset, sessions.
"""

import uuid
import logging
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Body, Cookie, Depends, HTTPException, Request, Response
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_client_ip, get_current_user, require_user
from app.core.limits import get_limits
from app.core.security import (
    consume_backup_code,
    create_access_token,
    create_pending_token,
    decode_pending_token,
    generate_backup_codes,
    generate_refresh_token,
    generate_reset_token,
    generate_verification_token,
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

# Rate limiter — shared with main.py via app.state
from slowapi import Limiter
from slowapi.util import get_remote_address

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["Auth"])

limiter = Limiter(key_func=get_remote_address)

# Brute-force: max 10 failures before 15-minute lockout
_MAX_FAILURES = 10
_LOCKOUT_MINUTES = 15


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


# ── Cookie helpers ────────────────────────────────────────────────────────────

def _set_refresh_cookie(response: Response, raw_token: str) -> None:
    response.set_cookie(
        key="doxpdf_refresh",
        value=raw_token,
        httponly=True,
        samesite="lax",
        secure=(settings.ENV != "development"),
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400,
        path="/api/v1/auth",
    )


def _clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(
        key="doxpdf_refresh",
        path="/api/v1/auth",
        httponly=True,
        samesite="lax",
        secure=(settings.ENV != "development"),
    )


# ── Session + activity helpers ────────────────────────────────────────────────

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


async def _log_activity(
    user_id: uuid.UUID, action: str, description: str, ip: str, db: AsyncSession
) -> None:
    db.add(ActivityLog(user_id=user_id, action=action, description=description, ip_address=ip))
    await db.commit()


# ── Email helpers ─────────────────────────────────────────────────────────────

def _send_email(to: str, subject: str, body: str) -> None:
    """Send a plain-text email if SMTP is configured; log a warning otherwise."""
    if not settings.SMTP_HOST:
        logger.warning(
            "[DEV] SMTP not configured — email not sent to %s. "
            "Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, FROM_EMAIL in .env.",
            to,
        )
        logger.info("[DEV] %s body: %s", subject, body)
        return
    try:
        import smtplib
        from email.mime.text import MIMEText
        msg = MIMEText(body)
        msg["Subject"] = subject
        msg["From"] = settings.FROM_EMAIL
        msg["To"] = to
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as smtp:
            smtp.starttls()
            smtp.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            smtp.send_message(msg)
    except Exception as e:
        logger.error("Failed to send email to %s: %r", to, e)


# ── Register ──────────────────────────────────────────────────────────────────

@router.post("/register", response_model=TokenResponse, status_code=201)
@limiter.limit("5/minute")
async def register(
    request: Request,
    response: Response,
    body: RegisterRequest,
    db: AsyncSession = Depends(get_db),
):
    existing = await db.execute(select(User).where(User.email == body.email.lower()))
    if existing.scalar_one_or_none():
        raise HTTPException(400, "Email already registered.")

    ver_token = generate_verification_token()
    user = User(
        email=body.email.lower(),
        password_hash=hash_password(body.password),
        full_name=body.full_name,
        plan_tier="free",
        is_active=True,
        verification_token=ver_token,
        verification_token_expires=utcnow() + timedelta(hours=24),
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)

    verify_link = f"{settings.FRONTEND_URL}/verify-email?token={ver_token}"
    _send_email(
        user.email,
        "DoxPDF — Verify your email",
        f"Welcome to DoxPDF! Please verify your email address:\n\n{verify_link}\n\nExpires in 24 hours.",
    )

    ip = get_client_ip(request)
    ua = request.headers.get("user-agent", "")
    access_token = create_access_token(str(user.id))
    refresh_token = await _create_session(user, db, ip, ua)
    _set_refresh_cookie(response, refresh_token)
    await _log_activity(user.id, "register", "Account created", ip, db)

    return TokenResponse(
        access_token=access_token,
        user=UserOut.model_validate(user),
    )


# ── Login ─────────────────────────────────────────────────────────────────────

@router.post("/login", response_model=TokenResponse)
@limiter.limit("5/minute")
async def login(
    request: Request,
    response: Response,
    body: LoginRequest,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(User).where(User.email == body.email.lower()))
    user = result.scalar_one_or_none()

    # Unified "invalid" response — no user enumeration
    if not user or not user.password_hash:
        raise HTTPException(401, "Invalid email or password.")
    if not user.is_active:
        raise HTTPException(403, "Account is disabled.")

    # Brute-force lockout check
    if user.locked_until and user.locked_until > utcnow():
        wait = int((user.locked_until - utcnow()).total_seconds() / 60) + 1
        raise HTTPException(
            423,
            f"Account temporarily locked due to too many failed attempts. "
            f"Try again in {wait} minute(s).",
        )

    if not verify_password(body.password, user.password_hash):
        user.failed_login_count = (user.failed_login_count or 0) + 1
        if user.failed_login_count >= _MAX_FAILURES:
            user.locked_until = utcnow() + timedelta(minutes=_LOCKOUT_MINUTES)
            user.failed_login_count = 0
        await db.commit()
        raise HTTPException(401, "Invalid email or password.")

    # Successful auth — reset counters
    user.failed_login_count = 0
    user.locked_until = None
    await db.commit()

    ip = get_client_ip(request)
    ua = request.headers.get("user-agent", "")

    # 2FA required — return pending token only
    if user.totp_enabled:
        pending = create_pending_token(str(user.id))
        return TokenResponse(totp_required=True, pending_token=pending)

    access_token = create_access_token(str(user.id))
    refresh_token = await _create_session(user, db, ip, ua)
    _set_refresh_cookie(response, refresh_token)
    await _log_activity(user.id, "login", "Signed in with email", ip, db)

    return TokenResponse(
        access_token=access_token,
        user=UserOut.model_validate(user),
    )


# ── Google OAuth ──────────────────────────────────────────────────────────────

@router.post("/google", response_model=TokenResponse)
async def google_auth(
    body: GoogleAuthRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    """Verify a Google ID token and sign in or create account."""
    google_id: str | None = None
    email: str = ""
    name: str | None = None
    avatar: str | None = None

    # Try google-auth library first (proper signature verification)
    try:
        from google.oauth2 import id_token as google_id_token
        from google.auth.transport import requests as google_requests
        req = google_requests.Request()
        info = google_id_token.verify_oauth2_token(
            body.id_token,
            req,
            audience=settings.GOOGLE_CLIENT_ID or None,
        )
        google_id = info.get("sub")
        email = info.get("email", "").lower()
        name = info.get("name")
        avatar = info.get("picture")
    except ImportError:
        # Fallback: tokeninfo endpoint (deprecated but functional)
        logger.warning(
            "google-auth not installed — falling back to tokeninfo endpoint. "
            "Install it with: pip install google-auth"
        )
        try:
            import httpx
            async with httpx.AsyncClient() as client:
                resp = await client.get(
                    f"https://oauth2.googleapis.com/tokeninfo?id_token={body.id_token}"
                )
            if resp.status_code != 200:
                raise HTTPException(401, "Invalid Google token.")
            info = resp.json()
            if settings.GOOGLE_CLIENT_ID and info.get("aud") != settings.GOOGLE_CLIENT_ID:
                raise HTTPException(401, "Token audience mismatch.")
            google_id = info.get("sub")
            email = info.get("email", "").lower()
            name = info.get("name")
            avatar = info.get("picture")
        except HTTPException:
            raise
        except Exception as e:
            logger.warning("Google token verification failed: %r", e)
            raise HTTPException(401, "Google token verification failed.")
    except Exception as e:
        logger.warning("google-auth verification failed: %r", e)
        raise HTTPException(401, "Google token verification failed.")

    if not email or not google_id:
        raise HTTPException(400, "Incomplete Google token payload.")

    # Find by google_id or email
    result = await db.execute(select(User).where(User.google_id == google_id))
    user = result.scalar_one_or_none()
    if not user:
        result = await db.execute(select(User).where(User.email == email))
        user = result.scalar_one_or_none()

    if user:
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
            is_verified=True,  # Google email is verified by definition
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)

    ip = get_client_ip(request)
    ua = request.headers.get("user-agent", "")
    access_token = create_access_token(str(user.id))
    refresh_token = await _create_session(user, db, ip, ua)
    _set_refresh_cookie(response, refresh_token)
    await _log_activity(user.id, "login_google", "Signed in with Google", ip, db)

    return TokenResponse(
        access_token=access_token,
        user=UserOut.model_validate(user),
    )


# ── Refresh ───────────────────────────────────────────────────────────────────

@router.post("/refresh", response_model=AccessTokenResponse)
async def refresh(
    request: Request,
    response: Response,
    body: RefreshTokenRequest | None = Body(default=None),
    db: AsyncSession = Depends(get_db),
):
    # Prefer HttpOnly cookie; fall back to request body for backwards compat
    raw = request.cookies.get("doxpdf_refresh")
    if not raw and body:
        raw = body.refresh_token
    if not raw:
        raise HTTPException(401, "Refresh token required.")

    token_hash = hash_refresh_token(raw)
    result = await db.execute(
        select(UserSession).where(
            UserSession.refresh_token_hash == token_hash,
            UserSession.is_active == True,
            UserSession.expires_at > utcnow(),
        )
    )
    session = result.scalar_one_or_none()
    if not session:
        _clear_refresh_cookie(response)
        raise HTTPException(401, "Invalid or expired refresh token.")

    session.last_used_at = utcnow()
    await db.commit()

    # Rotate: issue a fresh refresh token and update the cookie
    new_raw = generate_refresh_token()
    session.refresh_token_hash = hash_refresh_token(new_raw)
    await db.commit()
    _set_refresh_cookie(response, new_raw)

    access_token = create_access_token(str(session.user_id))
    return AccessTokenResponse(access_token=access_token)


# ── Logout ────────────────────────────────────────────────────────────────────

@router.post("/logout")
async def logout(
    request: Request,
    response: Response,
    body: RefreshTokenRequest | None = Body(default=None),
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    raw = request.cookies.get("doxpdf_refresh")
    if not raw and body:
        raw = body.refresh_token
    if raw:
        token_hash = hash_refresh_token(raw)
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
    _clear_refresh_cookie(response)
    return {"message": "Logged out."}


@router.post("/logout-all")
async def logout_all(
    response: Response,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(UserSession).where(
            UserSession.user_id == user.id, UserSession.is_active == True
        )
    )
    sessions = result.scalars().all()
    for s in sessions:
        s.is_active = False
    await db.commit()
    _clear_refresh_cookie(response)
    return {"message": f"Revoked {len(sessions)} session(s)."}


# ── Password reset ────────────────────────────────────────────────────────────

@router.post("/forgot-password")
@limiter.limit("3/minute")
async def forgot_password(
    request: Request,
    body: ForgotPasswordRequest,
    db: AsyncSession = Depends(get_db),
):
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
    _send_email(
        user.email,
        "DoxPDF — Password Reset",
        f"Reset your DoxPDF password:\n\n{reset_link}\n\nExpires in 1 hour.",
    )
    return {"message": "If that email is registered, a reset link has been sent."}


@router.post("/reset-password")
async def reset_password(
    body: ResetPasswordRequest, db: AsyncSession = Depends(get_db)
):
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
    # Reset any lockout on successful password change
    user.failed_login_count = 0
    user.locked_until = None
    await db.commit()
    return {"message": "Password updated successfully."}


# ── Email verification ────────────────────────────────────────────────────────

@router.post("/verify-email")
async def verify_email(
    token: str = Body(..., embed=True),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(User).where(User.verification_token == token)
    )
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(400, "Invalid verification token.")
    if user.verification_token_expires and user.verification_token_expires < utcnow():
        raise HTTPException(400, "Verification link has expired. Request a new one.")
    if user.is_verified:
        return {"message": "Email already verified."}

    user.is_verified = True
    user.verification_token = None
    user.verification_token_expires = None
    await db.commit()
    return {"message": "Email verified successfully."}


@router.post("/resend-verification")
@limiter.limit("3/minute")
async def resend_verification(
    request: Request,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    if user.is_verified:
        raise HTTPException(400, "Email is already verified.")

    ver_token = generate_verification_token()
    user.verification_token = ver_token
    user.verification_token_expires = utcnow() + timedelta(hours=24)
    await db.commit()

    verify_link = f"{settings.FRONTEND_URL}/verify-email?token={ver_token}"
    _send_email(
        user.email,
        "DoxPDF — Verify your email",
        f"Verify your DoxPDF email address:\n\n{verify_link}\n\nExpires in 24 hours.",
    )
    return {"message": "Verification email sent."}


# ── 2FA ───────────────────────────────────────────────────────────────────────

@router.post("/2fa/setup", response_model=TotpSetupResponse)
async def setup_2fa(
    user: User = Depends(require_user), db: AsyncSession = Depends(get_db)
):
    import pyotp
    secret = pyotp.random_base32()
    totp = pyotp.TOTP(secret)
    uri = totp.provisioning_uri(user.email, issuer_name="DoxPDF")

    plain_codes, hashed_codes = generate_backup_codes()
    user.totp_secret = secret
    user.totp_backup_codes = hashed_codes
    await db.commit()

    return TotpSetupResponse(secret=secret, uri=uri, backup_codes=plain_codes)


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
    user.totp_backup_codes = []
    await db.commit()
    return {"message": "Two-factor authentication disabled."}


@router.post("/2fa/validate", response_model=TokenResponse)
async def validate_2fa(
    body: TotpValidateRequest,
    request: Request,
    response: Response,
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

    # Try TOTP code first, then backup code
    if body.backup_code:
        updated = consume_backup_code(body.backup_code, user.totp_backup_codes or [])
        if updated is None:
            raise HTTPException(400, "Invalid backup code.")
        user.totp_backup_codes = updated
        await db.commit()
    elif body.code:
        totp = pyotp.TOTP(user.totp_secret)
        if not totp.verify(body.code, valid_window=1):
            raise HTTPException(400, "Invalid TOTP code.")
    else:
        raise HTTPException(400, "Provide either a TOTP code or backup code.")

    ip = get_client_ip(request)
    ua = request.headers.get("user-agent", "")
    access_token = create_access_token(str(user.id))
    refresh_token = await _create_session(user, db, ip, ua)
    _set_refresh_cookie(response, refresh_token)
    await _log_activity(user.id, "login_2fa", "Signed in with 2FA", ip, db)

    return TokenResponse(
        access_token=access_token,
        user=UserOut.model_validate(user),
    )


# ── Profile / account ─────────────────────────────────────────────────────────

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
async def get_my_sessions(
    user: User = Depends(require_user), db: AsyncSession = Depends(get_db)
):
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
        select(UserSession).where(
            UserSession.id == session_id, UserSession.user_id == user.id
        )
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
