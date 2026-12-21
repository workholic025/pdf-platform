import time
from pathlib import Path
from app.core.config import settings
from app.workers.celery_app import celery_app


def purge_expired_files_sync() -> dict:
    """Delete expired files and empty subdirectories from local storage.

    Called by both the Celery beat task and the FastAPI lifespan fallback,
    so cleanup always runs even when Celery Beat is not available.

    Safety guard: will never delete files newer than FILE_TTL_MINUTES to
    prevent accidental mass deletion if the system clock shifts or the
    setting is misconfigured.  A minimum of 5 minutes is enforced.
    """
    storage_dir = Path(settings.LOCAL_STORAGE_PATH)
    if not storage_dir.exists():
        return {"deleted": 0, "dirs_removed": 0}

    now = time.time()
    # Enforce a floor of 5 minutes so a misconfigured TTL_MINUTES=0 won't
    # nuke every file on disk.
    ttl_seconds = max(settings.FILE_TTL_MINUTES * 60, 300)
    deleted = 0

    for file_path in storage_dir.rglob("*"):
        if file_path.is_file() and (now - file_path.stat().st_mtime) > ttl_seconds:
            file_path.unlink(missing_ok=True)
            deleted += 1

    # Remove empty subdirectories bottom-up (deepest first) so a directory
    # that contained only expired files is also cleaned up.
    dirs_removed = 0
    for d in sorted(storage_dir.rglob("*"), key=lambda p: len(p.parts), reverse=True):
        if d.is_dir() and d != storage_dir:
            try:
                d.rmdir()  # raises OSError if not empty — that's fine
                dirs_removed += 1
            except OSError:
                pass

    return {"deleted": deleted, "dirs_removed": dirs_removed}


@celery_app.task(name="app.workers.cleanup.purge_expired_files")
def purge_expired_files() -> dict:
    return purge_expired_files_sync()
