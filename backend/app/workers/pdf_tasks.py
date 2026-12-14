"""
Celery task definitions for all PDF-processing operations.

Usage pattern
-------------
1. HTTP route creates Task row (status=processing) and dispatches here via .delay()
2. Worker picks it up, calls the service function, updates Task.status in DB
3. Front-end polls GET /tasks/{task_id} for completion

All tasks accept storage keys (not raw file paths) so they work in both
single-server and distributed-worker deployments.
"""

import json
import uuid
from pathlib import Path

from sqlalchemy import select

from app.db.models import Task
from app.db.session import SyncSession          # import a synchronous session factory
from app.services.storage import storage
from app.workers.celery_app import celery_app


def _update_task(task_id_str: str, status: str, meta: dict):
    """Write task status + metadata back to Postgres (sync, inside worker process)."""
    task_id = uuid.UUID(task_id_str)
    with SyncSession() as session:
        task = session.get(Task, task_id)
        if task:
            task.status = status
            task.metadata_json = meta
            session.commit()


# ── OPTIMIZE ──────────────────────────────────────────────────────────────────

@celery_app.task(name="pdf_tasks.compress", bind=True)
def compress_task(self, task_id: str, input_key: str, output_key: str, target_kb: int | None = None):
    from app.services.pdf_engines import compress_pdf_file
    try:
        stats = compress_pdf_file(
            storage.get_local_path(input_key),
            storage.get_local_path(output_key),
            target_kb=target_kb,
        )
        _update_task(task_id, "completed", stats)
        return stats
    except Exception as exc:
        _update_task(task_id, "failed", {"error": str(exc)})
        raise


@celery_app.task(name="pdf_tasks.repair", bind=True)
def repair_task(self, task_id: str, input_key: str, output_key: str):
    from app.services.pdf_engines import repair_pdf
    try:
        stats = repair_pdf(storage.get_local_path(input_key), storage.get_local_path(output_key))
        _update_task(task_id, "completed", stats)
        return stats
    except Exception as exc:
        _update_task(task_id, "failed", {"error": str(exc)})
        raise


@celery_app.task(name="pdf_tasks.ocr", bind=True)
def ocr_task(self, task_id: str, input_key: str, output_key: str, languages: str = "eng+hin+mar"):
    from app.services.non_ai_pipeline import run_ocr_pdf
    try:
        run_ocr_pdf(storage.get_local_path(input_key), storage.get_local_path(output_key), languages=languages)
        _update_task(task_id, "completed", {"languages": languages})
    except Exception as exc:
        _update_task(task_id, "failed", {"error": str(exc)})
        raise


@celery_app.task(name="pdf_tasks.pdfa", bind=True)
def pdfa_task(self, task_id: str, input_key: str, output_key: str, languages: str = "eng"):
    from app.services.non_ai_pipeline import run_ocr_pdf
    try:
        run_ocr_pdf(storage.get_local_path(input_key), storage.get_local_path(output_key), languages=languages, pdfa=True)
        _update_task(task_id, "completed", {"languages": languages})
    except Exception as exc:
        _update_task(task_id, "failed", {"error": str(exc)})
        raise


# ── CONVERT TO PDF ────────────────────────────────────────────────────────────

@celery_app.task(name="pdf_tasks.office_to_pdf", bind=True)
def office_to_pdf_task(self, task_id: str, input_key: str, output_key: str, original_name: str = ""):
    from app.services.non_ai_pipeline import office_to_pdf
    try:
        in_path  = storage.get_local_path(input_key)
        out_path = storage.get_local_path(output_key)
        pdf_path = office_to_pdf(in_path, out_path.parent)
        pdf_path.rename(out_path)
        _update_task(task_id, "completed", {"original_name": original_name})
    except Exception as exc:
        _update_task(task_id, "failed", {"error": str(exc)})
        raise


@celery_app.task(name="pdf_tasks.web_to_pdf", bind=True)
def web_to_pdf_task(self, task_id: str, output_key: str, url: str):
    from app.services.non_ai_pipeline import web_to_pdf
    try:
        web_to_pdf(url, storage.get_local_path(output_key))
        _update_task(task_id, "completed", {"url": url})
    except Exception as exc:
        _update_task(task_id, "failed", {"error": str(exc)})
        raise


@celery_app.task(name="pdf_tasks.scan_to_pdf", bind=True, time_limit=300)
def scan_to_pdf_task(self, task_id: str, input_key: str, output_key: str):
    from app.services.non_ai_pipeline import scan_to_pdf
    try:
        result = scan_to_pdf(storage.get_local_path(input_key), storage.get_local_path(output_key))
        _update_task(task_id, "completed", result)
        return result
    except Exception as exc:
        _update_task(task_id, "failed", {"error": str(exc)})
        raise


# ── CONVERT FROM PDF ──────────────────────────────────────────────────────────

@celery_app.task(name="pdf_tasks.pdf_to_word", bind=True)
def pdf_to_word_task(self, task_id: str, input_key: str, output_key: str, use_ocr: bool = False, languages: str = "eng+hin+mar"):
    from app.services.non_ai_pipeline import pdf_to_word
    try:
        pdf_to_word(storage.get_local_path(input_key), storage.get_local_path(output_key), use_ocr=use_ocr, languages=languages)
        _update_task(task_id, "completed", {"use_ocr": use_ocr})
    except Exception as exc:
        _update_task(task_id, "failed", {"error": str(exc)})
        raise


@celery_app.task(name="pdf_tasks.pdf_to_powerpoint", bind=True, time_limit=600)
def pdf_to_powerpoint_task(self, task_id: str, input_key: str, output_key: str):
    from app.services.non_ai_pipeline import pdf_to_powerpoint
    try:
        pdf_to_powerpoint(storage.get_local_path(input_key), storage.get_local_path(output_key))
        _update_task(task_id, "completed", {})
    except Exception as exc:
        _update_task(task_id, "failed", {"error": str(exc)})
        raise


@celery_app.task(name="pdf_tasks.pdf_to_excel", bind=True)
def pdf_to_excel_task(self, task_id: str, input_key: str, output_key: str, use_ocr: bool = False, languages: str = "eng+hin+mar"):
    from app.services.non_ai_pipeline import pdf_to_excel
    try:
        pdf_to_excel(storage.get_local_path(input_key), storage.get_local_path(output_key), use_ocr=use_ocr, languages=languages)
        _update_task(task_id, "completed", {"use_ocr": use_ocr})
    except Exception as exc:
        _update_task(task_id, "failed", {"error": str(exc)})
        raise


@celery_app.task(name="pdf_tasks.pdf_to_markdown", bind=True)
def pdf_to_markdown_task(self, task_id: str, input_key: str, output_key: str):
    from app.services.non_ai_pipeline import pdf_to_markdown
    try:
        md = pdf_to_markdown(storage.get_local_path(input_key))
        storage.save_bytes(output_key, md.encode())
        _update_task(task_id, "completed", {"chars": len(md)})
    except Exception as exc:
        _update_task(task_id, "failed", {"error": str(exc)})
        raise


# ── SECURITY & SIGN ───────────────────────────────────────────────────────────

@celery_app.task(name="pdf_tasks.protect", bind=True)
def protect_task(
    self, task_id: str, input_key: str, output_key: str,
    user_password: str, owner_password: str | None = None,
    allow_print: bool = False, allow_extract: bool = False,
):
    from app.services.security_sign import protect_pdf
    try:
        protect_pdf(
            storage.get_local_path(input_key), storage.get_local_path(output_key),
            user_password=user_password, owner_password=owner_password,
            allow_print=allow_print, allow_extract=allow_extract,
        )
        _update_task(task_id, "completed", {})
    except Exception as exc:
        _update_task(task_id, "failed", {"error": str(exc)})
        raise


@celery_app.task(name="pdf_tasks.unlock", bind=True)
def unlock_task(self, task_id: str, input_key: str, output_key: str, password: str):
    from app.services.security_sign import unlock_pdf
    try:
        unlock_pdf(storage.get_local_path(input_key), storage.get_local_path(output_key), password=password)
        _update_task(task_id, "completed", {})
    except Exception as exc:
        _update_task(task_id, "failed", {"error": str(exc)})
        raise


@celery_app.task(name="pdf_tasks.redact", bind=True)
def redact_task(self, task_id: str, input_key: str, output_key: str, rects_json: str, scrub_meta: bool = True):
    from app.services.security_sign import real_redact_pdf
    try:
        rects = [(int(r[0]), tuple(r[1])) for r in json.loads(rects_json)]
        real_redact_pdf(
            storage.get_local_path(input_key), storage.get_local_path(output_key),
            rects_by_page=rects, scrub_meta=scrub_meta,
        )
        _update_task(task_id, "completed", {"regions": len(rects)})
    except Exception as exc:
        _update_task(task_id, "failed", {"error": str(exc)})
        raise


@celery_app.task(name="pdf_tasks.esign", bind=True)
def esign_task(
    self, task_id: str, input_key: str, output_key: str, sig_key: str,
    page_index: int = 0, x0: float = 0, y0: float = 0, x1: float = 200, y1: float = 100,
):
    from app.services.security_sign import visual_sign_pdf
    try:
        visual_sign_pdf(
            storage.get_local_path(input_key), storage.get_local_path(output_key),
            sig_image_path=storage.get_local_path(sig_key),
            page_index=page_index, bbox=(x0, y0, x1, y1),
        )
        _update_task(task_id, "completed", {"page_index": page_index})
    except Exception as exc:
        _update_task(task_id, "failed", {"error": str(exc)})
        raise


@celery_app.task(name="pdf_tasks.esign_pkcs12", bind=True)
def esign_pkcs12_task(
    self, task_id: str, input_key: str, output_key: str, pfx_key: str,
    pfx_passphrase: str = "", field_name: str = "DoxPDF_Signature", reason: str = "Signed via DoxPDF",
):
    from app.services.security_sign import digital_sign_pdf_pkcs12
    try:
        digital_sign_pdf_pkcs12(
            storage.get_local_path(input_key), storage.get_local_path(output_key),
            pfx_path=storage.get_local_path(pfx_key),
            pfx_passphrase=pfx_passphrase.encode(),
            field_name=field_name, reason=reason,
        )
        _update_task(task_id, "completed", {"reason": reason})
    except Exception as exc:
        _update_task(task_id, "failed", {"error": str(exc)})
        raise


# ── EXTRACT & WORKFLOW ────────────────────────────────────────────────────────

@celery_app.task(name="pdf_tasks.compare", bind=True)
def compare_task(self, task_id: str, key1: str, key2: str, output_key: str):
    from app.services.pdf_engines import compare_pdfs
    try:
        result = compare_pdfs(storage.get_local_path(key1), storage.get_local_path(key2))
        storage.save_bytes(output_key, json.dumps(result, ensure_ascii=False).encode())
        _update_task(task_id, "completed", {
            "identical": result["identical"],
            "changed_pages": result["changed_pages"],
        })
        return result
    except Exception as exc:
        _update_task(task_id, "failed", {"error": str(exc)})
        raise


@celery_app.task(name="pdf_tasks.extract", bind=True)
def extract_task(self, task_id: str, input_key: str, output_key: str):
    from app.services.pdf_engines import extract_pdf_content
    try:
        result = extract_pdf_content(storage.get_local_path(input_key))
        storage.save_bytes(output_key, json.dumps(result, ensure_ascii=False).encode())
        _update_task(task_id, "completed", {"pages": result["pages"]})
        return result
    except Exception as exc:
        _update_task(task_id, "failed", {"error": str(exc)})
        raise


@celery_app.task(name="pdf_tasks.translate", bind=True, time_limit=600)
def translate_task(self, task_id: str, input_key: str, output_key: str, from_code: str = "en", to_code: str = "hi"):
    from app.services.non_ai_pipeline import translate_pdf
    try:
        result = translate_pdf(
            storage.get_local_path(input_key), storage.get_local_path(output_key),
            from_code=from_code, to_code=to_code,
        )
        _update_task(task_id, "completed", result)
        return result
    except Exception as exc:
        _update_task(task_id, "failed", {"error": str(exc)})
        raise
