from pathlib import Path
import pymupdf as fitz

# ── Compression quality presets ──────────────────────────────────────────────
# max_dim:  maximum pixel length on the longest side of any embedded raster image.
#           Images below this threshold are left completely untouched.
# jpeg_q:   JPEG quality used when re-encoding downsampled images.
_QUALITY_PRESETS: dict[str, dict] = {
    "high":        {"max_dim": 0,    "jpeg_q": 85},   # structure-only; no pixel changes
    "recommended": {"max_dim": 1600, "jpeg_q": 80},   # mild resample: ~133 DPI on A4
    "extreme":     {"max_dim": 1100, "jpeg_q": 65},   # aggressive resample: ~90 DPI on A4
}
# Extreme-only last-resort rasterisation (image-heavy pages only)
_RASTER_DPI     = 150
_RASTER_QUALITY = 70


def _resample_embedded_images(doc: fitz.Document, max_dim: int, jpeg_quality: int) -> int:
    """
    Downsamples raster XObject images whose longest side exceeds max_dim pixels.
    Uses page.replace_image() so PyMuPDF owns all PDF dict updates (Filter, Width,
    Height, ColorSpace, BitsPerComponent) — avoids hand-rolled xref surgery that can
    leave streams zlib-wrapped under /DCTDecode and render solid black in viewers.

    Images with an /SMask (transparency mask) or alpha channel are skipped entirely
    to preserve transparency.  Text / vector content is never touched.
    """
    import io
    try:
        from PIL import Image
    except ImportError:
        return 0

    seen: set[int] = set()
    modified = 0

    for page in doc:
        for img_info in page.get_images(full=True):
            xref  = img_info[0]
            smask = img_info[1]  # non-zero xref = image has an /SMask alpha channel

            if xref in seen:
                continue
            seen.add(xref)

            # Skip transparent images — replacing them would destroy the alpha mask
            if smask != 0:
                continue

            try:
                info = doc.extract_image(xref)
                w, h = info["width"], info["height"]
                if max(w, h) <= max_dim:
                    continue

                pil = Image.open(io.BytesIO(info["image"]))
                if pil.mode in ("RGBA", "LA", "PA"):
                    continue  # alpha present in pixel data — skip

                scale = max_dim / max(w, h)
                new_w = max(1, int(w * scale))
                new_h = max(1, int(h * scale))
                pil = pil.resize((new_w, new_h), Image.LANCZOS)
                if pil.mode not in ("RGB", "L"):
                    pil = pil.convert("RGB")

                buf = io.BytesIO()
                pil.save(buf, "JPEG", quality=jpeg_quality, optimize=True)

                # replace_image updates all required PDF dictionary entries internally;
                # no manual xref_set_key / update_stream needed.
                page.replace_image(xref, stream=buf.getvalue())
                modified += 1
            except Exception:
                continue

    return modified


def _page_has_raster_images(page: fitz.Page) -> bool:
    return len(page.get_images()) > 0


def compress_pdf_file(
    input_path: Path,
    output_path: Path,
    quality: str = "recommended",
    target_kb: int | None = None,
) -> dict:
    """
    Compress a PDF with three quality levels.

    high        — deflate + garbage-collect only; never modifies a single pixel.
    recommended — also downsamples large embedded images to ~133 DPI (default).
    extreme     — aggressive image resample to ~90 DPI; as a last resort (when
                  target_kb is set and still not met) rasterises only image-heavy
                  pages at 150 DPI/JPEG 70 — text-only pages are NEVER rasterised.
    """
    if quality not in _QUALITY_PRESETS:
        quality = "recommended"

    original_size = input_path.stat().st_size
    preset = _QUALITY_PRESETS[quality]

    if quality == "high":
        doc = fitz.open(input_path)
        doc.save(output_path, garbage=4, deflate=True, deflate_images=True, clean=True)
        doc.close()
    else:
        doc = fitz.open(input_path)
        _resample_embedded_images(doc, preset["max_dim"], preset["jpeg_q"])
        doc.save(output_path, garbage=4, deflate=True, deflate_images=True, clean=True)
        doc.close()

        # Extreme + target_kb: rasterise image-heavy pages as an absolute last resort
        if quality == "extreme" and target_kb:
            compressed_size = output_path.stat().st_size
            if (compressed_size / 1024) > target_kb:
                doc = fitz.open(output_path)
                new_doc = fitz.open()
                for page in doc:
                    if not _page_has_raster_images(page):
                        # Pure text/vector page — copy without rasterising
                        new_doc.insert_pdf(doc, from_page=page.number, to_page=page.number)
                    else:
                        pix = page.get_pixmap(dpi=_RASTER_DPI)
                        img_bytes = pix.tobytes("jpeg", jpg_quality=_RASTER_QUALITY)
                        new_page = new_doc.new_page(width=page.rect.width, height=page.rect.height)
                        new_page.insert_image(new_page.rect, stream=img_bytes)
                new_doc.save(output_path, garbage=4, deflate=True)
                new_doc.close()
                doc.close()

    compressed_size = output_path.stat().st_size
    return {
        "original_bytes":   original_size,
        "compressed_bytes": compressed_size,
        "saved_percent":    round((1 - compressed_size / max(original_size, 1)) * 100, 2),
        "quality":          quality,
    }


def repair_pdf(input_path: Path, output_path: Path) -> dict:
    """Recover a corrupted PDF — tries pikepdf first, falls back to PyMuPDF."""
    import pikepdf

    original_size = input_path.stat().st_size
    try:
        with pikepdf.open(input_path, suppress_warnings=True) as pdf:
            pdf.save(output_path)
    except Exception:
        doc = fitz.open(input_path)
        doc.save(output_path, garbage=4, deflate=True, clean=True)
        doc.close()

    repaired_size = output_path.stat().st_size
    with fitz.open(output_path) as doc:
        page_count = doc.page_count

    return {
        "original_bytes": original_size,
        "repaired_bytes": repaired_size,
        "pages": page_count,
    }


def compare_pdfs(path1: Path, path2: Path) -> dict:
    """Text-level diff between two PDF documents using difflib."""
    import difflib

    def _pages(p: Path) -> list[str]:
        with fitz.open(p) as doc:
            return [doc[i].get_text() for i in range(doc.page_count)]

    pages1 = _pages(path1)
    pages2 = _pages(path2)

    added: list[dict] = []
    removed: list[dict] = []

    for i in range(max(len(pages1), len(pages2))):
        t1 = pages1[i] if i < len(pages1) else ""
        t2 = pages2[i] if i < len(pages2) else ""
        for line in difflib.unified_diff(t1.splitlines(), t2.splitlines(), lineterm="", n=0):
            if line.startswith("+") and not line.startswith("+++"):
                added.append({"page": i + 1, "text": line[1:].strip()})
            elif line.startswith("-") and not line.startswith("---"):
                removed.append({"page": i + 1, "text": line[1:].strip()})

    changed_pages = sorted(set([x["page"] for x in added + removed]))
    return {
        "pages_doc1": len(pages1),
        "pages_doc2": len(pages2),
        "added_lines": added[:200],
        "removed_lines": removed[:200],
        "changed_pages": changed_pages,
        "identical": len(added) == 0 and len(removed) == 0,
    }


def extract_pdf_content(input_path: Path) -> dict:
    """Extract structured text and tables from a PDF."""
    import pdfplumber

    text_pages: list[dict] = []
    with fitz.open(input_path) as doc:
        for i, page in enumerate(doc):
            text_pages.append({"page": i + 1, "text": page.get_text()})

    table_pages: list[dict] = []
    with pdfplumber.open(input_path) as pdf:
        for i, page in enumerate(pdf.pages):
            tables = page.extract_tables() or []
            if tables:
                table_pages.append({"page": i + 1, "tables": tables})

    return {
        "pages": len(text_pages),
        "text": text_pages,
        "tables": table_pages,
    }
