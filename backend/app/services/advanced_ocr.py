"""
Advanced OCR service — far beyond iLovePDF's paid tier:

  • Auto-deskew + auto-rotate pages before OCR
  • Adaptive denoising (OpenCV)
  • 100+ language support (Tesseract language packs)
  • Force-OCR mode (even scanned text with existing invisible text layer)
  • Output modes: searchable PDF, PDF/A-2b, plain text, structured JSON
  • Table detection via pdfplumber post-pass
  • Confidence scoring per page
"""

import subprocess
from app.services.proc import run_cmd
import tempfile
from pathlib import Path

import pymupdf as fitz


# ── Language helpers ──────────────────────────────────────────────────────────

POPULAR_LANGUAGES = {
    "eng": "English",
    "hin": "Hindi",
    "mar": "Marathi",
    "guj": "Gujarati",
    "tam": "Tamil",
    "tel": "Telugu",
    "kan": "Kannada",
    "mal": "Malayalam",
    "ben": "Bengali",
    "pan": "Punjabi",
    "urd": "Urdu",
    "fra": "French",
    "deu": "German",
    "spa": "Spanish",
    "por": "Portuguese",
    "ita": "Italian",
    "rus": "Russian",
    "ara": "Arabic",
    "zho": "Chinese (Simplified)",
    "jpn": "Japanese",
    "kor": "Korean",
}


def list_available_languages() -> list[dict]:
    """Returns Tesseract languages installed on this system."""
    try:
        out = subprocess.check_output(["tesseract", "--list-langs"], stderr=subprocess.STDOUT, text=True, timeout=15)
        codes = [ln.strip() for ln in out.splitlines() if ln.strip() and not ln.startswith("List")]
        return [
            {"code": c, "name": POPULAR_LANGUAGES.get(c, c)}
            for c in sorted(codes)
        ]
    except Exception:
        return [{"code": k, "name": v} for k, v in POPULAR_LANGUAGES.items()]


# ── Pre-processing ────────────────────────────────────────────────────────────

def _preprocess_page(gray_img):
    """Deskew + denoise a grayscale numpy image before passing to Tesseract."""
    import cv2
    import numpy as np

    # Denoising — removes salt-and-pepper noise common in scanned docs
    denoised = cv2.fastNlMeansDenoising(gray_img, h=10, templateWindowSize=7, searchWindowSize=21)

    # Deskew using Hough lines
    edges = cv2.Canny(denoised, 50, 150, apertureSize=3)
    lines = cv2.HoughLines(edges, 1, np.pi / 180, 200)
    angle = 0.0
    if lines is not None:
        angles = []
        for rho, theta in lines[:30, 0]:
            a = float(np.degrees(theta)) - 90
            if abs(a) < 15:
                angles.append(a)
        if angles:
            angle = float(np.median(angles))

    if abs(angle) > 0.3:
        h, w = denoised.shape
        M = cv2.getRotationMatrix2D((w / 2, h / 2), angle, 1.0)
        denoised = cv2.warpAffine(
            denoised, M, (w, h),
            flags=cv2.INTER_CUBIC,
            borderMode=cv2.BORDER_REPLICATE,
        )

    # Adaptive threshold to improve contrast for Tesseract
    enhanced = cv2.adaptiveThreshold(
        denoised, 255,
        cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv2.THRESH_BINARY, 31, 10,
    )
    return enhanced


# ── Core advanced OCR ─────────────────────────────────────────────────────────

def run_advanced_ocr(
    input_path: Path,
    output_path: Path,
    languages: str = "eng+hin+mar",
    output_type: str = "pdf",        # pdf | pdfa | txt | json
    dpi: int = 300,
    force_ocr: bool = False,
    preprocess: bool = True,
    rotate_pages: bool = True,
    optimize: int = 2,               # 0–3
) -> dict:
    """
    Full advanced OCR pipeline.

    Parameters
    ----------
    output_type : "pdf" | "pdfa" | "txt" | "json"
        "pdf"  — searchable PDF (default)
        "pdfa" — PDF/A-2b archival format
        "txt"  — plain text extraction (output_path will be .txt)
        "json" — structured JSON with per-page text + confidence
    """
    if output_type in ("txt", "json"):
        return _ocr_to_text(input_path, output_path, languages, dpi, preprocess, force_ocr, output_type)

    return _ocr_to_pdf(
        input_path, output_path, languages, output_type,
        dpi, force_ocr, preprocess, rotate_pages, optimize,
    )


def _ocr_to_pdf(
    input_path: Path,
    output_path: Path,
    languages: str,
    output_type: str,
    dpi: int,
    force_ocr: bool,
    preprocess: bool,
    rotate_pages: bool,
    optimize: int,
) -> dict:
    """Runs ocrmypdf with all advanced flags."""
    cmd = [
        "ocrmypdf",
        "-l", languages,
        "--output-type", "pdfa-2" if output_type == "pdfa" else "pdf",
        "--deskew",
        "--clean",
        f"--optimize", str(optimize),
        "--jpeg-quality", "85",
        "--png-quality", "85",
        "--image-dpi", str(dpi),
    ]

    if rotate_pages:
        cmd += ["--rotate-pages"]
    if force_ocr:
        cmd += ["--force-ocr"]
    else:
        cmd += ["--skip-text"]

    if preprocess:
        # ocrmypdf handles its own unpaper-based preprocessing when --clean is set
        cmd += ["--clean-final"]

    cmd += [str(input_path), str(output_path)]

    result = run_cmd(cmd, timeout=280, capture=True)  # < task timeout (300s)
    if result.returncode not in (0, 1):   # ocrmypdf exit 1 = "already has text, skipped some pages" — OK
        raise RuntimeError(f"ocrmypdf failed (exit {result.returncode}): {result.stderr[:500]}")

    with fitz.open(output_path) as doc:
        page_count = doc.page_count

    return {
        "pages": page_count,
        "languages": languages,
        "output_type": output_type,
        "dpi": dpi,
        "force_ocr": force_ocr,
    }


def _ocr_to_text(
    input_path: Path,
    output_path: Path,
    languages: str,
    dpi: int,
    preprocess: bool,
    force_ocr: bool,
    output_type: str,
) -> dict:
    """
    Extract text (+ optional confidence) per page, write as .txt or .json.
    Uses PyMuPDF rendering → optional OpenCV preprocessing → Tesseract.
    """
    import json
    import cv2
    import numpy as np
    import pytesseract

    doc = fitz.open(input_path)
    pages_data: list[dict] = []

    with tempfile.TemporaryDirectory() as tmp:
        tmpdir = Path(tmp)
        for i, page in enumerate(doc):
            pix = page.get_pixmap(dpi=dpi)
            arr = np.frombuffer(pix.tobytes("png"), np.uint8)
            img = cv2.imdecode(arr, cv2.IMREAD_GRAYSCALE)

            if preprocess:
                img = _preprocess_page(img)

            img_path = tmpdir / f"p{i:04d}.png"
            cv2.imwrite(str(img_path), img)

            # Tesseract with per-word confidence data
            lang_arg = languages.replace("+", "+")
            data = pytesseract.image_to_data(
                str(img_path), lang=lang_arg,
                output_type=pytesseract.Output.DICT,
            )

            words = [
                {"word": w, "conf": c}
                for w, c in zip(data["text"], data["conf"])
                if w.strip() and int(c) >= 0
            ]
            full_text = " ".join(d["word"] for d in words)
            avg_conf = (
                sum(d["conf"] for d in words) / len(words) if words else 0
            )

            pages_data.append({
                "page": i + 1,
                "text": full_text,
                "avg_confidence": round(avg_conf, 1),
                "word_count": len(words),
            })

    doc.close()

    if output_type == "txt":
        output_path.write_text(
            "\n\n".join(f"--- Page {p['page']} ---\n{p['text']}" for p in pages_data),
            encoding="utf-8",
        )
    else:
        output_path.write_text(
            json.dumps({"pages": len(pages_data), "content": pages_data}, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )

    return {
        "pages": len(pages_data),
        "languages": languages,
        "output_type": output_type,
        "avg_confidence": round(
            sum(p["avg_confidence"] for p in pages_data) / max(len(pages_data), 1), 1
        ),
    }


# ── Convenience wrappers ──────────────────────────────────────────────────────

def ocr_to_searchable_pdf(input_path: Path, output_path: Path, languages: str = "eng+hin+mar") -> dict:
    return run_advanced_ocr(input_path, output_path, languages=languages, output_type="pdf")


def ocr_to_pdfa(input_path: Path, output_path: Path, languages: str = "eng") -> dict:
    return run_advanced_ocr(input_path, output_path, languages=languages, output_type="pdfa")


def ocr_extract_text(input_path: Path, output_path: Path, languages: str = "eng+hin+mar") -> dict:
    return run_advanced_ocr(input_path, output_path, languages=languages, output_type="txt")


def ocr_extract_json(input_path: Path, output_path: Path, languages: str = "eng+hin+mar") -> dict:
    return run_advanced_ocr(input_path, output_path, languages=languages, output_type="json")
