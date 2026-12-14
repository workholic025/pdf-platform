import os
from pathlib import Path
from app.core.config import settings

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

storage = StorageService()