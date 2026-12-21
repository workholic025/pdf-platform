import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any

from jose import JWTError, jwt
from passlib.context import CryptContext

from app.core.config import settings

_pwd = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(password: str) -> str:
    return _pwd.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    return _pwd.verify(plain, hashed)


def create_access_token(
    subject: Any,
    expires_delta: timedelta | None = None,
    extra_claims: dict | None = None,
) -> str:
    exp = datetime.now(timezone.utc) + (
        expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    payload: dict = {"sub": str(subject), "exp": exp}
    if extra_claims:
        payload.update(extra_claims)
    return jwt.encode(payload, settings.SECRET_KEY, algorithm="HS256")


def create_pending_token(subject: Any) -> str:
    """Short-lived token (5 min) used during 2FA login flow."""
    return create_access_token(
        subject,
        expires_delta=timedelta(minutes=5),
        extra_claims={"scope": "2fa_pending"},
    )


def decode_access_token(token: str) -> str | None:
    """Returns user-id string on valid full-access token, None otherwise."""
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=["HS256"])
        if payload.get("scope") == "2fa_pending":
            return None
        return payload.get("sub")
    except JWTError:
        return None


def decode_pending_token(token: str) -> str | None:
    """Returns user-id from a 2FA pending token, None otherwise."""
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=["HS256"])
        if payload.get("scope") != "2fa_pending":
            return None
        return payload.get("sub")
    except JWTError:
        return None


def generate_refresh_token() -> str:
    return secrets.token_urlsafe(48)


def hash_refresh_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def generate_reset_token() -> str:
    return secrets.token_urlsafe(32)


def generate_verification_token() -> str:
    return secrets.token_urlsafe(32)


def generate_backup_codes() -> tuple[list[str], list[str]]:
    """Return (plain_codes, hashed_codes). Plain codes are shown once; hashed are stored."""
    plain = [
        secrets.token_hex(4).upper() + "-" + secrets.token_hex(4).upper()
        for _ in range(8)
    ]
    hashed = [hashlib.sha256(c.encode()).hexdigest() for c in plain]
    return plain, hashed


def consume_backup_code(code: str, stored_hashes: list) -> list | None:
    """Return updated hash list with the matched code removed, or None if no match."""
    target = hashlib.sha256(code.strip().upper().encode()).hexdigest()
    if target in stored_hashes:
        return [h for h in stored_hashes if h != target]
    return None
