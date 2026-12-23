"""Expiry + disk cleanup for processed files.

Runs (a) once at startup and every CLEANUP_INTERVAL_MINUTES from the FastAPI
lifespan, and (b) from Celery Beat when a worker is deployed. It is idempotent,
so overlapping runs are harmless.

Each run:
1. Tasks whose ``expires_at`` has passed: delete their ``temp_storage/<task_id>/``
   directory and mark the row ``expired`` (downloads then answer 410 Gone).
2. Tasks stuck in ``pending``/``processing`` longer than STALE_TASK_MINUTES (server
   restarted mid-job, thread died): mark ``failed`` so the UI never spins forever,
   and delete their partial files.
3. Orphan sweep: anything in ``temp_storage/`` that no task owns and that has not
   been modified for ORPHAN_MAX_AGE_HOURS is removed, so disk never leaks.
"""
import asyncio
import logging
import os
import shutil
import time
from datetime import timedelta
from pathlib import Path

from sqlalchemy import select

from app.core.config import settings
from app.db.models import Task, utcnow
from app.services.storage import storage
from app.workers.celery_app import celery_app

log = logging.getLogger("doxpdf.cleanup")


def _newest_mtime(path: Path) -> float:
    """Most recent mtime of a file, or of anything inside a directory."""
    try:
        newest = path.stat().st_mtime
    except OSError:
        return 0.0
    if path.is_dir():
        for root, dirs, files in os.walk(path):
            for name in files + dirs:
                try:
                    newest = max(newest, os.stat(os.path.join(root, name)).st_mtime)
                except OSError:
                    pass
    return newest


def sweep_orphans(now: float | None = None) -> int:
    """Remove untracked entries in temp_storage older than the orphan age. Returns count."""
    root = Path(settings.LOCAL_STORAGE_PATH)
    if not root.exists():
        return 0
    now = now or time.time()
    # Never sweep younger than the TTL, or a longer-than-48h TTL would lose live outputs.
    max_age = max(settings.ORPHAN_MAX_AGE_HOURS * 3600, settings.FILE_TTL_MINUTES * 60)
    removed = 0
    for entry in root.iterdir():
        if entry.name.startswith("."):          # .gitkeep etc.
            continue
        if now - _newest_mtime(entry) <= max_age:
            continue
        try:
            if entry.is_dir():
                shutil.rmtree(entry, ignore_errors=True)
            else:
                entry.unlink(missing_ok=True)
            removed += 1
        except OSError as exc:
            log.warning("orphan sweep could not remove %s: %s", entry, exc)
    return removed


async def purge_expired(session_factory=None) -> dict:
    """Run one full cleanup pass. Safe to call concurrently / repeatedly."""
    if session_factory is None:
        from app.db.session import AsyncSessionLocal as session_factory

    now = utcnow()
    expired = failed = 0
    async with session_factory() as db:
        # 1) expired outputs ─────────────────────────────────────────────────
        rows = (await db.execute(
            select(Task).where(Task.expires_at < now, Task.status != "expired").limit(1000)
        )).scalars().all()
        for t in rows:
            await asyncio.to_thread(storage.delete_task_dir, t.id)
            if t.output_key:   # legacy flat-file keys
                await asyncio.to_thread(storage.delete_file, t.output_key)
            t.status = "expired"
            expired += 1

        # 2) stuck jobs ──────────────────────────────────────────────────────
        stale_before = now - timedelta(minutes=settings.STALE_TASK_MINUTES)
        stuck = (await db.execute(
            select(Task).where(
                Task.status.in_(("pending", "processing")), Task.created_at < stale_before
            ).limit(1000)
        )).scalars().all()
        for t in stuck:
            await asyncio.to_thread(storage.delete_task_dir, t.id)
            t.status = "failed"
            t.metadata_json = {**(t.metadata_json or {}),
                               "error": "Processing did not finish (the server restarted or the job timed out). Please try again."}
            failed += 1
        # failed tasks whose files could not be removed at the time (locked / timed out)
        leftovers = (await db.execute(
            select(Task).where(Task.status == "failed", Task.created_at > now - timedelta(days=3)).limit(1000)
        )).scalars().all()
        for t in leftovers:
            if storage.task_dir(t.id).exists():
                await asyncio.to_thread(storage.delete_task_dir, t.id)
        await db.commit()

    # 3) orphans on disk ─────────────────────────────────────────────────────
    orphans = await asyncio.to_thread(sweep_orphans)
    stats = {"expired_tasks": expired, "stalled_tasks": failed, "orphans_removed": orphans}
    if any(stats.values()):
        log.info("cleanup: %s", stats)
    return stats


def purge_expired_files_sync() -> dict:
    """Synchronous entry point (Celery beat / scripts). Uses its own DB engine."""
    from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
    from sqlalchemy.pool import NullPool

    async def _go() -> dict:
        eng = create_async_engine(settings.DATABASE_URL, poolclass=NullPool)
        try:
            factory = async_sessionmaker(bind=eng, class_=AsyncSession, expire_on_commit=False)
            return await purge_expired(factory)
        finally:
            await eng.dispose()

    return asyncio.run(_go())


@celery_app.task(name="app.workers.cleanup.purge_expired_files")
def purge_expired_files() -> dict:
    return purge_expired_files_sync()
