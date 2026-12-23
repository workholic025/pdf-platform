import logging
import re
import os
import subprocess
from app.services.proc import run_cmd
import sys
import tempfile
from pathlib import Path

logger = logging.getLogger(__name__)

import openpyxl
import pdfplumber
import pymupdf as fitz
import pymupdf4llm
from pdf2docx import Converter


class LibreOfficeNotFoundError(RuntimeError):
    """
    Raised when soffice (LibreOffice) is required but not found on the server.
    Callers should surface this as a 503 with a user-readable message.
    """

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


_SOFFICE_CANDIDATES = [
    # Windows
    r"C:\Program Files\LibreOffice\program\soffice.exe",
    r"C:\Program Files (x86)\LibreOffice\program\soffice.exe",
    r"C:\Program Files\LibreOffice 7\program\soffice.exe",
    # Linux (Debian/Ubuntu/RHEL packages)
    "/usr/bin/soffice",
    "/usr/lib/libreoffice/program/soffice",
    "/usr/lib64/libreoffice/program/soffice",
    "/snap/bin/libreoffice",
    # macOS
    "/Applications/LibreOffice.app/Contents/MacOS/soffice",
]


def _soffice_available() -> bool:
    import shutil
    if shutil.which("soffice"):
        return True
    return any(os.path.exists(p) for p in _SOFFICE_CANDIDATES)


def _soffice_cmd() -> str:
    import shutil
    if shutil.which("soffice"):
        return "soffice"
    for p in _SOFFICE_CANDIDATES:
        if os.path.exists(p):
            return p
    return "soffice"  # last-resort: let subprocess raise a clear FileNotFoundError


# ── Office / LibreOffice conversions ─────────────────────────────────────────

def office_to_pdf(input_path: Path, output_dir: Path) -> Path:
    """
    Convert an Office file to PDF using LibreOffice headless.

    Uses a per-job temp directory for LibreOffice's --outdir to avoid concurrent
    conversions of files with the same stem clobbering each other's output.

    Raises LibreOfficeNotFoundError (→ HTTP 503) if soffice is not installed.
    """
    if not _soffice_available():
        raise LibreOfficeNotFoundError(
            "Office to PDF requires LibreOffice, which is not installed on this server. "
            "Install LibreOffice 7+ and restart the backend service."
        )
    with tempfile.TemporaryDirectory() as _job_tmp:
        job_dir = Path(_job_tmp)
        # A private LibreOffice profile per job: two conversions sharing the default
        # profile make the second soffice hang or exit immediately.
        profile_uri = (job_dir / "lo_profile").as_uri()
        cmd = [
            _soffice_cmd(), f"-env:UserInstallation={profile_uri}",
            "--headless", "--norestore", "--convert-to", "pdf",
            "--outdir", str(job_dir), str(input_path),
        ]
        run_cmd(cmd, timeout=110, check=True, capture=True)  # < task timeout (120s); kills soffice.bin
        job_pdf = job_dir / f"{input_path.stem}.pdf"
        if not job_pdf.exists():
            raise RuntimeError(f"LibreOffice did not produce {job_pdf.name}")
        final_pdf = output_dir / f"{input_path.stem}.pdf"
        import shutil
        shutil.move(str(job_pdf), str(final_pdf))
    return final_pdf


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
        result = run_cmd(cmd, timeout=280, env=_ocr_env())  # < task timeout (300s)
        if result.returncode == 9:
            # Exit code 9: all pages already have a text layer — just copy as-is
            import shutil
            shutil.copy2(str(input_path), str(output_path))
        elif result.returncode != 0:
            raise subprocess.CalledProcessError(result.returncode, cmd)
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
    from openpyxl.styles import Font, PatternFill, Alignment
    from openpyxl.utils import get_column_letter

    source = input_path
    if use_ocr:
        ocr_tmp = input_path.with_suffix(".ocr.pdf")
        source = run_ocr_pdf(input_path, ocr_tmp, languages=languages)

    # ── Style helpers ──────────────────────────────────────────────────────────
    _HEADER_FONT   = Font(bold=True, color="FFFFFF", size=10)
    _HEADER_FILL   = PatternFill("solid", fgColor="4F46E5")
    _HEADER_ALIGN  = Alignment(horizontal="center", vertical="center", wrap_text=True)
    _CELL_ALIGN    = Alignment(vertical="top", wrap_text=True)
    _MAX_COL_WIDTH = 50
    _MIN_COL_WIDTH = 8

    def _write_table(ws, rows: list[list[str]]) -> None:
        """Write a 2-D list of strings to ws starting at next empty row."""
        if not rows:
            return
        start_row = ws.max_row + (1 if ws.max_row > 1 else 0)
        for r_idx, row in enumerate(rows):
            excel_row = start_row + r_idx
            for c_idx, cell_val in enumerate(row, start=1):
                cell = ws.cell(row=excel_row, column=c_idx, value=str(cell_val) if cell_val else "")
                if r_idx == 0:
                    cell.font   = _HEADER_FONT
                    cell.fill   = _HEADER_FILL
                    cell.alignment = _HEADER_ALIGN
                else:
                    cell.alignment = _CELL_ALIGN

    def _auto_fit(ws) -> None:
        """Set column widths based on max content length in each column."""
        col_widths: dict[int, int] = {}
        for row in ws.iter_rows():
            for cell in row:
                if cell.value:
                    col_widths[cell.column] = max(
                        col_widths.get(cell.column, _MIN_COL_WIDTH),
                        min(len(str(cell.value)), _MAX_COL_WIDTH),
                    )
        for col_idx, width in col_widths.items():
            ws.column_dimensions[get_column_letter(col_idx)].width = width + 2

    def _safe_sheet_name(base: str) -> str:
        """Excel sheet names: max 31 chars, no special chars."""
        for ch in r'\/:*?[]':
            base = base.replace(ch, "")
        return base[:31]

    # ── Extract tables page by page ────────────────────────────────────────────
    wb   = openpyxl.Workbook()
    wb.remove(wb.active)          # start with no sheets; we create them explicitly

    fitz_doc = fitz.open(str(source))
    page_count = fitz_doc.page_count

    text_rows: list[tuple[int, str]] = []  # (page_num, line) for pages with no tables
    has_raster_images = False               # set True if any page contains embedded images

    with pdfplumber.open(source) as plumber_pdf:
        for page_num in range(1, page_count + 1):
            fitz_page    = fitz_doc[page_num - 1]
            plumber_page = plumber_pdf.pages[page_num - 1]
            if not has_raster_images and fitz_page.get_images():
                has_raster_images = True

            all_tables: list[list[list[str]]] = []

            # Pass 1 — PyMuPDF find_tables (best for bordered/lattice tables)
            try:
                fitz_tables = fitz_page.find_tables()
                for tbl in fitz_tables.tables:
                    rows = tbl.extract()   # list[list[str | None]]
                    cleaned = [[str(c).strip() if c else "" for c in row] for row in rows if any(c for c in row)]
                    if len(cleaned) >= 2:  # at least a header + one data row
                        all_tables.append(cleaned)
            except Exception:
                pass

            # Pass 2 — pdfplumber stream mode (best for borderless/whitespace tables)
            if not all_tables:
                try:
                    stream_tables = plumber_page.extract_tables({
                        "vertical_strategy":   "text",
                        "horizontal_strategy": "text",
                        "snap_tolerance":      3,
                        "join_tolerance":      3,
                        "min_words_vertical":  3,
                        "min_words_horizontal": 1,
                    }) or []
                    for tbl in stream_tables:
                        cleaned = [[str(c).strip() if c else "" for c in row] for row in tbl if any(c for c in row)]
                        if len(cleaned) >= 2:
                            all_tables.append(cleaned)
                except Exception:
                    pass

            if all_tables:
                for t_idx, table_rows in enumerate(all_tables, start=1):
                    sheet_name = _safe_sheet_name(
                        f"P{page_num}" if len(all_tables) == 1 else f"P{page_num}T{t_idx}"
                    )
                    ws = wb.create_sheet(title=sheet_name)
                    _write_table(ws, table_rows)
                    _auto_fit(ws)
            else:
                # Collect page text for the fallback sheet
                page_text = plumber_page.extract_text() or ""
                for line in page_text.splitlines():
                    line = line.strip()
                    if line:
                        text_rows.append((page_num, line))

    fitz_doc.close()

    # ── Fallback: pages with no tables get a plain-text sheet ─────────────────
    if text_rows:
        ws_text = wb.create_sheet(title="Extracted Text")
        ws_text.cell(row=1, column=1, value="Page").font  = Font(bold=True)
        ws_text.cell(row=1, column=2, value="Text").font  = Font(bold=True)
        for r_idx, (pg, line) in enumerate(text_rows, start=2):
            ws_text.cell(row=r_idx, column=1, value=pg)
            ws_text.cell(row=r_idx, column=2, value=line)
        ws_text.column_dimensions["A"].width = 6
        ws_text.column_dimensions["B"].width = 80

    # ── Safety net: workbook must have at least one sheet ─────────────────────
    if not wb.sheetnames:
        ws_empty = wb.create_sheet(title="No Tables Found")
        if has_raster_images:
            ws_empty["A1"] = (
                "This PDF is image-only / scanned (no selectable text). "
                "Run “OCR PDF” first to make it text-searchable, then convert to Excel."
            )
        else:
            ws_empty["A1"] = "No tables or extractable text were found in this PDF."
        ws_empty["A1"].font = Font(italic=True, color="64748B")
        ws_empty.column_dimensions["A"].width = 80

    wb.save(output_path)
    return output_path


# ── PDF → PowerPoint (editable slides) ───────────────────────────────────────

def pdf_to_powerpoint(input_path: Path, output_path: Path) -> Path:
    """
    Convert PDF to PPTX with editable text boxes and placed images.

    - Slide dimensions match the first page's aspect ratio (13.333 in wide).
    - Pages with a different orientation are scaled/centered (letterboxed).
    - Text blocks → TextBox shapes with approximate font size / bold / italic / color.
    - Embedded images → Picture shapes; /SMask alpha is composited to PNG.
    - Scanned / image-only pages fall back to a full-page raster image.
    """
    from pptx import Presentation
    from pptx.util import Inches, Pt
    from pptx.dml.color import RGBColor
    from pptx.oxml.ns import qn
    from lxml import etree

    _SLIDE_W_IN = 13.333  # standard widescreen width (inches)

    doc = fitz.open(str(input_path))

    # Size the presentation to match the first page's aspect ratio
    fp = doc[0]
    slide_w_in = _SLIDE_W_IN
    slide_h_in = slide_w_in * fp.rect.height / fp.rect.width

    prs = Presentation()
    prs.slide_width  = Inches(slide_w_in)
    prs.slide_height = Inches(slide_h_in)
    blank_layout = prs.slide_layouts[6]

    # ── Helpers ───────────────────────────────────────────────────────────────

    def _no_format(shape) -> None:
        """Transparent fill + no border on a shape."""
        spPr = shape._element.spPr
        for tag in (qn("a:solidFill"), qn("a:gradFill"), qn("a:noFill"), qn("a:pattFill")):
            el = spPr.find(tag)
            if el is not None:
                spPr.remove(el)
        etree.SubElement(spPr, qn("a:noFill"))
        ln_el = spPr.find(qn("a:ln"))
        if ln_el is not None:
            spPr.remove(ln_el)
        ln_el = etree.SubElement(spPr, qn("a:ln"))
        etree.SubElement(ln_el, qn("a:noFill"))

    def _fit_page(page_w_pt: float, page_h_pt: float):
        """
        Returns (scale, offset_x_in, offset_y_in) to fit a PDF page into the
        slide without stretching, centered.
        """
        page_w_in = page_w_pt / 72
        page_h_in = page_h_pt / 72
        scale     = min(slide_w_in / page_w_in, slide_h_in / page_h_in)
        ox        = (slide_w_in - page_w_in * scale) / 2
        oy        = (slide_h_in - page_h_in * scale) / 2
        return scale, ox, oy

    def _map(x_pt, y_pt, pw, ph, scale, ox, oy):
        """PDF points → slide inches."""
        return x_pt / 72 * scale + ox, y_pt / 72 * scale + oy

    def _extract_image_png(xref: int, smask: int, page: fitz.Page, rect: fitz.Rect) -> bytes:
        """PNG bytes for image xref; composites /SMask alpha when present.
        Falls back to a page-region raster if fitz compositing fails."""
        try:
            base = fitz.Pixmap(doc, xref)
            # Drop existing alpha before compositing; convert to RGB
            if base.alpha:
                base = fitz.Pixmap(base, 0)
            if base.colorspace and base.colorspace.n != 3:
                base = fitz.Pixmap(fitz.csRGB, base)
            if smask:
                mask = fitz.Pixmap(doc, smask)
                if mask.colorspace and mask.colorspace.n != 1:
                    mask = fitz.Pixmap(fitz.csGRAY, mask)
                # Resize mask to match base if dimensions differ
                if mask.width != base.width or mask.height != base.height:
                    try:
                        from PIL import Image
                        import io as _io
                        m_img = Image.open(_io.BytesIO(mask.tobytes("png")))
                        m_img = m_img.resize((base.width, base.height), Image.LANCZOS).convert("L")
                        buf = _io.BytesIO()
                        m_img.save(buf, "PNG")
                        mask = fitz.Pixmap(buf.getvalue())
                    except Exception as _e:
                        logger.warning("pdf_to_pptx: SMask resize failed xref=%d smask=%d: %r", xref, smask, _e)
                        mask = None
                if mask is not None:
                    # Two-arg constructor: fitz.Pixmap(base_rgb, gray_mask) → RGBA
                    base = fitz.Pixmap(base, mask)
            return base.tobytes("png")
        except Exception as exc:
            logger.warning(
                "pdf_to_pptx: fitz compositing failed xref=%d smask=%d (%r) — falling back to page-region raster",
                xref, smask, exc,
            )
            try:
                return page.get_pixmap(clip=rect, dpi=200, alpha=False).tobytes("png")
            except Exception as fb_exc:
                logger.warning("pdf_to_pptx: page-region raster fallback failed xref=%d: %r", xref, fb_exc)
                return b""

    # ── Per-page rendering ────────────────────────────────────────────────────

    with tempfile.TemporaryDirectory() as tmp:
        tmpdir = Path(tmp)

        for page_idx, page in enumerate(doc):
            pw, ph      = page.rect.width, page.rect.height
            scale, ox, oy = _fit_page(pw, ph)
            slide       = prs.slides.add_slide(blank_layout)

            has_text  = bool(page.get_text().strip())
            has_images = bool(page.get_images())

            # Scanned / image-only page → single full-page raster
            if not has_text and has_images:
                pix = page.get_pixmap(dpi=150)
                scan_path = tmpdir / f"scan_{page_idx:04d}.png"
                pix.save(str(scan_path))
                slide.shapes.add_picture(
                    str(scan_path),
                    Inches(ox), Inches(oy),
                    Inches(pw / 72 * scale), Inches(ph / 72 * scale),
                )
                continue

            # ── Text blocks ──────────────────────────────────────────────
            page_dict = page.get_text("dict")
            for block in page_dict.get("blocks", []):
                if block.get("type") != 0:
                    continue
                bx0, by0, bx1, by1 = block["bbox"]
                if (bx1 - bx0) < 1 or (by1 - by0) < 1:
                    continue

                sx0, sy0 = _map(bx0, by0, pw, ph, scale, ox, oy)
                sx1, sy1 = _map(bx1, by1, pw, ph, scale, ox, oy)
                s_w = max(sx1 - sx0, 0.1)
                s_h = max(sy1 - sy0, 0.1)

                try:
                    txBox = slide.shapes.add_textbox(
                        Inches(sx0), Inches(sy0), Inches(s_w), Inches(s_h)
                    )
                    _no_format(txBox)
                    tf = txBox.text_frame
                    tf.word_wrap     = True
                    tf.margin_left   = Pt(1)
                    tf.margin_right  = Pt(1)
                    tf.margin_top    = Pt(1)
                    tf.margin_bottom = Pt(1)

                    first_para = True
                    for line in block.get("lines", []):
                        p = tf.paragraphs[0] if first_para else tf.add_paragraph()
                        first_para = False
                        for span in line.get("spans", []):
                            txt = span.get("text", "")
                            if not txt:
                                continue
                            run = p.add_run()
                            run.text = txt
                            flags     = span.get("flags", 0)
                            font_sz   = span.get("size", 12)
                            color_int = span.get("color", 0)
                            if not isinstance(color_int, int):
                                color_int = 0
                            run.font.bold   = bool(flags & 16)
                            run.font.italic = bool(flags & 2)
                            run.font.size   = Pt(max(6, font_sz * scale))
                            run.font.color.rgb = RGBColor(
                                (color_int >> 16) & 0xFF,
                                (color_int >> 8)  & 0xFF,
                                color_int & 0xFF,
                            )
                except Exception:
                    continue

            # ── Background fills (large solid-colour rects from drawings) ────
            try:
                from pptx.util import Emu
                from pptx.dml.color import RGBColor as _RGB
                for drw in page.get_drawings():
                    if drw.get("type") != "f":          # filled rect only
                        continue
                    fill = drw.get("fill")
                    if not fill or fill == (1, 1, 1):   # skip white fills
                        continue
                    r = drw.get("rect")
                    if not r:
                        continue
                    area = (r.x1 - r.x0) * (r.y1 - r.y0)
                    if area < (pw * ph * 0.01):         # skip tiny decorations (<1% of page)
                        continue
                    fx0, fy0 = _map(r.x0, r.y0, pw, ph, scale, ox, oy)
                    fx1, fy1 = _map(r.x1, r.y1, pw, ph, scale, ox, oy)
                    fw = max(fx1 - fx0, 0.05)
                    fh = max(fy1 - fy0, 0.05)
                    shape = slide.shapes.add_shape(
                        1,  # MSO_SHAPE_TYPE.RECTANGLE
                        Inches(fx0), Inches(fy0), Inches(fw), Inches(fh),
                    )
                    r_int = int(fill[0] * 255)
                    g_int = int(fill[1] * 255)
                    b_int = int(fill[2] * 255)
                    shape.fill.solid()
                    shape.fill.fore_color.rgb = _RGB(r_int, g_int, b_int)
                    shape.line.fill.background()
                    # Push behind text/images by moving to back in XML
                    sp_tree = slide.shapes._spTree
                    sp_tree.remove(shape._element)
                    sp_tree.insert(2, shape._element)
            except Exception:
                pass

            # ── Embedded images ──────────────────────────────────────────
            seen_xrefs: set[int] = set()
            for img_info in page.get_images(full=True):
                xref  = img_info[0]
                smask = img_info[1]
                if xref in seen_xrefs:
                    continue
                seen_xrefs.add(xref)
                try:
                    rects = page.get_image_rects(xref)
                    if not rects:
                        continue
                    r = rects[0]
                    png = _extract_image_png(xref, smask, page, r)
                    if not png:
                        continue
                    ix0, iy0 = _map(r.x0, r.y0, pw, ph, scale, ox, oy)
                    ix1, iy1 = _map(r.x1, r.y1, pw, ph, scale, ox, oy)
                    img_path = tmpdir / f"img_{page_idx:04d}_{xref}.png"
                    img_path.write_bytes(png)
                    slide.shapes.add_picture(
                        str(img_path),
                        Inches(ix0), Inches(iy0),
                        Inches(max(ix1 - ix0, 0.05)), Inches(max(iy1 - iy0, 0.05)),
                    )
                except Exception as exc:
                    logger.warning("pdf_to_pptx: could not place image xref=%d on slide %d: %r", xref, page_idx, exc)
                    continue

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

_W2P_BLOCKED_HOSTS = (
    "googlesyndication.com", "doubleclick.net", "googletagmanager.com",
    "googletagservices.com", "google-analytics.com", "analytics.google.com",
    "facebook.net", "connect.facebook.net", "ads.twitter.com",
    "platform.twitter.com", "disqus.com", "cdn.ampproject.org",
    "hotjar.com", "intercom.io", "crisp.chat", "tpc.googlesyndication.com",
)


def web_to_pdf(
    url: str,
    output_path: Path,
    viewport_width: int = 1440,
    viewport_height: int = 900,
    page_format: str = "A4",
    landscape: bool = False,
) -> dict:
    from playwright.sync_api import sync_playwright

    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            args=["--no-sandbox", "--disable-setuid-sandbox",
                  "--disable-gpu", "--disable-dev-shm-usage"],
        )
        ctx = browser.new_context(
            user_agent=(
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/121.0.0.0 Safari/537.36"
            ),
            viewport={"width": viewport_width, "height": viewport_height},
        )
        page = ctx.new_page()

        def _block_ads(route, request):
            if any(h in request.url for h in _W2P_BLOCKED_HOSTS):
                route.abort()
            else:
                route.continue_()

        page.route("**/*", _block_ads)

        page.goto(url, wait_until="domcontentloaded", timeout=45_000)

        # Give JS a moment, then try networkidle as best-effort
        try:
            page.wait_for_load_state("networkidle", timeout=5_000)
        except Exception:
            pass

        page.pdf(
            path=str(output_path),
            format=page_format,
            landscape=landscape,
            print_background=True,
        )
        browser.close()
    return {"format": page_format, "landscape": landscape}


def web_screenshot(
    url: str, output_path: Path,
    width: int = 1280, height: int = 800,
) -> None:
    """Take a JPEG screenshot of *url* at the given viewport and save to output_path."""
    from playwright.sync_api import sync_playwright

    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            args=["--no-sandbox", "--disable-setuid-sandbox",
                  "--disable-gpu", "--disable-dev-shm-usage"],
        )
        ctx = browser.new_context(
            user_agent=(
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/121.0.0.0 Safari/537.36"
            ),
            viewport={"width": width, "height": height},
        )
        page = ctx.new_page()

        def _block_ads(route, request):
            if any(h in request.url for h in _W2P_BLOCKED_HOSTS):
                route.abort()
            else:
                route.continue_()

        page.route("**/*", _block_ads)
        page.goto(url, wait_until="domcontentloaded", timeout=25_000)
        try:
            page.wait_for_load_state("networkidle", timeout=5_000)
        except Exception:
            pass

        page.screenshot(
            path=str(output_path),
            type="jpeg",
            quality=85,
            full_page=False,
        )
        browser.close()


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
