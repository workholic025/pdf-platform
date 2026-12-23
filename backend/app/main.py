import asyncio
import contextlib
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from app.api.v1.router import api_router
from app.core.config import settings
from app.db.base import Base
from app.db.session import engine
from app.core.logging_config import RequestLogMiddleware, init_sentry, request_id_var, setup_logging
from app.workers.cleanup import purge_expired

setup_logging()
init_sentry()
log = logging.getLogger("doxpdf")

# ── Rate limiter ──────────────────────────────────────────────────────────────
# Key by IP address. Limits:
#   • POST /tasks/*  → 60 requests/minute per IP  (tool calls)
#   • GET  /tasks/*  → 120 requests/minute per IP (status polls + downloads)
# Individual endpoints can override with their own @limiter.limit() decorator.
from app.core.limiter import limiter  # noqa: E402  (shared instance)


async def _cleanup_loop() -> None:
    """Purge expired files on startup, then every CLEANUP_INTERVAL_MINUTES.

    Deletes outputs past `expires_at` (marking tasks `expired`), fails stuck jobs and
    sweeps orphaned files older than 48 h from temp_storage/. Runs inside the API
    process so it works without Celery Beat; purge_expired() is idempotent, so it is
    harmless if Celery Beat runs it too.
    """
    while True:
        try:
            await purge_expired()
        except asyncio.CancelledError:
            raise
        except Exception:
            log.exception("cleanup pass failed")  # never let cleanup crash the server
        await asyncio.sleep(settings.CLEANUP_INTERVAL_MINUTES * 60)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Development convenience. In production the schema is managed by Alembic migrations
    # (`alembic upgrade head`), so the app never alters tables on its own.
    auto_create = settings.AUTO_CREATE_TABLES
    if auto_create is None:
        auto_create = settings.ENV.lower() not in {"production", "prod"}
    if auto_create:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
    else:
        log.info("AUTO_CREATE_TABLES off — expecting the schema to be migrated with Alembic")
    cleanup_task = asyncio.create_task(_cleanup_loop())
    try:
        yield
    finally:
        cleanup_task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await cleanup_task


# Interactive API docs / schema are for development only — don't publish the API map in production.
_PROD = settings.ENV.lower() in {"production", "prod"}
app = FastAPI(
    title=settings.APP_NAME,
    lifespan=lifespan,
    docs_url=None if _PROD else "/docs",
    redoc_url=None if _PROD else "/redoc",
    openapi_url=None if _PROD else "/openapi.json",
)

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
    expose_headers=["X-Request-ID", "Content-Disposition"],
)
# Added last = outermost user middleware: logs every request (incl. CORS preflights) with an ID.
app.add_middleware(RequestLogMiddleware)
app.include_router(api_router, prefix="/api/v1")


@app.exception_handler(Exception)
async def _unhandled_error(request: Request, exc: Exception):
    """Any unexpected error → clean JSON the frontend can show, never a bare 500 page.

    ServerErrorMiddleware runs outside CORSMiddleware, so add the CORS headers here or
    the browser would hide the message behind a generic network error.
    """
    rid = request.scope.get("state", {}).get("request_id", "-")
    request_id_var.set(rid)   # the request middleware's context is already gone at this point
    log.exception("Unhandled error on %s %s", request.method, request.url.path)
    headers = {}
    origin = request.headers.get("origin")
    if origin and origin in [o.strip() for o in settings.CORS_ORIGINS.split(",")]:
        headers = {"Access-Control-Allow-Origin": origin, "Access-Control-Allow-Credentials": "true", "Vary": "Origin"}
    return JSONResponse(
        status_code=500,
        content={"detail": "Something went wrong on the server. Please try again.", "request_id": rid},
        headers={**headers, "X-Request-ID": rid},
    )


@app.get("/health")
async def health_check():
    return {"status": "ok", "env": settings.ENV}
