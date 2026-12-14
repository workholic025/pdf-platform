"""
All PDF-task API endpoints.

Design
------
• Every tool is FREE and UNLIMITED — no premium gates.
• Anonymous users (no JWT) get the same tools as logged-in users.
• Logged-in users get task history tied to their account.
• File-size cap: 500 MB per file (vs iLovePDF free: 25 MB).
• Batch: up to 50 files per call (vs iLovePDF free: 2–5).
• Advanced OCR: multilingual + deskew + denoise + confidence scoring.

Pattern
-------
1. Validate file type / size
2. Save to storage
3. Create Task row + UsageLog row
4. Run service function in thread (asyncio.to_thread) — event loop never blocked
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
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_client_ip, get_current_user
from app.core.limits import get_limits
from app.db.models import Task, UsageLog, User
from app.db.session import get_db
from app.services.storage import storage

router = APIRouter(prefix="/tasks", tags=["PDF Tasks"])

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

# ── Validation helpers ────────────────────────────────────────────────────────

def _require_pdf(content: bytes, field: str = "file") -> None:
    if not content.startswith(b"%PDF"):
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


def _out_ext(tool_type: str) -> str:
    _, fname = _OUTPUT_META.get(tool_type, (_PDF, "output.pdf"))
    return Path(fname).suffix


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

    try:
        result = await asyncio.to_thread(fn)
        task.status = "completed"
        if isinstance(result, dict):
            task.metadata_json = {**extra, **result}
        await db.commit()
    except Exception as exc:
        task.status = "failed"
        task.metadata_json = {**extra, "error": str(exc)}
        await db.commit()
        raise HTTPException(500, f"Processing failed: {exc}")

    dl = f"/api/v1/tasks/{task_id}/download"
    return {"task_id": str(task_id), "status": "completed", "download_url": dl, **task.metadata_json}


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
async def download_task_output(task_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Task).where(Task.id == task_id))
    task = result.scalar_one_or_none()
    if not task or not task.output_key:
        raise HTTPException(404, "File not found or task not complete.")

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
    target_kb: int | None = Form(default=None),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.pdf_engines import compress_pdf_file
    content = await file.read()
    _require_pdf(content)
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(content, limits.max_file_mb, file.filename or "")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_compressed.pdf"
    storage.save_bytes(in_key, content)
    return await _run(
        db, "compress", in_key, out_key,
        lambda: compress_pdf_file(storage.get_local_path(in_key), storage.get_local_path(out_key), target_kb),
        {"original_name": file.filename}, user, get_client_ip(request), len(content),
    )


@router.post("/repair")
async def repair_pdf_endpoint(
    request: Request,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.pdf_engines import repair_pdf
    content = await file.read()
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(content, limits.max_file_mb, file.filename or "")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_repaired.pdf"
    storage.save_bytes(in_key, content)
    return await _run(
        db, "repair", in_key, out_key,
        lambda: repair_pdf(storage.get_local_path(in_key), storage.get_local_path(out_key)),
        {"original_name": file.filename}, user, get_client_ip(request), len(content),
    )


@router.post("/ocr")
async def ocr_pdf_endpoint(
    request: Request,
    file: UploadFile = File(...),
    languages: str = Form(default="eng+hin+mar"),
    force_ocr: bool = Form(default=False),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    """Standard OCR — makes a PDF searchable. Free, unlimited pages."""
    from app.services.non_ai_pipeline import run_ocr_pdf
    content = await file.read()
    _require_pdf(content)
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(content, limits.max_file_mb, file.filename or "")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_ocr.pdf"
    storage.save_bytes(in_key, content)
    return await _run(
        db, "ocr", in_key, out_key,
        lambda: run_ocr_pdf(storage.get_local_path(in_key), storage.get_local_path(out_key), languages=languages),
        {"original_name": file.filename, "languages": languages},
        user, get_client_ip(request), len(content),
    )


@router.post("/ocr-advanced")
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
    from app.services.advanced_ocr import run_advanced_ocr
    content = await file.read()
    _require_pdf(content)
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(content, limits.max_file_mb, file.filename or "")
    if output_type not in ("pdf", "pdfa", "txt", "json"):
        raise HTTPException(400, "output_type must be one of: pdf, pdfa, txt, json")
    ext_map  = {"pdf": ".pdf", "pdfa": ".pdf", "txt": ".txt", "json": ".json"}
    tool_map = {"pdf": "ocr-advanced", "pdfa": "pdfa", "txt": "ocr-txt", "json": "ocr-json"}
    tid = uuid.uuid4()
    in_key  = f"{tid}_input.pdf"
    out_key = f"{tid}_ocr{ext_map[output_type]}"
    storage.save_bytes(in_key, content)
    return await _run(
        db, tool_map[output_type], in_key, out_key,
        lambda: run_advanced_ocr(
            storage.get_local_path(in_key), storage.get_local_path(out_key),
            languages=languages, output_type=output_type,
            dpi=dpi, force_ocr=force_ocr,
            preprocess=preprocess, rotate_pages=rotate_pages,
        ),
        {"original_name": file.filename, "languages": languages, "output_type": output_type},
        user, get_client_ip(request), len(content),
    )


@router.get("/ocr/languages")
async def list_ocr_languages():
    """Returns all OCR languages installed on this server (100+). Free."""
    from app.services.advanced_ocr import list_available_languages
    return {"languages": await asyncio.to_thread(list_available_languages)}


@router.post("/pdf-to-pdfa")
async def pdf_to_pdfa_endpoint(
    request: Request,
    file: UploadFile = File(...),
    languages: str = Form(default="eng"),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.non_ai_pipeline import run_ocr_pdf
    content = await file.read()
    _require_pdf(content)
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(content, limits.max_file_mb, file.filename or "")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_pdfa.pdf"
    storage.save_bytes(in_key, content)
    return await _run(
        db, "pdfa", in_key, out_key,
        lambda: run_ocr_pdf(storage.get_local_path(in_key), storage.get_local_path(out_key), languages=languages, pdfa=True),
        {"original_name": file.filename}, user, get_client_ip(request), len(content),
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
    content = await file.read()
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(content, limits.max_file_mb, file.filename or "")
    tid = uuid.uuid4()
    suffix = Path(file.filename or "file.docx").suffix
    in_key, out_key = f"{tid}_input{suffix}", f"{tid}_converted.pdf"
    storage.save_bytes(in_key, content)
    def _run_office():
        p = storage.get_local_path(out_key)
        office_to_pdf(storage.get_local_path(in_key), p.parent).rename(p)
    return await _run(db, "office-to-pdf", in_key, out_key, _run_office, {"original_name": file.filename}, user, get_client_ip(request), len(content))


@router.post("/word-to-pdf")
async def word_to_pdf_endpoint(
    request: Request,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.non_ai_pipeline import office_to_pdf
    _require_ext(file.filename or "", ".docx", ".doc", ".odt")
    content = await file.read()
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(content, limits.max_file_mb, file.filename or "")
    tid = uuid.uuid4()
    suffix = Path(file.filename or "doc.docx").suffix
    in_key, out_key = f"{tid}_input{suffix}", f"{tid}_converted.pdf"
    storage.save_bytes(in_key, content)
    def _run_word():
        p = storage.get_local_path(out_key)
        office_to_pdf(storage.get_local_path(in_key), p.parent).rename(p)
    return await _run(db, "word-to-pdf", in_key, out_key, _run_word, {"original_name": file.filename}, user, get_client_ip(request), len(content))


@router.post("/powerpoint-to-pdf")
async def powerpoint_to_pdf_endpoint(
    request: Request,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.non_ai_pipeline import office_to_pdf
    _require_ext(file.filename or "", ".pptx", ".ppt", ".odp")
    content = await file.read()
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(content, limits.max_file_mb, file.filename or "")
    tid = uuid.uuid4()
    suffix = Path(file.filename or "pres.pptx").suffix
    in_key, out_key = f"{tid}_input{suffix}", f"{tid}_converted.pdf"
    storage.save_bytes(in_key, content)
    def _run_ppt():
        p = storage.get_local_path(out_key)
        office_to_pdf(storage.get_local_path(in_key), p.parent).rename(p)
    return await _run(db, "powerpoint-to-pdf", in_key, out_key, _run_ppt, {"original_name": file.filename}, user, get_client_ip(request), len(content))


@router.post("/excel-to-pdf")
async def excel_to_pdf_endpoint(
    request: Request,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.non_ai_pipeline import office_to_pdf
    _require_ext(file.filename or "", ".xlsx", ".xls", ".ods")
    content = await file.read()
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(content, limits.max_file_mb, file.filename or "")
    tid = uuid.uuid4()
    suffix = Path(file.filename or "sheet.xlsx").suffix
    in_key, out_key = f"{tid}_input{suffix}", f"{tid}_converted.pdf"
    storage.save_bytes(in_key, content)
    def _run_xl():
        p = storage.get_local_path(out_key)
        office_to_pdf(storage.get_local_path(in_key), p.parent).rename(p)
    return await _run(db, "excel-to-pdf", in_key, out_key, _run_xl, {"original_name": file.filename}, user, get_client_ip(request), len(content))


@router.post("/web-to-pdf")
async def web_to_pdf_endpoint(
    request: Request,
    url: str = Form(...),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.non_ai_pipeline import web_to_pdf
    if not url.startswith(("http://", "https://")):
        raise HTTPException(400, "url must start with http:// or https://")
    tid = uuid.uuid4()
    out_key = f"{tid}_webpage.pdf"
    return await _run(
        db, "web-to-pdf", "", out_key,
        lambda: web_to_pdf(url, storage.get_local_path(out_key)),
        {"url": url}, user, get_client_ip(request),
    )


@router.post("/scan-to-pdf")
async def scan_to_pdf_endpoint(
    request: Request,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.non_ai_pipeline import scan_to_pdf
    _require_ext(file.filename or "", ".pdf", ".png", ".jpg", ".jpeg", ".tiff", ".tif", ".bmp")
    content = await file.read()
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(content, limits.max_file_mb, file.filename or "")
    tid = uuid.uuid4()
    suffix = Path(file.filename or "scan.pdf").suffix
    in_key, out_key = f"{tid}_input{suffix}", f"{tid}_deskewed.pdf"
    storage.save_bytes(in_key, content)
    return await _run(
        db, "scan-to-pdf", in_key, out_key,
        lambda: scan_to_pdf(storage.get_local_path(in_key), storage.get_local_path(out_key)),
        {"original_name": file.filename}, user, get_client_ip(request), len(content),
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
    content = await file.read()
    _require_pdf(content)
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(content, limits.max_file_mb, file.filename or "")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_converted.docx"
    storage.save_bytes(in_key, content)
    return await _run(
        db, "pdf-to-word", in_key, out_key,
        lambda: pdf_to_word(storage.get_local_path(in_key), storage.get_local_path(out_key)),
        {"original_name": file.filename}, user, get_client_ip(request), len(content),
    )


@router.post("/pdf-to-word-ocr")
async def pdf_to_word_ocr_endpoint(
    request: Request,
    file: UploadFile = File(...),
    languages: str = Form(default="eng+hin+mar"),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.non_ai_pipeline import pdf_to_word
    content = await file.read()
    _require_pdf(content)
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(content, limits.max_file_mb, file.filename or "")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_converted_ocr.docx"
    storage.save_bytes(in_key, content)
    return await _run(
        db, "pdf-to-word-ocr", in_key, out_key,
        lambda: pdf_to_word(storage.get_local_path(in_key), storage.get_local_path(out_key), use_ocr=True, languages=languages),
        {"original_name": file.filename, "languages": languages}, user, get_client_ip(request), len(content),
    )


@router.post("/pdf-to-powerpoint")
async def pdf_to_powerpoint_endpoint(
    request: Request,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.non_ai_pipeline import pdf_to_powerpoint
    content = await file.read()
    _require_pdf(content)
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(content, limits.max_file_mb, file.filename or "")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_converted.pptx"
    storage.save_bytes(in_key, content)
    return await _run(
        db, "pdf-to-powerpoint", in_key, out_key,
        lambda: pdf_to_powerpoint(storage.get_local_path(in_key), storage.get_local_path(out_key)),
        {"original_name": file.filename}, user, get_client_ip(request), len(content),
    )


@router.post("/pdf-to-excel")
async def pdf_to_excel_endpoint(
    request: Request,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.non_ai_pipeline import pdf_to_excel
    content = await file.read()
    _require_pdf(content)
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(content, limits.max_file_mb, file.filename or "")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_converted.xlsx"
    storage.save_bytes(in_key, content)
    return await _run(
        db, "pdf-to-excel", in_key, out_key,
        lambda: pdf_to_excel(storage.get_local_path(in_key), storage.get_local_path(out_key)),
        {"original_name": file.filename}, user, get_client_ip(request), len(content),
    )


@router.post("/pdf-to-excel-ocr")
async def pdf_to_excel_ocr_endpoint(
    request: Request,
    file: UploadFile = File(...),
    languages: str = Form(default="eng+hin+mar"),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.non_ai_pipeline import pdf_to_excel
    content = await file.read()
    _require_pdf(content)
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(content, limits.max_file_mb, file.filename or "")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_converted_ocr.xlsx"
    storage.save_bytes(in_key, content)
    return await _run(
        db, "pdf-to-excel-ocr", in_key, out_key,
        lambda: pdf_to_excel(storage.get_local_path(in_key), storage.get_local_path(out_key), use_ocr=True, languages=languages),
        {"original_name": file.filename, "languages": languages}, user, get_client_ip(request), len(content),
    )


@router.post("/pdf-to-markdown")
async def pdf_to_markdown_endpoint(
    request: Request,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.non_ai_pipeline import pdf_to_markdown
    content = await file.read()
    _require_pdf(content)
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(content, limits.max_file_mb, file.filename or "")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_converted.md"
    storage.save_bytes(in_key, content)
    def _md():
        md = pdf_to_markdown(storage.get_local_path(in_key))
        storage.save_bytes(out_key, md.encode())
        return {"chars": len(md)}
    return await _run(db, "pdf-to-markdown", in_key, out_key, _md, {"original_name": file.filename}, user, get_client_ip(request), len(content))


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
    content = await file.read()
    _require_pdf(content)
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(content, limits.max_file_mb, file.filename or "")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_protected.pdf"
    storage.save_bytes(in_key, content)
    return await _run(
        db, "protect", in_key, out_key,
        lambda: protect_pdf(
            storage.get_local_path(in_key), storage.get_local_path(out_key),
            user_password=user_password, owner_password=owner_password,
            allow_print=allow_print, allow_extract=allow_extract,
        ),
        {"original_name": file.filename}, user, get_client_ip(request), len(content),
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
    content = await file.read()
    _require_pdf(content)
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(content, limits.max_file_mb, file.filename or "")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_unlocked.pdf"
    storage.save_bytes(in_key, content)
    return await _run(
        db, "unlock", in_key, out_key,
        lambda: unlock_pdf(storage.get_local_path(in_key), storage.get_local_path(out_key), password=password),
        {"original_name": file.filename}, user, get_client_ip(request), len(content),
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
    content = await file.read()
    _require_pdf(content)
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(content, limits.max_file_mb, file.filename or "")
    try:
        rects = [(int(r[0]), tuple(r[1])) for r in json.loads(rects_json)]
    except Exception:
        raise HTTPException(400, "rects_json must be JSON array of [page_index, [x0,y0,x1,y1]]")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_redacted.pdf"
    storage.save_bytes(in_key, content)
    return await _run(
        db, "redact", in_key, out_key,
        lambda: real_redact_pdf(
            storage.get_local_path(in_key), storage.get_local_path(out_key),
            rects_by_page=rects, scrub_meta=scrub_meta,
        ),
        {"original_name": file.filename, "regions": len(rects)}, user, get_client_ip(request), len(content),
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
    content = await file.read()
    _require_pdf(content)
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(content, limits.max_file_mb, file.filename or "")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_redacted.pdf"
    storage.save_bytes(in_key, content)
    return await _run(
        db, "redact", in_key, out_key,
        lambda: text_redact_pdf(storage.get_local_path(in_key), storage.get_local_path(out_key), terms=terms),
        {"original_name": file.filename, "terms": terms}, user, get_client_ip(request), len(content),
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
    pdf_bytes = await pdf_file.read()
    sig_bytes = await sig_image.read()
    _require_pdf(pdf_bytes, "pdf_file")
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(pdf_bytes, limits.max_file_mb, pdf_file.filename or "")
    tid = uuid.uuid4()
    in_key, sig_key, out_key = f"{tid}_input.pdf", f"{tid}_signature.png", f"{tid}_signed.pdf"
    storage.save_bytes(in_key, pdf_bytes)
    storage.save_bytes(sig_key, sig_bytes)
    return await _run(
        db, "esign", in_key, out_key,
        lambda: esign_simple(
            storage.get_local_path(in_key), storage.get_local_path(out_key),
            sig_image_path=storage.get_local_path(sig_key),
            page_index=page_index,
        ),
        {"original_name": pdf_file.filename, "page_index": page_index},
        user, get_client_ip(request), len(pdf_bytes),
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
    pdf_bytes = await pdf_file.read()
    sig_bytes = await sig_image.read()
    _require_pdf(pdf_bytes, "pdf_file")
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(pdf_bytes, limits.max_file_mb, pdf_file.filename or "")
    tid = uuid.uuid4()
    in_key, sig_key, out_key = f"{tid}_input.pdf", f"{tid}_signature.png", f"{tid}_signed.pdf"
    storage.save_bytes(in_key, pdf_bytes)
    storage.save_bytes(sig_key, sig_bytes)
    return await _run(
        db, "esign", in_key, out_key,
        lambda: visual_sign_pdf(
            storage.get_local_path(in_key), storage.get_local_path(out_key),
            sig_image_path=storage.get_local_path(sig_key),
            page_index=page_index, bbox=(x0, y0, x1, y1),
        ),
        {"original_name": pdf_file.filename, "page_index": page_index},
        user, get_client_ip(request), len(pdf_bytes),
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
    pdf_bytes = await pdf_file.read()
    pfx_bytes = await pfx_file.read()
    _require_pdf(pdf_bytes, "pdf_file")
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(pdf_bytes, limits.max_file_mb, pdf_file.filename or "")
    tid = uuid.uuid4()
    in_key, pfx_key, out_key = f"{tid}_input.pdf", f"{tid}_cert.pfx", f"{tid}_signed_pkcs12.pdf"
    storage.save_bytes(in_key, pdf_bytes)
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
        user, get_client_ip(request), len(pdf_bytes),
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
    b1, b2 = await file1.read(), await file2.read()
    _require_pdf(b1, "file1")
    _require_pdf(b2, "file2")
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(b1, limits.max_file_mb, file1.filename or "")
    _check_size(b2, limits.max_file_mb, file2.filename or "")
    tid = uuid.uuid4()
    k1, k2, out_key = f"{tid}_doc1.pdf", f"{tid}_doc2.pdf", f"{tid}_comparison.json"
    storage.save_bytes(k1, b1)
    storage.save_bytes(k2, b2)
    def _compare():
        result = compare_pdfs(storage.get_local_path(k1), storage.get_local_path(k2))
        storage.save_bytes(out_key, json.dumps(result, ensure_ascii=False).encode())
        return result
    return await _run(
        db, "compare", k1, out_key, _compare,
        {"doc1": file1.filename, "doc2": file2.filename},
        user, get_client_ip(request), len(b1) + len(b2),
    )


@router.post("/pdf-extract")
async def extract_pdf_endpoint(
    request: Request,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.pdf_engines import extract_pdf_content
    content = await file.read()
    _require_pdf(content)
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(content, limits.max_file_mb, file.filename or "")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_extracted.json"
    storage.save_bytes(in_key, content)
    def _extract():
        result = extract_pdf_content(storage.get_local_path(in_key))
        storage.save_bytes(out_key, json.dumps(result, ensure_ascii=False).encode())
        preview_parts = [p.get("text", "").strip()[:400] for p in result.get("text", [])[:3] if p.get("text", "").strip()]
        text_preview = "\n\n".join(preview_parts) or "No text found."
        return {"pages": result["pages"], "text_preview": text_preview, "has_tables": bool(result.get("tables"))}
    return await _run(db, "extract", in_key, out_key, _extract, {"original_name": file.filename}, user, get_client_ip(request), len(content))


@router.post("/translate")
async def translate_pdf_endpoint(
    request: Request,
    file: UploadFile = File(...),
    from_lang: str = Form(default="en"),
    to_lang: str = Form(default="hi"),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    from app.services.non_ai_pipeline import translate_pdf
    content = await file.read()
    _require_pdf(content)
    limits = get_limits(user.plan_tier if user else "free")
    _check_size(content, limits.max_file_mb, file.filename or "")
    tid = uuid.uuid4()
    in_key, out_key = f"{tid}_input.pdf", f"{tid}_translated.pdf"
    storage.save_bytes(in_key, content)
    return await _run(
        db, "translate", in_key, out_key,
        lambda: translate_pdf(
            storage.get_local_path(in_key), storage.get_local_path(out_key),
            from_code=from_lang, to_code=to_lang,
        ),
        {"original_name": file.filename, "from_lang": from_lang, "to_lang": to_lang},
        user, get_client_ip(request), len(content),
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
        "protect":           lambda i, o: security_sign.protect_pdf(i, o, user_password=kw.get("user_password", "doxpdf"), owner_password=kw.get("owner_password")),
        "unlock":            lambda i, o: security_sign.unlock_pdf(i, o, password=kw.get("password", "")),
    }
    fn = MAP.get(tool_type)
    if not fn:
        raise HTTPException(400, f"tool_type '{tool_type}' is not supported in batch mode.")
    return fn


@router.post("/batch")
async def batch_process(
    request: Request,
    tool_type: str = Form(...),
    files: list[UploadFile] = File(...),
    languages: str = Form(default="eng+hin+mar"),
    user_password: str = Form(default="doxpdf"),
    owner_password: str | None = Form(default=None),
    password: str = Form(default=""),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    """
    Process up to 50 files with the same tool in one API call.
    Free for all users — iLovePDF allows 2–5 files free; DoxPDF allows 50.
    All files are processed concurrently.
    """
    limits = get_limits(user.plan_tier if user else "free")

    if len(files) > limits.max_batch_files:
        raise HTTPException(400, f"Batch limit is {limits.max_batch_files} files. You sent {len(files)}.")
    if not files:
        raise HTTPException(400, "At least one file is required.")

    kw = {"languages": languages, "user_password": user_password, "owner_password": owner_password, "password": password}
    service_fn = _get_batch_fn(tool_type, kw)
    out_ext = _out_ext(tool_type)
    ip = get_client_ip(request)

    # Read and validate all files upfront
    file_data: list[tuple[str, bytes]] = []
    for f in files:
        content = await f.read()
        _check_size(content, limits.max_file_mb, f.filename or "")
        file_data.append((f.filename or "file", content))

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
        db.add(task)
        db.add(UsageLog(
            user_id=user.id if user else None,
            ip_address=ip,
            tool_type=tool_type,
            file_size_bytes=len(content),
        ))
        await db.commit()

        try:
            result = await asyncio.to_thread(
                service_fn,
                storage.get_local_path(in_key),
                storage.get_local_path(out_key),
            )
            task.status = "completed"
            task.metadata_json = {"original_name": filename, "batch": True, **(result or {})}
            await db.commit()
            return {
                "task_id": str(tid),
                "file": filename,
                "status": "completed",
                "download_url": f"/api/v1/tasks/{tid}/download",
                **(result or {}),
            }
        except Exception as exc:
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
