"""
Plan limits — DoxPDF gives everything free that iLovePDF charges for.

Free tier intentionally has no gating:
  - 500 MB per file (iLovePDF free: 25 MB)
  - 50 files per batch (iLovePDF free: 2–5)
  - Unlimited daily tasks (iLovePDF free: limited)
  - ALL tools unlocked (iLovePDF free: subset only)
  - Advanced OCR (iLovePDF: premium)
  - 24-hour file retention (iLovePDF free: shorter)
"""

from dataclasses import dataclass, field


@dataclass(frozen=True)
class PlanLimits:
    max_file_mb: int          # per-file upload ceiling
    max_batch_files: int      # max files in one /tasks/batch call
    daily_tasks: int          # 0 = unlimited
    file_ttl_minutes: int     # how long output files are kept
    all_tools: bool           # True = every tool enabled
    advanced_ocr: bool        # multilingual + deskew + denoise
    priority_queue: bool      # Celery priority bump


PLANS: dict[str, PlanLimits] = {
    # ── Free ─────────────────────────────────────────────────────────────────
    # Intentionally beats every competitor's paid tier.
    "free": PlanLimits(
        max_file_mb=500,
        max_batch_files=50,
        daily_tasks=0,
        file_ttl_minutes=1440,    # 24 hours
        all_tools=True,
        advanced_ocr=True,
        priority_queue=False,
    ),

    # ── Pro ──────────────────────────────────────────────────────────────────
    # Retained for future monetization; currently same as free.
    "pro": PlanLimits(
        max_file_mb=2048,
        max_batch_files=200,
        daily_tasks=0,
        file_ttl_minutes=10080,   # 7 days
        all_tools=True,
        advanced_ocr=True,
        priority_queue=True,
    ),

    # ── Enterprise ───────────────────────────────────────────────────────────
    "enterprise": PlanLimits(
        max_file_mb=10240,
        max_batch_files=1000,
        daily_tasks=0,
        file_ttl_minutes=43200,   # 30 days
        all_tools=True,
        advanced_ocr=True,
        priority_queue=True,
    ),
}


def get_limits(plan_tier: str) -> PlanLimits:
    return PLANS.get(plan_tier, PLANS["free"])


# Tools that belong to each functional group
TOOL_GROUPS: dict[str, list[str]] = {
    "ORGANIZE":          ["merge-pdf", "split-pdf", "organize-pdf", "rotate-pdf", "remove-pages",
                          "reorder-pages", "copy-pdf", "crop-pdf"],
    "OPTIMIZE":          ["compress", "repair", "ocr", "pdfa", "scan-to-pdf"],
    "CONVERT_TO_PDF":    ["office-to-pdf", "word-to-pdf", "powerpoint-to-pdf", "excel-to-pdf",
                          "jpg-to-pdf", "web-to-pdf"],
    "CONVERT_FROM_PDF":  ["pdf-to-word", "pdf-to-word-ocr", "pdf-to-powerpoint",
                          "pdf-to-excel", "pdf-to-excel-ocr", "pdf-to-jpg", "pdf-to-markdown"],
    "EDIT_FORMS":        ["edit-pdf", "watermark-pdf", "add-page-numbers", "pdf-forms"],
    "SECURITY_SIGN":     ["protect", "unlock", "redact", "esign", "esign-pkcs12"],
    "EXTRACT_WORKFLOW":  ["compare", "extract", "translate"],
}
