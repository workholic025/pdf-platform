import asyncio
import contextlib
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from app.api.v1.router import api_router
from app.core.config import settings
from app.db.base import Base
from app.db.session import engine
from app.workers.cleanup import purge_expired_files_sync

# ── Rate limiter ──────────────────────────────────────────────────────────────
# Key by IP address. Limits:
#   • POST /tasks/*  → 60 requests/minute per IP  (tool calls)
#   • GET  /tasks/*  → 120 requests/minute per IP (status polls + downloads)
# Individual endpoints can override with their own @limiter.limit() decorator.
limiter = Limiter(key_func=get_remote_address, default_limits=["200/minute"])


async def _cleanup_loop() -> None:
    """Fallback cleanup loop — runs every 60 s inside the FastAPI process.

    This ensures expired files are purged even when Celery Beat is not running
    (e.g. local dev without Redis). When Celery Beat IS running both paths fire;
    purge_expired_files_sync() is idempotent so double-runs are harmless.
    """
    while True:
        await asyncio.sleep(60)
        try:
            await asyncio.to_thread(purge_expired_files_sync)
        except Exception:
            pass  # never let cleanup crash the server


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    cleanup_task = asyncio.create_task(_cleanup_loop())
    try:
        yield
    finally:
        cleanup_task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await cleanup_task


app = FastAPI(title=settings.APP_NAME, lifespan=lifespan)

# Attach limiter to app state so SlowAPI middleware can find it
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.CORS_ORIGINS.split(",")],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)
app.include_router(api_router, prefix="/api/v1")


@app.get("/health")
async def health_check():
    return {"status": "ok", "env": settings.ENV}
