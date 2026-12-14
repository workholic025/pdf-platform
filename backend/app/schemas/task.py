from typing import Any
from pydantic import BaseModel


class TaskStatus(BaseModel):
    task_id: str
    status: str          # pending | processing | completed | failed
    tool_type: str
    download_url: str | None = None
    error: str | None = None
    metadata: dict[str, Any] = {}


class TaskResult(BaseModel):
    task_id: str
    status: str
    download_url: str
    metadata: dict[str, Any] = {}


class CompressStats(BaseModel):
    original_bytes: int
    compressed_bytes: int
    saved_percent: float


# Legacy — kept for backward compat with existing compress response
class TaskResponse(BaseModel):
    task_id: str
    status: str
    stats: CompressStats
    download_url: str
