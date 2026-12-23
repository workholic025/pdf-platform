from celery import Celery
from app.core.config import settings

celery_app = Celery(
    "pdf_workers",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
    include=["app.workers.pdf_tasks", "app.workers.cleanup"],
)
celery_app.conf.beat_schedule = {
    "cleanup-expired-files-every-30-min": {
        "task": "app.workers.cleanup.purge_expired_files",
        "schedule": 30 * 60.0,
    }
}
celery_app.conf.timezone = "UTC"