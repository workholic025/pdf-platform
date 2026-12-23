"""One shared slowapi Limiter for the whole app.

Previously main.py, auth.py and tasks.py each built their own Limiter, each with its own
in-memory counters (and none shared across workers). Import `limiter` from here instead.

Set RATE_LIMIT_REDIS=true (and REDIS_URL) in production so limits are shared across all
workers/instances; it falls back to in-memory counting if Redis is unreachable.
"""
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.core.config import settings

limiter = Limiter(
    key_func=get_remote_address,
    default_limits=["200/minute"],
    storage_uri=settings.REDIS_URL if settings.RATE_LIMIT_REDIS else "memory://",
    in_memory_fallback_enabled=True,
)
