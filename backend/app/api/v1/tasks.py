"""
All PDF-task API endpoints.

Design
------
- Every tool is FREE and UNLIMITED — no premium gates.
- Anonymous users (no JWT) get the same tools as logged-in users.
- Logged-in users get task history tied to their account.
- File-size cap: 500 MB per file (vs iLovePDF free: 25 MB).
- Batch: up to 50 files per call (vs iLovePDF free: 2–5).
- Advanced OCR: multilingual + deskew + denoise + confidence scoring.

Pattern
-------
1. Validate file type / size
2. Save to storage
3. Create Task row + UsageLog row
4. Run service function in thread (asyncio.to_thread) with timeout — event loop never blocked
5. Update Task status
6. Return {task_id, status, download_url, ...stats}
"""

import asyncio
import json
import uuid
from pathlib import Path
from typing import Callable, Any

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, JSONResponse
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_client_ip, get_current_user
from app.core.limits import get_limits
from app.db.models import ActivityLog, Task, UsageLog, User
from app.db.session import get_db
from app.services.storage import storage

router = APIRouter(prefix="/tasks", tags=["PDF Tasks"])

# Shared limiter instance — same key_func as main.py so counters are shared.
limiter = Limiter(key_func=get_remote_address)

# Per-endpoint tighter caps for expensive operations
_HEAVY_LIMIT = "10/minute"   # OCR, translate, office-convert, web-to-pdf
_BATCH_LIMIT  = "5/minute"   # batch endpoint

# ── MIME / filename map ───────────────────────────────────────────────────────

_PDF  = "application/pdf"
_DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
_PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation"
_JSON = "application/json"
_MD   = "text/markdown; charset=utf-8"
_TXT  = "text/plain; charset=utf-8"

_OUTPUT_META: dict[str, tuple[str, str]] = {
    "compress":          (_PDF,  "compressed.pdf"),
    "repair":            (_PDF,  "repaired.pdf"),
    "ocr":               (_PDF,  "ocr_searchable.pdf"),
    "ocr-advanced":      (_PDF,  "ocr_advanced.pdf"),
    "ocr-txt":           (_TXT,  "extracted_text.txt"),
    "ocr-json":          (_JSON, "ocr_data.json"),
    "pdfa":              (_PDF,  "output_pdfa.pdf"),
    "office-to-pdf":     (_PDF,  "converted.pdf"),
    "word-to-pdf":       (_PDF,  "converted.pdf"),
    "powerpoint-to-pdf": (_PDF,  "converted.pdf"),
    "excel-to-pdf":      (_PDF,  "converted.pdf"),
    "web-to-pdf":        (_PDF,  "webpage.pdf"),
    "scan-to-pdf":       (_PDF,  "deskewed.pdf"),
    "pdf-to-word":       (_DOCX, "converted.docx"),
    "pdf-to-word-ocr":   (_DOCX, "converted_ocr.docx"),
    "pdf-to-powerpoint": (_PPTX, "converted.pptx"),
    "pdf-to-excel":      (_XLSX, "converted.xlsx"),
    "pdf-to-excel-ocr":  (_XLSX, "converted_ocr.xlsx"),
    "esign":             (_PDF,  "signed.pdf"),
    "esign-pkcs12":      (_PDF,  "signed_pkcs12.pdf"),
    "protect":           (_PDF,  "protected.pdf"),
    "unlock":            (_PDF,  "unlocked.pdf"),
    "redact":            (_PDF,  "redacted.pdf"),
    "compare":           (_JSON, "comparison.json"),
    "extract":           (_JSON, "extracted.json"),
    "pdf-to-markdown":   (_MD,   "converted.md"),
    "translate":         (_PDF,  "translated.pdf"),
}

DEFAULT_TASK_TIMEOUT_SECONDS = 120

_TOOL_TIMEOUTS: dict[str, int] = {
    "ocr":               300,
    "ocr-advanced":      300,
    "ocr-txt":           300,
    "ocr-json":          300,
    "pdfa":              300,
    "pdf-to-word-ocr":   300,
    "pdf-to-excel-ocr":  300,
    "translate":         300,
    "web-to-pdf":         90,
}

# ── Validation helpers ────────────────────────────────────────────────────────

def _require_pdf(content: bytes, field: str = "file") -> None:
    if not content.startswith(b"%PDF"):
        raise HTTPException(400, f"{field}: not a valid PDF file.")


def _require_pdf_path(path: Path, field: str = "file") -> None:
    """Check PDF magic bytes from an already-saved file."""
    with path.open("rb") as f:
        header = f.read(4)
    if header != b"%PDF":
        path.unlink(missing_ok=True)
        raise HTTPException(400, f"{field}: not a valid PDF file.")


def _require_ext(filename: str, *exts: str) -> None:
    if not any(filename.lower().endswith(e) for e in exts):
        raise HTTPException(400, f"Accepted formats: {', '.join(exts)}")


def _check_size(content: bytes, max_mb: int, filename: str = "") -> None:
    size_mb = len(content) / (1024 * 1024)
    if size_mb > max_mb:
        raise HTTPException(
            413,
            f"File '{filename}' is {size_mb:.1f} MB — limit is {max_mb} MB.",
        )


async def _save_upload(upload: UploadFile, key: str, max_mb: int) -> int:
    """Stream an upload directly to storage without reading it all into RAM.

    Returns the total bytes written. Raises HTTP 413 if the file exceeds
    max_mb before the stream finishes, and cleans up the partial file.
    """
    max_bytes = max_mb * 1024 * 1024
    out_path = storage.get_local_path(key)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    total = 0
    try:
        with out_path.open("wb") as f:
            while True:
                chunk = await upload.read(65536)
                if not chunk:
                    break
                total += len(chunk)
                if total > max_bytes:
                    raise HTTPException(
                        413,
                        f"File '{upload.filename or ''}' exceeds the {max_mb} MB limit.",
                    )
                f.write(chunk)
    except HTTPException:
        out_path.unlink(missing_ok=True)
        raise
    return total


def _out_ext(tool_type: str) -> str:
    _, fname = _OUTPUT_META.get(tool_type, (_PDF, "output.pdf"))
    return Path(fname).suffix


import re as _re
import ipaddress as _ipaddress
import socket as _socket
from urllib.parse import urlparse as _urlparse

_LANG_RE = _re.compile(r'^[a-z]{2,8}(\+[a-z]{2,8})*$')

def _validate_languages(languages: str) -> str:
    """Allowlist: only 'eng', 'eng+hin', etc. Raises 400 on anything else."""
    if not _LANG_RE.match(languages):
        raise HTTPException(400, f"Invalid languages value '{languages}'. Use ISO codes like 'eng', 'eng+hin+mar'.")
    return languages


_SSRF_BLOCKED_HOSTNAMES = {"localhost", "metadata.google.internal", "metadata.aws.internal"}

def _block_ssrf(url: str) -> None:
    """Raise HTTP 400 if url resolves to a private/loopback/reserved address."""
    parsed = _urlparse(url)
    hostname = (parsed.hostname or "").lower()
    if not hostname:
        raise HTTPException(400, "Invalid or missing URL hostname.")
    if hostname in _SSRF_BLOCKED_HOSTNAMES:
        raise HTTPException(400, "URL target is not allowed.")
    # Direct IP check
    try:
        addr = _ipaddress.ip_address(hostname)
        if addr.is_private or addr.is_loopback or addr.is_link_local or addr.is_reserved or addr.is_unspecified:
            raise HTTPException(400, "URL target is not allowed.")
        return  # public IP — OK
    except ValueError:
        pass  # not a bare IP, do DNS lookup
    # DNS-based check — block if any resolved address is non-public
    try:
        infos = _socket.getaddrinfo(hostname, None, proto=_socket.IPPROTO_TCP)
        for info in infos:
            addr = _ipaddress.ip_address(info[4][0])
            if addr.is_private or addr.is_loopback or addr.is_link_local or addr.is_reserved or addr.is_unspecified:
                raise HTTPException(400, "URL target is not allowed.")
    except HTTPException:
        raise
    except _socket.gaierror:
        raise HTTPException(400, f"Cannot resolve hostname: {hostname}")


# ── Activity description builder ─────────────────────────────────────────────

def _activity_desc(tool_type: str, meta: dict, file_size_bytes: int = 0) -> str:
    name = meta.get("original_name") or ""
    url  = meta.get("url") or ""
    mb   = round(file_size_bytes / (1024 * 1024), 1) if file_size_bytes > 0 else 0

    if tool_type == "compress":
        out_bytes = (meta.get("output_size_bytes") or meta.get("output_bytes")
                     or meta.get("compressed_bytes") or meta.get("compressed_size") or 0)
        if out_bytes and file_size_bytes:
            out_mb = round(out_bytes / (1024 * 1024), 1)
            pct = max(0, round((1 - out_bytes / file_size_bytes) * 100))
            return f"Reduced {name} by {pct}% ({mb}MB → {out_mb}MB)"
        return f"Compressed {name}" + (f" ({mb}MB)" if mb else "")
    if tool_type == "repair":
        return f"Repaired {name}" + (f" ({mb}MB)" if mb else "")
    if tool_type in ("ocr", "ocr-advanced", "ocr-txt", "ocr-json"):
        langs = meta.get("languages", "")
        return f"Applied OCR to {name}" + (f" [{langs}]" if langs else "")
    if tool_type == "pdfa":
        return f"Converted {name} to PDF/A"
    if tool_type == "scan-to-pdf":
        return f"Deskewed scan: {name}" + (f" ({mb}MB)" if mb else "")
    if tool_type == "pdf-to-word":
        return f"Converted {name} to Word"
    if tool_type == "pdf-to-word-ocr":
        return f"Converted {name} to Word (OCR)"
    if tool_type == "pdf-to-excel":
        return f"Converted {name} to Excel"
    if tool_type == "pdf-to-excel-ocr":
        return f"Converted {name} to Excel (OCR)"
    if tool_type == "pdf-to-powerpoint":
        return f"Converted {name} to PowerPoint"
    if tool_type == "pdf-to-markdown":
        chars = meta.get("chars", 0)
        return f"Converted {name} to Markdown" + (f" ({chars:,} chars)" if chars else "")
    if tool_type in ("office-to-pdf", "word-to-pdf", "excel-to-pdf", "powerpoint-to-pdf"):
        return f"Converted {name} to PDF"
    if tool_type == "web-to-pdf":
        return "Captured webpage to PDF" + (f": {url}" if url else "")
    if tool_type == "protect":
        return f"Password-protected {name}"
    if tool_type == "unlock":
        return f"Unlocked {name}"
    if tool_type in ("redact", "redact-text"):
        regions = meta.get("regions", 0)
        return f"Redacted {name}" + (f" ({regions} regions)" if regions else "")
    if tool_type in ("esign", "esign-simple"):
        page = meta.get("page_index")
        return f"Signed {name} with e-signature" + (f" (page {page + 1})" if page is not None else "")
    if tool_type == "esign-pkcs12":
        reason = meta.get("reason", "")
        return f"Digitally signed {name}" + (f" — {reason}" if reason else "")
    if tool_type == "compare":
        doc1 = meta.get("doc1", "")
        doc2 = meta.get("doc2", "")
        return f"Compared {doc1} vs {doc2}" if doc1 and doc2 else "Compared two PDFs"
    if tool_type == "extract":
        pages = meta.get("pages", 0)
        return f"Extracted content from {name}" + (f" ({pages} pages)" if pages else "")
    if tool_type == "translate":
        from_lang = meta.get("from_lang", "")
        to_lang   = meta.get("to_lang", "")
        return f"Translated {name}" + (f" ({from_lang} → {to_lang})" if from_lang and to_lang else "")
    return f"Processed {name or 'file'} with {tool_type}"


# ── Core _run helper ──────────────────────────────────────────────────────────

async def _run(
    db: AsyncSession,
    tool_type: str,
    input_key: str,
    output_key: str | None,
    fn: Callable[[], Any],
    extra: dict | None = None,
    user: User | None = None,
    ip: str = "",
    file_size_bytes: int = 0,
) -> dict:
    extra = extra or {}

    # ── Daily quota enforcement ───────────────────────────────────────────────
    if user is not None:
        from datetime import timezone as _tz
        from sqlalchemy import func as _func
        limits = get_limits(user.plan_tier)
        if limits.daily_tasks > 0:
            today_start = __import__("datetime").datetime.now(_tz.utc).replace(
                hour=0, minute=0, second=0, microsecond=0
            )
            count_res = await db.execute(
                select(_func.count()).where(
                    Task.user_id == user.id,
                    Task.created_at >= today_start,
                )
            )
            today_count = count_res.scalar() or 0
            if today_count >= limits.daily_tasks:
                raise HTTPException(
                    429,
                    f"Daily task limit reached ({limits.daily_tasks} tasks/day on the {user.plan_tier} plan). "
                    "Upgrade to Pro for unlimited tasks.",
                )

    task_id = uuid.uuid4()

    task = Task(
        id=task_id,
        user_id=user.id if user else None,
        tool_type=tool_type,
        status="processing",
        input_key=input_key,
        output_key=output_key,
        file_size_bytes=file_size_bytes,
        metadata_json=extra,
    )
    db.add(task)
    db.add(UsageLog(
        user_id=user.id if user else None,
        ip_address=ip,
        tool_type=tool_type,
        file_size_bytes=file_size_bytes,
    ))
    await db.commit()

    timeout_s = _TOOL_TIMEOUTS.get(tool_type, DEFAULT_TASK_TIMEOUT_SECONDS)

    try:
        result = await asyncio.wait_for(asyncio.to_thread(fn), timeout=timeout_s)
        task.status = "completed"
        if isinstance(result, dict):
            task.metadata_json = {**extra, **result}
        if user:
            db.add(ActivityLog(
                user_id=user.id,
                action=tool_type,
                description=_activity_desc(tool_type, task.metadata_json, file_size_bytes),
                ip_address=ip,
            ))
        await db.commit()
    except asyncio.TimeoutError:
        task.status = "failed"
        task.metadata_json = {**extra, "error": f"Timed out after {timeout_s}s"}
        await db.commit()
        raise HTTPException(
            504,
            f"Processing timed out after {timeout_s} seconds. Try a smaller file or fewer pages.",
        )
    except Exception as exc:
        task.status = "failed"
        task.metadata_json = {**extra, "error": str(exc)}
        await db.commit()
        from app.services.non_ai_pipeline import LibreOfficeNotFoundError
        if isinstance(exc, LibreOfficeNotFoundError):
            raise HTTPException(503, str(exc))
        # Map well-known library errors to user-friendly messages
        exc_str = str(exc).lower()
        exc_type = type(exc).__name__
        if "password" in exc_str or "encrypted" in exc_str or exc_type in ("PasswordError", "PdfReadError"):
            raise HTTPException(400, "The PDF is password-protected. Please unlock it first or provide the correct password.")
        if "not a pdf" in exc_str or exc_type in ("PdfStreamError",):
            raise HTTPException(400, "The uploaded file does not appear to be a valid PDF.")
        if "no space left" in exc_str or "disk full" in exc_str:
            raise HTTPException(507, "Server storage is full. Please try again later.")
        if "timeout" in exc_str or isinstance(exc, TimeoutError):
            raise HTTPException(504, "Processing timed out. Try a smaller file.")
        raise HTTPException(500, f"Processing failed: {exc}")

    dl = f"/api/v1/tasks/{task_id}/download"
    return {"task_id": str(task_id), "status": "completed", "download_url": dl, **task.metadata_json}


# ── Async task execution (returns task_id immediately, runs in background) ────

async def _execute_in_bg(
    task_id: uuid.UUID,
    fn: Callable[[], Any],
    tool_type: str,
    extra: dict,
    user_id: "uuid.UUID | None",
    ip: str,
    file_size_bytes: int,
    timeout_s: int,
) -> None:
    from app.db.session import AsyncSessionLocal
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(Task).where(Task.id == task_id))
        task = result.scalar_one_or_none()
        if not task:
            return
        task.status = "processing"
        await db.commit()
        try:
            fn_result = await asyncio.wait_for(asyncio.to_thread(fn), timeout=timeout_s)
            task.status = "completed"
            if isinstance(fn_result, dict):
                task.metadata_json = {**extra, **fn_result}
            if user_id:
                db.add(ActivityLog(
                    user_id=user_id,
                    action=tool_type,
                    description=_activity_desc(tool_type, task.metadata_json, file_size_bytes),
                    ip_address=ip,
                ))
            await db.commit()
        except asyncio.TimeoutError:
            task.status = "failed"
            task.metadata_json = {**extra, "error": f"Timed out after {timeout_s}s"}
            await db.commit()
        except Exception as exc:
            task.status = "failed"
            task.metadata_json = {**extra, "error": str(exc)}
            await db.commit()


async def _run_async(
    db: AsyncSession,
    tool_type: str,
    input_key: str,
    output_key: "str | None",
    fn: Callable[[], Any],
    extra: "dict | None" = None,
    user: "User | None" = None,
    ip: str = "",
    file_size_bytes: int = 0,
) -> dict:
    """Creates task row and returns task_id immediately; real work runs in background."""
    extra = extra or {}

    if user is not None:
        from datetime import timezone as _tz
        from sqlalchemy import func as _func
        limits = get_limits(user.plan_tier)
        if limits.daily_tasks > 0:
            today_start = __import__("datetime").datetime.now(_tz.utc).replace(
                hour=0, minute=0, second=0, microsecond=0
            )
            count_res = await db.execute(
                select(_func.count()).where(
                    Task.user_id == user.id,
                    Task.created_at >= today_start,
                )
            )
            today_count = count_res.scalar() or 0
            if today_count >= limits.daily_tasks:
                raise HTTPException(
                    429,
                    f"Daily task limit reached ({limits.daily_tasks} tasks/day on the {user.plan_tier} plan). "
                    "Upgrade to Pro for unlimited tasks.",
                )

    task_id = uuid.uuid4()
    task = Task(
        id=task_id,
        user_id=user.id if user else None,
        tool_type=tool_type,
        status="pending",
        input_key=input_key,
        output_key=output_key,
        file_size_bytes=file_size_bytes,
        metadata_json=extra,
    )
    db.add(task)
    db.add(UsageLog(
        user_id=user.id if user else None,
        ip_address=ip,
        tool_type=tool_type,
        file_size_bytes=file_size_bytes,
    ))
    await db.commit()

    timeout_s = _TOOL_TIMEOUTS.get(tool_type, DEFAULT_TASK_TIMEOUT_SECONDS)
    asyncio.create_task(_execute_in_bg(
        task_id, fn, tool_type, extra,
        user.id if user else None, ip, file_size_bytes, timeout_s,
    ))

    return {"task_id": str(task_id), "status": "pending", "download_url": None,
            "poll_url": f"/api/v1/tasks/{task_id}"}


# ── Status + Download ─────────────────────────────────────────────────────────

@router.get("/{task_id}")
async def get_task_status(task_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Task).where(Task.id == task_id))
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(404, "Task not found.")
    dl = f"/api/v1/tasks/{task_id}/download" if task.status == "completed" and task.output_key else None
    return {
        "task_id": str(task.id),
        "status": task.status,
        "tool_type": task.tool_type,
        "download_url": dl,
        "metadata": task.metadata_json,
        "created_at": task.created_at.isoformat(),
        "expires_at": task.expires_at.isoformat(),
    }


@router.get("/{task_id}/download")
async def download_task_output(
    task_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from datetime import timezone as _tz
    result = await db.execute(select(Task).where(Task.id == task_id))
    task = result.scalar_one_or_none()
    if not task or not task.output_key:
        raise HTTPException(404, "File not found or task not complete.")
    print("DEBUG DOWNLOAD:", "task.user_id=", repr(task.user_id), "user=", repr(user.id if user else None))
    # Ownership check: authenticated tasks may only be downloaded by their owner
    if task.user_id is not None:
        if user is None or user.id != task.user_id:
            raise HTTPException(403, "You do not have permission to download this file.")

    # TTL expiry check (even before filesystem cleanup runs)
    if task.expires_at < __import__("datetime").datetime.now(_tz.utc):
        raise HTTPException(410, "Processed file has expired.")

    out_path = storage.get_local_path(task.output_key)
    if not out_path.exists():
        raise HTTPException(410, "Processed file has expired and been purged.")

    media_type, filename = _OUTPUT_META.get(task.tool_type, (_PDF, "output.pdf"))

    if media_type == _JSON:
        return JSONResponse(content=json.loads(out_path.read_bytes()))
    if media_type in (_TXT, _MD):
        from fastapi.responses import Response
        return Response(content=out_path.read_bytes(), media_type=media_type,
                        headers={"Content-Disposition": f'attachment; filename="{filename}"'})
    return FileResponse(path=out_path, media_type=media_type, filename=filename)


# ── OPTIMIZE ─────────────────────────────────────────────────────────────────

@router.post("/compress")
async def compress_pdf(
    request: Request,
    file: UploadFile = File(...),
    quality: str = Form(default="recommended"),
    target_kb: int | None = Form(default=None),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.pdf_engines import compress_pdf_file
    if quality not in ("high", "recommended", "extreme"):
        quality = "recommended"
    limits = get_limits(user.plan_tier if user else "free")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_compressed.pdf"
    file_size_bytes = await _save_upload(file, in_key, limits.max_file_mb)
    _require_pdf_path(storage.get_local_path(in_key))
    return await _run(
        db, "compress", in_key, out_key,
        lambda: compress_pdf_file(
            storage.get_local_path(in_key),
            storage.get_local_path(out_key),
            quality=quality,
            target_kb=target_kb,
        ),
        {"original_name": file.filename, "quality": quality}, user, get_client_ip(request), file_size_bytes,
    )


@router.post("/repair")
async def repair_pdf_endpoint(
    request: Request,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.pdf_engines import repair_pdf
    limits = get_limits(user.plan_tier if user else "free")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_repaired.pdf"
    file_size_bytes = await _save_upload(file, in_key, limits.max_file_mb)
    _require_pdf_path(storage.get_local_path(in_key))
    return await _run(
        db, "repair", in_key, out_key,
        lambda: repair_pdf(storage.get_local_path(in_key), storage.get_local_path(out_key)),
        {"original_name": file.filename}, user, get_client_ip(request), file_size_bytes,
    )


@router.post("/ocr")
@limiter.limit(_HEAVY_LIMIT)
async def ocr_pdf_endpoint(
    request: Request,
    file: UploadFile = File(...),
    languages: str = Form(default="eng+hin+mar"),
    force_ocr: bool = Form(default=False),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    """Standard OCR — makes a PDF searchable. Free, unlimited pages."""
    _validate_languages(languages)
    from app.services.non_ai_pipeline import run_ocr_pdf
    limits = get_limits(user.plan_tier if user else "free")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_ocr.pdf"
    file_size_bytes = await _save_upload(file, in_key, limits.max_file_mb)
    _require_pdf_path(storage.get_local_path(in_key))
    return await _run_async(
        db, "ocr", in_key, out_key,
        lambda: run_ocr_pdf(storage.get_local_path(in_key), storage.get_local_path(out_key), languages=languages),
        {"original_name": file.filename, "languages": languages},
        user, get_client_ip(request), file_size_bytes,
    )


@router.post("/ocr-advanced")
@limiter.limit(_HEAVY_LIMIT)
async def ocr_advanced_endpoint(
    request: Request,
    file: UploadFile = File(...),
    languages: str = Form(default="eng+hin+mar"),
    output_type: str = Form(default="pdf"),   # pdf | pdfa | txt | json
    dpi: int = Form(default=300),
    force_ocr: bool = Form(default=False),
    preprocess: bool = Form(default=True),
    rotate_pages: bool = Form(default=True),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    """
    Advanced OCR — deskew + denoise + multi-language + confidence scoring.
    Output: searchable PDF, PDF/A, plain text, or structured JSON.
    Completely free — iLovePDF charges for this feature.
    """
    _validate_languages(languages)
    from app.services.advanced_ocr import run_advanced_ocr
    if output_type not in ("pdf", "pdfa", "txt", "json"):
        raise HTTPException(400, "output_type must be one of: pdf, pdfa, txt, json")
    limits = get_limits(user.plan_tier if user else "free")
    ext_map  = {"pdf": ".pdf", "pdfa": ".pdf", "txt": ".txt", "json": ".json"}
    tool_map = {"pdf": "ocr-advanced", "pdfa": "pdfa", "txt": "ocr-txt", "json": "ocr-json"}
    tid = uuid.uuid4()
    in_key  = f"{tid}_input.pdf"
    out_key = f"{tid}_ocr{ext_map[output_type]}"
    file_size_bytes = await _save_upload(file, in_key, limits.max_file_mb)
    _require_pdf_path(storage.get_local_path(in_key))
    return await _run(
        db, tool_map[output_type], in_key, out_key,
        lambda: run_advanced_ocr(
            storage.get_local_path(in_key), storage.get_local_path(out_key),
            languages=languages, output_type=output_type,
            dpi=dpi, force_ocr=force_ocr,
            preprocess=preprocess, rotate_pages=rotate_pages,
        ),
        {"original_name": file.filename, "languages": languages, "output_type": output_type},
        user, get_client_ip(request), file_size_bytes,
    )


@router.get("/ocr/languages")
async def list_ocr_languages():
    """Returns all OCR languages installed on this server (100+). Free."""
    from app.services.advanced_ocr import list_available_languages
    try:
        langs = await asyncio.wait_for(asyncio.to_thread(list_available_languages), timeout=15)
        return {"languages": langs}
    except asyncio.TimeoutError:
        raise HTTPException(504, "Timed out while listing OCR languages.")


@router.post("/pdf-to-pdfa")
async def pdf_to_pdfa_endpoint(
    request: Request,
    file: UploadFile = File(...),
    languages: str = Form(default="eng"),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    _validate_languages(languages)
    from app.services.non_ai_pipeline import run_ocr_pdf
    limits = get_limits(user.plan_tier if user else "free")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_pdfa.pdf"
    file_size_bytes = await _save_upload(file, in_key, limits.max_file_mb)
    _require_pdf_path(storage.get_local_path(in_key))
    return await _run(
        db, "pdfa", in_key, out_key,
        lambda: run_ocr_pdf(storage.get_local_path(in_key), storage.get_local_path(out_key), languages=languages, pdfa=True),
        {"original_name": file.filename}, user, get_client_ip(request), file_size_bytes,
    )


# ── CONVERT TO PDF ────────────────────────────────────────────────────────────

@router.post("/office-to-pdf")
async def office_to_pdf_endpoint(
    request: Request,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.non_ai_pipeline import office_to_pdf
    _require_ext(file.filename or "", ".docx", ".doc", ".odt", ".xlsx", ".xls", ".ods", ".pptx", ".ppt", ".odp")
    limits = get_limits(user.plan_tier if user else "free")
    tid = uuid.uuid4()
    suffix = Path(file.filename or "file.docx").suffix
    in_key, out_key = f"{tid}_input{suffix}", f"{tid}_converted.pdf"
    file_size_bytes = await _save_upload(file, in_key, limits.max_file_mb)
    def _run_office():
        p = storage.get_local_path(out_key)
        office_to_pdf(storage.get_local_path(in_key), p.parent).rename(p)
    return await _run(db, "office-to-pdf", in_key, out_key, _run_office, {"original_name": file.filename}, user, get_client_ip(request), file_size_bytes)


async def _office_convert(task_name: str, exts: tuple[str, ...], fallback: str, request: Request, file: UploadFile, db: AsyncSession, user):
    from app.services.non_ai_pipeline import office_to_pdf as _otp
    _require_ext(file.filename or "", *exts)
    limits = get_limits(user.plan_tier if user else "free")
    tid = uuid.uuid4()
    suffix = Path(file.filename or fallback).suffix
    in_key, out_key = f"{tid}_input{suffix}", f"{tid}_converted.pdf"
    file_size_bytes = await _save_upload(file, in_key, limits.max_file_mb)
    def _run_convert():
        p = storage.get_local_path(out_key)
        _otp(storage.get_local_path(in_key), p.parent).rename(p)
    return await _run(db, task_name, in_key, out_key, _run_convert, {"original_name": file.filename}, user, get_client_ip(request), file_size_bytes)


@router.post("/word-to-pdf")
async def word_to_pdf_endpoint(request: Request, file: UploadFile = File(...), db: AsyncSession = Depends(get_db), user: User | None = Depends(get_current_user)):
    return await _office_convert("word-to-pdf", (".docx", ".doc", ".odt"), "doc.docx", request, file, db, user)


@router.post("/powerpoint-to-pdf")
async def powerpoint_to_pdf_endpoint(request: Request, file: UploadFile = File(...), db: AsyncSession = Depends(get_db), user: User | None = Depends(get_current_user)):
    return await _office_convert("powerpoint-to-pdf", (".pptx", ".ppt", ".odp"), "pres.pptx", request, file, db, user)


@router.post("/excel-to-pdf")
async def excel_to_pdf_endpoint(request: Request, file: UploadFile = File(...), db: AsyncSession = Depends(get_db), user: User | None = Depends(get_current_user)):
    return await _office_convert("excel-to-pdf", (".xlsx", ".xls", ".ods"), "sheet.xlsx", request, file, db, user)


@router.post("/web-to-pdf")
@limiter.limit(_HEAVY_LIMIT)
async def web_to_pdf_endpoint(
    request: Request,
    url: str = Form(...),
    viewport_width: int = Form(default=1440),
    viewport_height: int = Form(default=900),
    page_format: str = Form(default="A4"),
    landscape: bool = Form(default=False),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.non_ai_pipeline import web_to_pdf
    if not url.startswith(("http://", "https://")):
        raise HTTPException(400, "url must start with http:// or https://")
    _block_ssrf(url)
    if page_format not in ("A3", "A4", "A5", "Letter"):
        raise HTTPException(400, "page_format must be one of: A3, A4, A5, Letter")
    if not (320 <= viewport_width <= 2560):
        raise HTTPException(400, "viewport_width must be between 320 and 2560")
    tid = uuid.uuid4()
    out_key = f"{tid}_webpage.pdf"
    return await _run(
        db, "web-to-pdf", "", out_key,
        lambda: web_to_pdf(
            url, storage.get_local_path(out_key),
            viewport_width, viewport_height, page_format, landscape,
        ),
        {"url": url, "viewport": f"{viewport_width}x{viewport_height}",
         "format": page_format, "landscape": landscape},
        user, get_client_ip(request),
    )


@router.get("/web-preview")
@limiter.limit("20/minute")
async def web_preview_endpoint(
    request: Request,
    url: str,
    width: int = 1280,
    height: int = 800,
):
    """Return a JPEG screenshot of the given URL for use as a preview thumbnail."""
    from app.services.non_ai_pipeline import web_screenshot
    from fastapi.responses import Response as FastResponse

    if not url.startswith(("http://", "https://")):
        raise HTTPException(400, "url must start with http:// or https://")
    _block_ssrf(url)
    if not (320 <= width <= 2560):
        raise HTTPException(400, "width must be between 320 and 2560")
    if not (200 <= height <= 2560):
        raise HTTPException(400, "height must be between 200 and 2560")

    tid = uuid.uuid4()
    out_key = f"{tid}_preview.jpg"
    out_path = storage.get_local_path(out_key)

    try:
        await asyncio.wait_for(
            asyncio.to_thread(web_screenshot, url, out_path, width, height),
            timeout=30,
        )
    except asyncio.TimeoutError:
        raise HTTPException(504, "Screenshot timed out after 30 s")
    except Exception as exc:
        raise HTTPException(500, f"Screenshot failed: {exc}")

    if not out_path.exists():
        raise HTTPException(500, "Screenshot was not generated")

    img_bytes = out_path.read_bytes()
    try:
        out_path.unlink()
    except Exception:
        pass

    return FastResponse(content=img_bytes, media_type="image/jpeg")


@router.post("/scan-to-pdf")
@limiter.limit(_HEAVY_LIMIT)
async def scan_to_pdf_endpoint(
    request: Request,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.non_ai_pipeline import scan_to_pdf
    _require_ext(file.filename or "", ".pdf", ".png", ".jpg", ".jpeg", ".tiff", ".tif", ".bmp")
    limits = get_limits(user.plan_tier if user else "free")
    tid = uuid.uuid4()
    suffix = Path(file.filename or "scan.pdf").suffix
    in_key, out_key = f"{tid}_input{suffix}", f"{tid}_deskewed.pdf"
    file_size_bytes = await _save_upload(file, in_key, limits.max_file_mb)
    return await _run(
        db, "scan-to-pdf", in_key, out_key,
        lambda: scan_to_pdf(storage.get_local_path(in_key), storage.get_local_path(out_key)),
        {"original_name": file.filename}, user, get_client_ip(request), file_size_bytes,
    )


# ── CONVERT FROM PDF ──────────────────────────────────────────────────────────

@router.post("/pdf-to-word")
async def pdf_to_word_endpoint(
    request: Request,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.non_ai_pipeline import pdf_to_word
    limits = get_limits(user.plan_tier if user else "free")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_converted.docx"
    file_size_bytes = await _save_upload(file, in_key, limits.max_file_mb)
    _require_pdf_path(storage.get_local_path(in_key))
    return await _run(
        db, "pdf-to-word", in_key, out_key,
        lambda: pdf_to_word(storage.get_local_path(in_key), storage.get_local_path(out_key)),
        {"original_name": file.filename}, user, get_client_ip(request), file_size_bytes,
    )


@router.post("/pdf-to-word-ocr")
async def pdf_to_word_ocr_endpoint(
    request: Request,
    file: UploadFile = File(...),
    languages: str = Form(default="eng+hin+mar"),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    _validate_languages(languages)
    from app.services.non_ai_pipeline import pdf_to_word
    limits = get_limits(user.plan_tier if user else "free")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_converted_ocr.docx"
    file_size_bytes = await _save_upload(file, in_key, limits.max_file_mb)
    _require_pdf_path(storage.get_local_path(in_key))
    return await _run_async(
        db, "pdf-to-word-ocr", in_key, out_key,
        lambda: pdf_to_word(storage.get_local_path(in_key), storage.get_local_path(out_key), use_ocr=True, languages=languages),
        {"original_name": file.filename, "languages": languages}, user, get_client_ip(request), file_size_bytes,
    )


@router.post("/pdf-to-powerpoint")
async def pdf_to_powerpoint_endpoint(
    request: Request,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.non_ai_pipeline import pdf_to_powerpoint
    limits = get_limits(user.plan_tier if user else "free")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_converted.pptx"
    file_size_bytes = await _save_upload(file, in_key, limits.max_file_mb)
    _require_pdf_path(storage.get_local_path(in_key))
    return await _run(
        db, "pdf-to-powerpoint", in_key, out_key,
        lambda: pdf_to_powerpoint(storage.get_local_path(in_key), storage.get_local_path(out_key)),
        {"original_name": file.filename}, user, get_client_ip(request), file_size_bytes,
    )


@router.post("/pdf-to-excel")
async def pdf_to_excel_endpoint(
    request: Request,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.non_ai_pipeline import pdf_to_excel
    limits = get_limits(user.plan_tier if user else "free")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_converted.xlsx"
    file_size_bytes = await _save_upload(file, in_key, limits.max_file_mb)
    _require_pdf_path(storage.get_local_path(in_key))
    return await _run(
        db, "pdf-to-excel", in_key, out_key,
        lambda: pdf_to_excel(storage.get_local_path(in_key), storage.get_local_path(out_key)),
        {"original_name": file.filename}, user, get_client_ip(request), file_size_bytes,
    )


@router.post("/pdf-to-excel-ocr")
async def pdf_to_excel_ocr_endpoint(
    request: Request,
    file: UploadFile = File(...),
    languages: str = Form(default="eng+hin+mar"),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    _validate_languages(languages)
    from app.services.non_ai_pipeline import pdf_to_excel
    limits = get_limits(user.plan_tier if user else "free")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_converted_ocr.xlsx"
    file_size_bytes = await _save_upload(file, in_key, limits.max_file_mb)
    _require_pdf_path(storage.get_local_path(in_key))
    return await _run(
        db, "pdf-to-excel-ocr", in_key, out_key,
        lambda: pdf_to_excel(storage.get_local_path(in_key), storage.get_local_path(out_key), use_ocr=True, languages=languages),
        {"original_name": file.filename, "languages": languages}, user, get_client_ip(request), file_size_bytes,
    )


@router.post("/pdf-to-markdown")
async def pdf_to_markdown_endpoint(
    request: Request,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.non_ai_pipeline import pdf_to_markdown
    limits = get_limits(user.plan_tier if user else "free")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_converted.md"
    file_size_bytes = await _save_upload(file, in_key, limits.max_file_mb)
    _require_pdf_path(storage.get_local_path(in_key))
    def _md():
        md = pdf_to_markdown(storage.get_local_path(in_key))
        storage.save_bytes(out_key, md.encode())
        return {"chars": len(md)}
    return await _run(db, "pdf-to-markdown", in_key, out_key, _md, {"original_name": file.filename}, user, get_client_ip(request), file_size_bytes)


# ── SECURITY & SIGN ───────────────────────────────────────────────────────────

@router.post("/protect")
async def protect_pdf_endpoint(
    request: Request,
    file: UploadFile = File(...),
    user_password: str = Form(...),
    owner_password: str | None = Form(default=None),
    allow_print: bool = Form(default=False),
    allow_extract: bool = Form(default=False),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.security_sign import protect_pdf
    limits = get_limits(user.plan_tier if user else "free")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_protected.pdf"
    file_size_bytes = await _save_upload(file, in_key, limits.max_file_mb)
    _require_pdf_path(storage.get_local_path(in_key))
    return await _run(
        db, "protect", in_key, out_key,
        lambda: protect_pdf(
            storage.get_local_path(in_key), storage.get_local_path(out_key),
            user_password=user_password, owner_password=owner_password,
            allow_print=allow_print, allow_extract=allow_extract,
        ),
        {"original_name": file.filename}, user, get_client_ip(request), file_size_bytes,
    )


@router.post("/unlock")
async def unlock_pdf_endpoint(
    request: Request,
    file: UploadFile = File(...),
    password: str = Form(...),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.security_sign import unlock_pdf
    limits = get_limits(user.plan_tier if user else "free")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_unlocked.pdf"
    file_size_bytes = await _save_upload(file, in_key, limits.max_file_mb)
    _require_pdf_path(storage.get_local_path(in_key))
    return await _run(
        db, "unlock", in_key, out_key,
        lambda: unlock_pdf(storage.get_local_path(in_key), storage.get_local_path(out_key), password=password),
        {"original_name": file.filename}, user, get_client_ip(request), file_size_bytes,
    )


@router.post("/redact")
async def redact_pdf_endpoint(
    request: Request,
    file: UploadFile = File(...),
    rects_json: str = Form(..., description='JSON: [[page_index, [x0,y0,x1,y1]], ...]'),
    scrub_meta: bool = Form(default=True),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.security_sign import real_redact_pdf
    try:
        rects = [(int(r[0]), tuple(r[1])) for r in json.loads(rects_json)]
    except Exception:
        raise HTTPException(400, "rects_json must be JSON array of [page_index, [x0,y0,x1,y1]]")
    limits = get_limits(user.plan_tier if user else "free")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_redacted.pdf"
    file_size_bytes = await _save_upload(file, in_key, limits.max_file_mb)
    _require_pdf_path(storage.get_local_path(in_key))
    return await _run(
        db, "redact", in_key, out_key,
        lambda: real_redact_pdf(
            storage.get_local_path(in_key), storage.get_local_path(out_key),
            rects_by_page=rects, scrub_meta=scrub_meta,
        ),
        {"original_name": file.filename, "regions": len(rects)}, user, get_client_ip(request), file_size_bytes,
    )


@router.post("/redact-text")
async def redact_text_endpoint(
    request: Request,
    file: UploadFile = File(...),
    terms: str = Form(..., description="Comma-separated words/phrases to redact"),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    """Text-search redaction: finds and permanently blacks out all matching phrases."""
    from app.services.security_sign import text_redact_pdf
    limits = get_limits(user.plan_tier if user else "free")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_redacted.pdf"
    file_size_bytes = await _save_upload(file, in_key, limits.max_file_mb)
    _require_pdf_path(storage.get_local_path(in_key))
    return await _run(
        db, "redact", in_key, out_key,
        lambda: text_redact_pdf(storage.get_local_path(in_key), storage.get_local_path(out_key), terms=terms),
        {"original_name": file.filename, "terms": terms}, user, get_client_ip(request), file_size_bytes,
    )


@router.post("/esign-simple")
async def esign_simple_endpoint(
    request: Request,
    pdf_file: UploadFile = File(...),
    sig_image: UploadFile = File(...),
    page_index: int = Form(default=0),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    """Places a signature image at the bottom-right of the specified page automatically."""
    from app.services.security_sign import esign_simple
    limits = get_limits(user.plan_tier if user else "free")
    tid = uuid.uuid4()
    in_key, sig_key, out_key = f"{tid}_input.pdf", f"{tid}_signature.png", f"{tid}_signed.pdf"
    file_size_bytes = await _save_upload(pdf_file, in_key, limits.max_file_mb)
    _require_pdf_path(storage.get_local_path(in_key))
    sig_bytes = await sig_image.read()
    storage.save_bytes(sig_key, sig_bytes)
    return await _run(
        db, "esign", in_key, out_key,
        lambda: esign_simple(
            storage.get_local_path(in_key), storage.get_local_path(out_key),
            sig_image_path=storage.get_local_path(sig_key),
            page_index=page_index,
        ),
        {"original_name": pdf_file.filename, "page_index": page_index},
        user, get_client_ip(request), file_size_bytes,
    )


@router.post("/esign")
async def esign_visual_endpoint(
    request: Request,
    pdf_file: UploadFile = File(...),
    sig_image: UploadFile = File(...),
    page_index: int = Form(default=0),
    x0: float = Form(...), y0: float = Form(...),
    x1: float = Form(...), y1: float = Form(...),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.security_sign import visual_sign_pdf
    limits = get_limits(user.plan_tier if user else "free")
    tid = uuid.uuid4()
    in_key, sig_key, out_key = f"{tid}_input.pdf", f"{tid}_signature.png", f"{tid}_signed.pdf"
    file_size_bytes = await _save_upload(pdf_file, in_key, limits.max_file_mb)
    _require_pdf_path(storage.get_local_path(in_key))
    sig_bytes = await sig_image.read()
    storage.save_bytes(sig_key, sig_bytes)
    return await _run(
        db, "esign", in_key, out_key,
        lambda: visual_sign_pdf(
            storage.get_local_path(in_key), storage.get_local_path(out_key),
            sig_image_path=storage.get_local_path(sig_key),
            page_index=page_index, bbox=(x0, y0, x1, y1),
        ),
        {"original_name": pdf_file.filename, "page_index": page_index},
        user, get_client_ip(request), file_size_bytes,
    )


@router.post("/esign-pkcs12")
async def esign_pkcs12_endpoint(
    request: Request,
    pdf_file: UploadFile = File(...),
    pfx_file: UploadFile = File(...),
    pfx_passphrase: str = Form(...),
    field_name: str = Form(default="DoxPDF_Signature"),
    reason: str = Form(default="Signed via DoxPDF"),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.security_sign import digital_sign_pdf_pkcs12
    limits = get_limits(user.plan_tier if user else "free")
    tid = uuid.uuid4()
    in_key, pfx_key, out_key = f"{tid}_input.pdf", f"{tid}_cert.pfx", f"{tid}_signed_pkcs12.pdf"
    file_size_bytes = await _save_upload(pdf_file, in_key, limits.max_file_mb)
    _require_pdf_path(storage.get_local_path(in_key))
    pfx_bytes = await pfx_file.read()
    storage.save_bytes(pfx_key, pfx_bytes)
    return await _run(
        db, "esign-pkcs12", in_key, out_key,
        lambda: digital_sign_pdf_pkcs12(
            storage.get_local_path(in_key), storage.get_local_path(out_key),
            pfx_path=storage.get_local_path(pfx_key),
            pfx_passphrase=pfx_passphrase.encode(),
            field_name=field_name, reason=reason,
        ),
        {"original_name": pdf_file.filename, "reason": reason},
        user, get_client_ip(request), file_size_bytes,
    )


# ── EXTRACT & WORKFLOW ────────────────────────────────────────────────────────

@router.post("/compare")
async def compare_pdfs_endpoint(
    request: Request,
    file1: UploadFile = File(...),
    file2: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.pdf_engines import compare_pdfs
    limits = get_limits(user.plan_tier if user else "free")
    tid = uuid.uuid4()
    k1, k2, out_key = f"{tid}_doc1.pdf", f"{tid}_doc2.pdf", f"{tid}_comparison.json"
    sz1 = await _save_upload(file1, k1, limits.max_file_mb)
    _require_pdf_path(storage.get_local_path(k1), "file1")
    sz2 = await _save_upload(file2, k2, limits.max_file_mb)
    _require_pdf_path(storage.get_local_path(k2), "file2")
    def _compare():
        result = compare_pdfs(storage.get_local_path(k1), storage.get_local_path(k2))
        storage.save_bytes(out_key, json.dumps(result, ensure_ascii=False).encode())
        return result
    return await _run(
        db, "compare", k1, out_key, _compare,
        {"doc1": file1.filename, "doc2": file2.filename},
        user, get_client_ip(request), sz1 + sz2,
    )


@router.post("/pdf-extract")
async def extract_pdf_endpoint(
    request: Request,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.pdf_engines import extract_pdf_content
    limits = get_limits(user.plan_tier if user else "free")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_extracted.json"
    file_size_bytes = await _save_upload(file, in_key, limits.max_file_mb)
    _require_pdf_path(storage.get_local_path(in_key))
    def _extract():
        result = extract_pdf_content(storage.get_local_path(in_key))
        storage.save_bytes(out_key, json.dumps(result, ensure_ascii=False).encode())
        preview_parts = [p.get("text", "").strip()[:400] for p in result.get("text", [])[:3] if p.get("text", "").strip()]
        text_preview = "\n\n".join(preview_parts) or "No text found."
        return {"pages": result["pages"], "text_preview": text_preview, "has_tables": bool(result.get("tables"))}
    return await _run(db, "extract", in_key, out_key, _extract, {"original_name": file.filename}, user, get_client_ip(request), file_size_bytes)


@router.post("/translate")
@limiter.limit(_HEAVY_LIMIT)
async def translate_pdf_endpoint(
    request: Request,
    file: UploadFile = File(...),
    from_lang: str = Form(default="en"),
    to_lang: str = Form(default="hi"),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    _validate_languages(from_lang)
    _validate_languages(to_lang)
    from app.services.non_ai_pipeline import translate_pdf
    limits = get_limits(user.plan_tier if user else "free")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_translated.pdf"
    file_size_bytes = await _save_upload(file, in_key, limits.max_file_mb)
    _require_pdf_path(storage.get_local_path(in_key))
    return await _run_async(
        db, "translate", in_key, out_key,
        lambda: translate_pdf(
            storage.get_local_path(in_key), storage.get_local_path(out_key),
            from_code=from_lang, to_code=to_lang,
        ),
        {"original_name": file.filename, "from_lang": from_lang, "to_lang": to_lang},
        user, get_client_ip(request), file_size_bytes,
    )


# ── BATCH PROCESSING ──────────────────────────────────────────────────────────

def _get_batch_fn(tool_type: str, kw: dict) -> Callable:
    """Maps tool_type to a sync callable(input_path, output_path)."""
    from app.services import pdf_engines, non_ai_pipeline, security_sign

    MAP: dict[str, Callable] = {
        "compress":          lambda i, o: pdf_engines.compress_pdf_file(i, o),
        "repair":            lambda i, o: pdf_engines.repair_pdf(i, o),
        "ocr":               lambda i, o: non_ai_pipeline.run_ocr_pdf(i, o, languages=kw.get("languages", "eng+hin+mar")),
        "pdfa":              lambda i, o: non_ai_pipeline.run_ocr_pdf(i, o, languages=kw.get("languages", "eng"), pdfa=True),
        "pdf-to-word":       lambda i, o: non_ai_pipeline.pdf_to_word(i, o),
        "pdf-to-excel":      lambda i, o: non_ai_pipeline.pdf_to_excel(i, o),
        "pdf-to-powerpoint": lambda i, o: non_ai_pipeline.pdf_to_powerpoint(i, o),
        "word-to-pdf":       lambda i, o: non_ai_pipeline.office_to_pdf(i, o.parent) and None,
        "excel-to-pdf":      lambda i, o: non_ai_pipeline.office_to_pdf(i, o.parent) and None,
        "powerpoint-to-pdf": lambda i, o: non_ai_pipeline.office_to_pdf(i, o.parent) and None,
        "scan-to-pdf":       lambda i, o: non_ai_pipeline.scan_to_pdf(i, o),
        "protect":           lambda i, o: security_sign.protect_pdf(i, o, user_password=kw["user_password"], owner_password=kw.get("owner_password")),
        "unlock":            lambda i, o: security_sign.unlock_pdf(i, o, password=kw.get("password", "")),
    }
    fn = MAP.get(tool_type)
    if not fn:
        raise HTTPException(400, f"tool_type '{tool_type}' is not supported in batch mode.")
    return fn


@router.post("/batch")
@limiter.limit(_BATCH_LIMIT)
async def batch_process(
    request: Request,
    tool_type: str = Form(...),
    files: list[UploadFile] = File(...),
    languages: str = Form(default="eng+hin+mar"),
    user_password: str = Form(default=""),
    owner_password: str | None = Form(default=None),
    password: str = Form(default=""),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    """
    Process up to 50 files with the same tool in one API call.
    Free for all users — iLovePDF allows 2–5 files free; DoxPDF allows 50.
    Files are processed concurrently with a concurrency cap and per-task timeout.
    """
    _validate_languages(languages)
    limits = get_limits(user.plan_tier if user else "free")

    if len(files) > limits.max_batch_files:
        raise HTTPException(400, f"Batch limit is {limits.max_batch_files} files. You sent {len(files)}.")
    if not files:
        raise HTTPException(400, "At least one file is required.")

    # protect requires a non-empty password in batch mode
    if tool_type == "protect" and not user_password:
        raise HTTPException(400, "user_password is required for batch protect.")

    kw = {"languages": languages, "user_password": user_password, "owner_password": owner_password, "password": password}
    service_fn = _get_batch_fn(tool_type, kw)
    out_ext = _out_ext(tool_type)
    ip = get_client_ip(request)

    # PDF-input tools: check every file is a valid PDF
    _PDF_TOOLS = {
        "compress", "repair", "ocr", "pdfa", "pdf-to-word", "pdf-to-excel",
        "pdf-to-powerpoint", "scan-to-pdf", "protect", "unlock",
    }
    need_pdf_check = tool_type in _PDF_TOOLS

    # Read and validate all files upfront
    file_data: list[tuple[str, bytes]] = []
    for f in files:
        content = await f.read()
        _check_size(content, limits.max_file_mb, f.filename or "")
        if need_pdf_check:
            _require_pdf(content, f.filename or "file")
        file_data.append((f.filename or "file", content))

    timeout_s = _TOOL_TIMEOUTS.get(tool_type, DEFAULT_TASK_TIMEOUT_SECONDS)
    sem = asyncio.Semaphore(4)
    db_lock = asyncio.Lock()

    async def _process_one(filename: str, content: bytes) -> dict:
        tid = uuid.uuid4()
        suffix = Path(filename).suffix or ".pdf"
        in_key  = f"{tid}_input{suffix}"
        out_key = f"{tid}_output{out_ext}"
        storage.save_bytes(in_key, content)

        task = Task(
            id=tid,
            user_id=user.id if user else None,
            tool_type=tool_type,
            status="processing",
            input_key=in_key,
            output_key=out_key,
            file_size_bytes=len(content),
            metadata_json={"original_name": filename, "batch": True},
        )
        async with db_lock:
            db.add(task)
            db.add(UsageLog(
                user_id=user.id if user else None,
                ip_address=ip,
                tool_type=tool_type,
                file_size_bytes=len(content),
            ))
            await db.commit()

        try:
            async with sem:
                result = await asyncio.wait_for(
                    asyncio.to_thread(
                        service_fn,
                        storage.get_local_path(in_key),
                        storage.get_local_path(out_key),
                    ),
                    timeout=timeout_s,
                )
            res_dict = result if isinstance(result, dict) else {}
            async with db_lock:
                task.status = "completed"
                task.metadata_json = {"original_name": filename, "batch": True, **res_dict}
                if user:
                    db.add(ActivityLog(
                        user_id=user.id,
                        action=tool_type,
                        description=_activity_desc(tool_type, task.metadata_json, len(content)),
                        ip_address=ip,
                    ))
                await db.commit()
            return {
                "task_id": str(tid),
                "file": filename,
                "status": "completed",
                "download_url": f"/api/v1/tasks/{tid}/download",
                **res_dict,
            }
        except asyncio.TimeoutError:
            async with db_lock:
                task.status = "failed"
                task.metadata_json = {"original_name": filename, "error": f"Timed out after {timeout_s}s"}
                await db.commit()
            return {"task_id": str(tid), "file": filename, "status": "failed", "error": f"Timed out after {timeout_s}s"}
        except Exception as exc:
            async with db_lock:
                task.status = "failed"
                task.metadata_json = {"original_name": filename, "error": str(exc)}
                await db.commit()
            return {"task_id": str(tid), "file": filename, "status": "failed", "error": str(exc)}

    results = list(await asyncio.gather(*[_process_one(fn, ct) for fn, ct in file_data]))
    completed = sum(1 for r in results if r["status"] == "completed")

    return {
        "tool_type": tool_type,
        "total": len(results),
        "completed": completed,
        "failed": len(results) - completed,
        "results": results,
    }