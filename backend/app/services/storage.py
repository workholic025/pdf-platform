import gc
import os
import shutil
import time
import logging
from pathlib import Path
from app.core.config import settings

log = logging.getLogger("doxpdf.storage")


def _rmtree_retry(path: Path, attempts: int = 4, delay: float = 0.4) -> bool:
    """rmtree that survives Windows file locks (a PDF library may still hold the file
    open for a moment after an error). Returns True if the directory is gone."""
    for i in range(attempts):
        shutil.rmtree(path, ignore_errors=True)
        if not path.exists():
            return True
        gc.collect()                      # drop lingering file handles from dead frames
        time.sleep(delay * (i + 1))
    if path.exists():
        log.warning("could not fully delete %s (will be retried by the cleanup loop)", path)
    return not path.exists()


class StorageService:
    def __init__(self):
        self.mode = settings.STORAGE_MODE
        self.local_dir = Path(settings.LOCAL_STORAGE_PATH)
        self.local_dir.mkdir(parents=True, exist_ok=True)
        if self.mode == "r2":
            import boto3  # only needed when R2 storage is configured
            self.s3 = boto3.client(
                "s3",
                endpoint_url=settings.R2_ENDPOINT_URL,
                aws_access_key_id=settings.R2_ACCESS_KEY_ID,
                aws_secret_access_key=settings.R2_SECRET_ACCESS_KEY,
            )

    def save_bytes(self, key: str, data: bytes) -> str:
        if self.mode == "r2":
            self.s3.put_object(Bucket=settings.R2_BUCKET_NAME, Key=key, Body=data)
            return key
        path = self.local_dir / key
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        return str(path)

    def get_local_path(self, key: str) -> Path:
        return self.local_dir / key

    def delete_file(self, key: str) -> None:
        if self.mode == "r2":
            self.s3.delete_object(Bucket=settings.R2_BUCKET_NAME, Key=key)
            return
        path = self.local_dir / key
        if path.exists():
            os.remove(path)

    # ── Per-task directories: temp_storage/<task_id>/ ─────────────────────────

    def _safe_dir(self, path: Path) -> Path | None:
        """Return path only if it is a strict sub-directory of local_dir."""
        try:
            root = self.local_dir.resolve()
            p = path.resolve()
        except OSError:
            return None
        return p if p != root and root in p.parents else None

    def task_dir(self, task_id) -> Path:
        return self.local_dir / str(task_id)

    def delete_task_dir(self, task_id) -> None:
        """Remove a task's whole directory (input, scratch and output)."""
        if self.mode == "r2":
            return
        d = self._safe_dir(self.task_dir(task_id))
        if d and d.exists():
            _rmtree_retry(d)

    def delete_scratch(self, task_id, keep_key: str | None) -> None:
        """Delete everything in the task dir except the final output file."""
        if self.mode == "r2":
            return
        d = self._safe_dir(self.task_dir(task_id))
        if not d or not d.is_dir():
            return
        keep = self.local_dir.joinpath(keep_key).resolve() if keep_key else None
        for entry in d.iterdir():
            if keep is not None and entry.resolve() == keep:
                continue
            if entry.is_dir():
                shutil.rmtree(entry, ignore_errors=True)
            else:
                entry.unlink(missing_ok=True)
        if keep is None:
            shutil.rmtree(d, ignore_errors=True)

    def discard_path_dir(self, path: Path) -> None:
        """Delete the per-task dir that contains `path` (used on early validation failures)."""
        d = self._safe_dir(path.parent)
        if d and d.exists():
            _rmtree_retry(d, attempts=2, delay=0.2)


storage = StorageService()