import time
from pathlib import Path
from app.core.config import settings
from app.workers.celery_app import celery_app

@celery_app.task(name="app.workers.cleanup.purge_expired_files")
def purge_expired_files():
    storage_dir = Path(settings.LOCAL_STORAGE_PATH)
    if not storage_dir.exists():
        return {"deleted": 0}
    now = time.time()
    ttl_seconds = settings.FILE_TTL_MINUTES * 60
    deleted = 0
    for file_path in storage_dir.rglob("*"):
        if file_path.is_file() and (now - file_path.stat().st_mtime) > ttl_seconds:
            file_path.unlink(missing_ok=True)
            deleted += 1
    return {"deleted": deleted}