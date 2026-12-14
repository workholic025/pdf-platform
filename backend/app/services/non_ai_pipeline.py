import re
import os
import subprocess
import sys
import tempfile
from pathlib import Path

import openpyxl
import pdfplumber
import pymupdf as fitz
import pymupdf4llm
from pdf2docx import Converter

# ── Paths ─────────────────────────────────────────────────────────────────────

# Tesseract Windows installation paths (try in order)
_TESSERACT_CANDIDATES = [
    r"C:\Program Files\Tesseract-OCR\tesseract.exe",
    r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
    r"C:\Users\DELL\AppData\Local\Programs\Tesseract-OCR\tesseract.exe",
]

# Local tessdata at backend/tessdata/ (has hin/mar/eng/osd)
_LOCAL_TESSDATA = Path(__file__).resolve().parents[2] / "tessdata"

# ── Helpers ───────────────────────────────────────────────────────────────────

def _tesseract_exe() -> str | None:
    """Return path to tesseract binary, or None if not installed."""
    import shutil
    t = shutil.which("tesseract")
    if t:
        return t
    for p in _TESSERACT_CANDIDATES:
        if os.path.exists(p):
            return p
    return None


def _ocr_env() -> dict:
    """Build subprocess env with Tesseract PATH and TESSDATA_PREFIX set."""
    env = os.environ.copy()
    tess = _tesseract_exe()
    if tess:
        tess_dir = str(Path(tess).parent)
        # Prepend tesseract dir to PATH so ocrmypdf can find it
        env["PATH"] = tess_dir + os.pathsep + env.get("PATH", "")
        # Prefer local tessdata (may have hin/mar) if present
        if _LOCAL_TESSDATA.is_dir():
            env["TESSDATA_PREFIX"] = str(_LOCAL_TESSDATA)
        else:
            default_td = Path(tess).parent / "tessdata"
            if default_td.is_dir():
                env["TESSDATA_PREFIX"] = str(default_td)
    return env


def _ocrmypdf_exe() -> str | None:
    """Return ocrmypdf executable from venv or system PATH."""
    import shutil
    # Check venv Scripts first
    venv_exe = Path(sys.executable).parent / "ocrmypdf.exe"
    if venv_exe.exists():
        return str(venv_exe)
    venv_exe_nix = Path(sys.executable).parent / "ocrmypdf"
    if venv_exe_nix.exists():
        return str(venv_exe_nix)
    return shutil.which("ocrmypdf")


def _ocrmypdf_available() -> bool:
    """True only if both ocrmypdf and tesseract binaries are found."""
    return bool(_ocrmypdf_exe()) and bool(_tesseract_exe())


def _soffice_available() -> bool:
    import shutil
    if shutil.which("soffice"):
        return True
    for p in [
        r"C:\Program Files\LibreOffice\program\soffice.exe",
        r"C:\Program Files (x86)\LibreOffice\program\soffice.exe",
    ]:
        if os.path.exists(p):
            return True
    return False


def _soffice_cmd() -> str:
    import shutil
    if shutil.which("soffice"):
        return "soffice"
    for p in [
        r"C:\Program Files\LibreOffice\program\soffice.exe",
        r"C:\Program Files (x86)\LibreOffice\program\soffice.exe",
    ]:
        if os.path.exists(p):
            return p
    return "soffice"


# ── Python-only converters (no LibreOffice needed) ───────────────────────────

def _docx_to_pdf_python(input_path: Path, output_path: Path) -> Path:
    """Convert .docx to PDF using python-docx + reportlab (no LibreOffice)."""
    from docx import Document
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.lib.units import cm
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
    from reportlab.lib import colors

    doc = Document(str(input_path))
    styles = getSampleStyleSheet()
    story = []

    for para in doc.paragraphs:
        text = para.text.strip()
        if not text:
            story.append(Spacer(1, 6))
            continue
        name = para.style.name
        if name.startswith("Heading 1"):
            story.append(Paragraph(text, styles["Heading1"]))
        elif name.startswith("Heading 2"):
            story.append(Paragraph(text, styles["Heading2"]))
        elif name.startswith("Heading 3"):
            story.append(Paragraph(text, styles["Heading3"]))
        else:
            story.append(Paragraph(text, styles["Normal"]))
        story.append(Spacer(1, 4))

    for tbl in doc.tables:
        data = [[cell.text or "" for cell in row.cells] for row in tbl.rows]
        if data:
            t = Table(data, repeatRows=1)
            t.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#4f46e5")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.grey),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
            ]))
            story.append(t)
            story.append(Spacer(1, 10))

    pdf = SimpleDocTemplate(str(output_path), pagesize=A4,
                            leftMargin=2*cm, rightMargin=2*cm,
                            topMargin=2*cm, bottomMargin=2*cm)
    pdf.build(story)
    return output_path


def _xlsx_to_pdf_python(input_path: Path, output_path: Path) -> Path:
    """Convert .xlsx to PDF using openpyxl + reportlab (no LibreOffice)."""
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4, landscape
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.lib.units import cm
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

    wb = openpyxl.load_workbook(str(input_path), data_only=True)
    styles_rl = getSampleStyleSheet()
    story = []

    for sheet_name in wb.sheetnames:
        ws = wb[sheet_name]
        story.append(Paragraph(f"Sheet: {sheet_name}", styles_rl["Heading2"]))
        data = []
        for row in ws.iter_rows(values_only=True):
            if any(c is not None for c in row):
                data.append([str(c) if c is not None else "" for c in row])
        if data:
            # Limit columns to avoid overflow
            max_cols = min(len(data[0]), 15)
            data = [r[:max_cols] for r in data]
            t = Table(data, repeatRows=1)
            t.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#059669")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTSIZE", (0, 0), (-1, -1), 7),
                ("GRID", (0, 0), (-1, -1), 0.3, colors.HexColor("#e2e8f0")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f0fdf4")]),
                ("WORDWRAP", (0, 0), (-1, -1), True),
            ]))
            story.append(t)
        story.append(Spacer(1, 16))

    pdf = SimpleDocTemplate(str(output_path), pagesize=landscape(A4),
                            leftMargin=1.5*cm, rightMargin=1.5*cm,
                            topMargin=1.5*cm, bottomMargin=1.5*cm)
    pdf.build(story)
    return output_path


def _pptx_to_pdf_python(input_path: Path, output_path: Path) -> Path:
    """Convert .pptx to PDF by rendering each slide as an image (python-pptx + PyMuPDF)."""
    from pptx import Presentation
    from pptx.util import Inches
    import io

    prs = Presentation(str(input_path))
    new_doc = fitz.open()

    with tempfile.TemporaryDirectory() as tmp:
        tmpdir = Path(tmp)
        for i, slide in enumerate(prs.slides):
            # Render slide to image using pptx's XML → build a simple composite
            slide_w = prs.slide_width.inches
            slide_h = prs.slide_height.inches
            dpi = 150
            px_w = int(slide_w * dpi)
            px_h = int(slide_h * dpi)

            # Create white background image
            try:
                from PIL import Image, ImageDraw, ImageFont
                img = Image.new("RGB", (px_w, px_h), "white")
                draw = ImageDraw.Draw(img)
                y_pos = 20
                for shape in slide.shapes:
                    if shape.has_text_frame:
                        for para in shape.text_frame.paragraphs:
                            text = para.text.strip()
                            if text:
                                draw.text((20, y_pos), text, fill="black")
                                y_pos += 24
                img_path = tmpdir / f"slide_{i:04d}.png"
                img.save(str(img_path))
            except Exception:
                # Fallback: blank white slide
                from PIL import Image
                img = Image.new("RGB", (px_w, px_h), "white")
                img_path = tmpdir / f"slide_{i:04d}.png"
                img.save(str(img_path))

            page = new_doc.new_page(width=slide_w * 72, height=slide_h * 72)
            page.insert_image(page.rect, filename=str(img_path))

        new_doc.save(str(output_path), garbage=4, deflate=True)
        new_doc.close()
    return output_path


# ── Office / LibreOffice conversions ─────────────────────────────────────────

def office_to_pdf(input_path: Path, output_dir: Path) -> Path:
    """Converts Office files to PDF. Uses LibreOffice if available, else Python fallback."""
    suffix = input_path.suffix.lower()
    out_pdf = output_dir / f"{input_path.stem}.pdf"

    if _soffice_available():
        cmd = [_soffice_cmd(), "--headless", "--convert-to", "pdf",
               "--outdir", str(output_dir), str(input_path)]
        subprocess.run(cmd, check=True, timeout=120)
        return out_pdf

    # Python-only fallbacks
    if suffix in (".docx", ".doc"):
        return _docx_to_pdf_python(input_path, out_pdf)
    if suffix in (".xlsx", ".xls"):
        return _xlsx_to_pdf_python(input_path, out_pdf)
    if suffix in (".pptx", ".ppt"):
        return _pptx_to_pdf_python(input_path, out_pdf)
    raise RuntimeError(
        f"Cannot convert {suffix}: LibreOffice is not installed and no Python fallback exists for this format."
    )


# ── OCR / PDF-A ───────────────────────────────────────────────────────────────

def run_ocr_pdf(
    input_path: Path,
    output_path: Path,
    languages: str = "eng+hin+mar",
    pdfa: bool = False,
) -> Path:
    """Make a PDF text-searchable. Uses ocrmypdf+Tesseract if available, else PyMuPDF text layer."""
    if _ocrmypdf_available():
        cmd = [
            _ocrmypdf_exe(), "-l", languages, "--skip-text",
            "--output-type", "pdfa" if pdfa else "pdf",
            str(input_path), str(output_path),
        ]
        subprocess.run(cmd, check=True, timeout=300, env=_ocr_env())
        return output_path

    # Fallback: use PyMuPDF — copies the PDF and adds invisible text layer where text is found
    doc = fitz.open(str(input_path))
    out = fitz.open()
    for page in doc:
        new_page = out.new_page(width=page.rect.width, height=page.rect.height)
        # Copy page content (renders as image)
        pix = page.get_pixmap(dpi=200)
        new_page.insert_image(new_page.rect, stream=pix.tobytes("png"))
        # Overlay searchable text blocks
        blocks = page.get_text("blocks")
        for b in blocks:
            x0, y0, x1, y1, text = b[0], b[1], b[2], b[3], b[4]
            if text.strip():
                new_page.insert_text(
                    fitz.Point(x0, y1),
                    text.strip(),
                    fontsize=max(1, int((y1 - y0) * 0.8)),
                    render_mode=3,  # invisible text layer
                )
    out.save(str(output_path), garbage=4, deflate=True)
    out.close()
    doc.close()
    return output_path


# ── PDF → Word / Excel ────────────────────────────────────────────────────────

def pdf_to_word(input_path: Path, output_path: Path, use_ocr: bool = False, languages: str = "eng+hin+mar") -> Path:
    source = input_path
    if use_ocr:
        ocr_tmp = input_path.with_suffix(".ocr.pdf")
        source = run_ocr_pdf(input_path, ocr_tmp, languages=languages)
    cv = Converter(str(source))
    cv.convert(str(output_path))
    cv.close()
    return output_path


def pdf_to_excel(input_path: Path, output_path: Path, use_ocr: bool = False, languages: str = "eng+hin+mar") -> Path:
    source = input_path
    if use_ocr:
        ocr_tmp = input_path.with_suffix(".ocr.pdf")
        source = run_ocr_pdf(input_path, ocr_tmp, languages=languages)
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Extracted Tables"
    with pdfplumber.open(source) as pdf:
        for page_num, page in enumerate(pdf.pages, start=1):
            tables = page.extract_tables() or []
            if tables:
                for table in tables:
                    ws.append([f"--- Page {page_num} ---"])
                    for row in table:
                        ws.append([cell or "" for cell in row])
            else:
                # No tables found — extract raw text rows
                text = page.extract_text() or ""
                if text.strip():
                    ws.append([f"--- Page {page_num} (text) ---"])
                    for line in text.split("\n"):
                        if line.strip():
                            ws.append([line.strip()])
    wb.save(output_path)
    return output_path


# ── PDF → PowerPoint (image-based) ───────────────────────────────────────────

def pdf_to_powerpoint(input_path: Path, output_path: Path) -> Path:
    """Renders each PDF page as an image and inserts it into a PPTX slide."""
    from pptx import Presentation
    from pptx.util import Emu

    doc = fitz.open(str(input_path))
    prs = Presentation()
    prs.slide_width  = Emu(9_144_000)
    prs.slide_height = Emu(6_858_000)
    blank_layout = prs.slide_layouts[6]

    with tempfile.TemporaryDirectory() as tmp:
        tmpdir = Path(tmp)
        for i, page in enumerate(doc):
            pix = page.get_pixmap(dpi=150)
            img_path = tmpdir / f"p{i:04d}.png"
            pix.save(str(img_path))
            slide = prs.slides.add_slide(blank_layout)
            slide.shapes.add_picture(
                str(img_path), 0, 0,
                prs.slide_width, prs.slide_height,
            )

    doc.close()
    prs.save(output_path)
    return output_path


# ── PDF → Markdown ────────────────────────────────────────────────────────────

def _clean_ocr_markdown(md: str) -> str:
    md = re.sub(r"(?<=[^\s,:;(\[])[ \t]+~~([^~\n]+?)~~", r"~~\1~~", md)
    md = re.sub(r"~~([^~\n]+?)~~[ \t]+(?=[^\s)\].,;:!?])", r"\1", md)
    md = re.sub(r"~~([^~\n]+?)~~", r"\1", md)
    md = re.sub(r"\n{3,}", "\n\n", md)
    return md.strip()

def pdf_to_markdown(input_path: Path) -> str:
    md = pymupdf4llm.to_markdown(
        str(input_path),
        ignore_graphics=True,
    )
    return _clean_ocr_markdown(md)


# ── Web → PDF (Playwright sync) ───────────────────────────────────────────────

def web_to_pdf(url: str, output_path: Path) -> Path:
    from playwright.sync_api import sync_playwright

    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page()
        page.goto(url, wait_until="networkidle", timeout=30_000)
        page.pdf(path=str(output_path), format="A4", print_background=True)
        browser.close()
    return output_path


# ── Scan → PDF (OpenCV deskew) ────────────────────────────────────────────────

def scan_to_pdf(input_path: Path, output_path: Path) -> dict:
    import cv2
    import numpy as np

    suffix = input_path.suffix.lower()

    if suffix in (".png", ".jpg", ".jpeg", ".tiff", ".tif", ".bmp"):
        img = cv2.imread(str(input_path), cv2.IMREAD_GRAYSCALE)
        img = _deskew(img)
        _, buf = cv2.imencode(".png", img)
        new_doc = fitz.open()
        page = new_doc.new_page(width=img.shape[1], height=img.shape[0])
        page.insert_image(page.rect, stream=buf.tobytes())
        new_doc.save(str(output_path), garbage=4, deflate=True)
        new_doc.close()
        pages = 1
    else:
        doc = fitz.open(str(input_path))
        new_doc = fitz.open()
        with tempfile.TemporaryDirectory() as tmp:
            tmpdir = Path(tmp)
            for i, page in enumerate(doc):
                pix = page.get_pixmap(dpi=200)
                arr = np.frombuffer(pix.tobytes("png"), np.uint8)
                img = cv2.imdecode(arr, cv2.IMREAD_GRAYSCALE)
                img = _deskew(img)
                img_path = tmpdir / f"d{i}.png"
                cv2.imwrite(str(img_path), img)
                new_page = new_doc.new_page(width=img.shape[1], height=img.shape[0])
                new_page.insert_image(new_page.rect, filename=str(img_path))
        pages = doc.page_count
        doc.close()
        new_doc.save(str(output_path), garbage=4, deflate=True)
        new_doc.close()

    return {"pages": pages}


def _deskew(gray_img):
    import cv2, numpy as np
    edges = cv2.Canny(gray_img, 50, 150, apertureSize=3)
    lines = cv2.HoughLines(edges, 1, np.pi / 180, 200)
    angle = 0.0
    if lines is not None:
        angles = []
        for _, theta in lines[:20, 0]:
            a = np.degrees(theta) - 90
            if abs(a) < 10:
                angles.append(a)
        if angles:
            angle = float(np.median(angles))
    if abs(angle) > 0.1:
        h, w = gray_img.shape
        M = cv2.getRotationMatrix2D((w // 2, h // 2), angle, 1.0)
        gray_img = cv2.warpAffine(
            gray_img, M, (w, h),
            flags=cv2.INTER_CUBIC,
            borderMode=cv2.BORDER_REPLICATE,
        )
    return gray_img


# ── Offline translation ───────────────────────────────────────────────────────

def translate_pdf(
    input_path: Path,
    output_path: Path,
    from_code: str = "en",
    to_code: str = "hi",
) -> dict:
    import argostranslate.package
    import argostranslate.translate
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

    try:
        argostranslate.package.update_package_index()
    except Exception:
        pass  # offline — use whatever is already installed

    available = argostranslate.package.get_available_packages()
    pkg = next(
        (p for p in available if p.from_code == from_code and p.to_code == to_code),
        None,
    )
    if pkg and not pkg.is_installed():
        argostranslate.package.install_from_path(pkg.download())
    elif pkg is None:
        # Check if already installed even if not in the online index
        installed = argostranslate.translate.get_installed_languages()
        codes = {lang.code for lang in installed}
        if from_code not in codes or to_code not in codes:
            raise ValueError(
                f"No translation package available for {from_code} → {to_code}. "
                "Ensure internet access so the language pack can be downloaded on first use."
            )

    with fitz.open(str(input_path)) as doc:
        full_text = "\n".join(doc[i].get_text() for i in range(doc.page_count))

    if not full_text.strip():
        raise ValueError("No extractable text found in PDF. For scanned PDFs please use OCR first.")

    translated = argostranslate.translate.translate(full_text, from_code, to_code)
    if not translated or translated == full_text:
        raise ValueError(
            f"Translation returned no output for {from_code} → {to_code}. "
            "The language pack may not be installed correctly."
        )

    styles = getSampleStyleSheet()
    story = []
    for para in translated.split("\n"):
        para = para.strip()
        if para:
            story.append(Paragraph(para, styles["Normal"]))
            story.append(Spacer(1, 6))

    pdf_doc = SimpleDocTemplate(str(output_path), pagesize=A4)
    pdf_doc.build(story)
    return {"from_lang": from_code, "to_lang": to_code}
