"""
FastAPI dependency functions shared across all routers.
"""

import uuid

from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import decode_access_token
from app.db.models import User
from app.db.session import get_db

_bearer = HTTPBearer(auto_error=False)


async def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: AsyncSession = Depends(get_db),
) -> User | None:
    """Returns the authenticated User or None for anonymous requests.

    Checks (in order) and falls back if a token is expired/invalid:
    1. Authorization: Bearer <token> header  — API / XHR calls
    2. ?token=<token> query param            — fresh token on browser download links
    3. doxpdf_token cookie                   — fallback for direct browser GETs
    """
    candidates = [
        credentials.credentials if credentials else None,
        request.query_params.get("token"),
        request.cookies.get("doxpdf_token"),
    ]

    user_id_str: str | None = None
    for raw_token in candidates:
        if not raw_token:
            continue
        user_id_str = decode_access_token(raw_token)
        if user_id_str:
            break

    if not user_id_str:
        return None
    try:
        uid = uuid.UUID(user_id_str)
    except ValueError:
        return None
    result = await db.execute(select(User).where(User.id == uid))
    return result.scalar_one_or_none()

async def require_user(
    user: User | None = Depends(get_current_user),
) -> User:
    """Raises 401 if the request is not authenticated."""
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required.")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is disabled.")
    return user


def get_client_ip(request: Request) -> str:
    xff = request.headers.get("X-Forwarded-For")
    if xff:
        return xff.split(",")[0].strip()
    return request.client.host if request.client else ""
