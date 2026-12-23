"""Logging, request IDs and optional Sentry error reporting.

* LOG_LEVEL   — DEBUG/INFO/WARNING … (default INFO)
* LOG_JSON    — one JSON object per line (default: true when ENV=production)
* SENTRY_DSN  — set to enable Sentry; unset = fully disabled, nothing is sent anywhere
"""
import contextvars
import json
import logging
import re
import sys
import time
import uuid

from app.core.config import settings

request_id_var: contextvars.ContextVar[str] = contextvars.ContextVar("request_id", default="-")
_SAFE_ID = re.compile(r"^[A-Za-z0-9._-]{8,64}$")


class _RequestIdFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        record.request_id = request_id_var.get()
        return True


class _JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        data = {
            "ts": self.formatTime(record, "%Y-%m-%dT%H:%M:%S%z"),
            "level": record.levelname,
            "logger": record.name,
            "msg": record.getMessage(),
            "request_id": getattr(record, "request_id", "-"),
        }
        if record.exc_info:
            data["exc"] = self.formatException(record.exc_info)
        return json.dumps(data, ensure_ascii=False)


def setup_logging() -> None:
    use_json = settings.LOG_JSON if settings.LOG_JSON is not None else settings.ENV.lower() in {"production", "prod"}
    handler = logging.StreamHandler(sys.stdout)
    handler.addFilter(_RequestIdFilter())
    handler.setFormatter(
        _JsonFormatter()
        if use_json
        else logging.Formatter("%(asctime)s %(levelname)-7s [%(request_id)s] %(name)s: %(message)s", "%H:%M:%S")
    )
    root = logging.getLogger()
    root.handlers[:] = [handler]
    root.setLevel(settings.LOG_LEVEL.upper())
    # uvicorn's own access log is replaced by RequestLogMiddleware (adds request id + timing)
    logging.getLogger("uvicorn.access").disabled = True
    logging.getLogger("uvicorn.error").handlers[:] = []
    logging.getLogger("uvicorn.error").propagate = True
    for noisy in ("httpx", "httpcore", "multipart", "PIL", "pdfminer"):
        logging.getLogger(noisy).setLevel(logging.WARNING)


def init_sentry() -> bool:
    if not settings.SENTRY_DSN:
        return False
    try:
        import sentry_sdk
    except ImportError:
        logging.getLogger("doxpdf").warning("SENTRY_DSN is set but sentry-sdk is not installed")
        return False
    sentry_sdk.init(
        dsn=settings.SENTRY_DSN,
        environment=settings.ENV,
        traces_sample_rate=settings.SENTRY_TRACES_SAMPLE_RATE,
        send_default_pii=False,   # no cookies / auth headers / IPs
    )
    return True


class RequestLogMiddleware:
    """Pure-ASGI middleware: assigns/propagates X-Request-ID and logs one line per request."""

    def __init__(self, app):
        self.app = app
        self.log = logging.getLogger("doxpdf.access")

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)

        incoming = dict(scope["headers"]).get(b"x-request-id", b"").decode("latin-1")
        rid = incoming if _SAFE_ID.match(incoming) else uuid.uuid4().hex[:16]
        scope.setdefault("state", {})["request_id"] = rid   # for exception handlers (outside this middleware)
        token = request_id_var.set(rid)
        start = time.perf_counter()
        status = {"code": 500}

        async def send_wrapper(message):
            if message["type"] == "http.response.start":
                status["code"] = message["status"]
                message.setdefault("headers", []).append((b"x-request-id", rid.encode()))
            await send(message)

        try:
            await self.app(scope, receive, send_wrapper)
        finally:
            path = scope.get("path", "")
            if path != "/health":
                ms = (time.perf_counter() - start) * 1000
                level = logging.WARNING if status["code"] >= 500 else logging.INFO
                self.log.log(level, "%s %s -> %s (%.0f ms)", scope.get("method"), path, status["code"], ms)
            request_id_var.reset(token)
