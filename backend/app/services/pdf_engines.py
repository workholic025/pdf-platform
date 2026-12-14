from pathlib import Path
import pymupdf as fitz


def compress_pdf_file(input_path: Path, output_path: Path, target_kb: int | None = None) -> dict:
    doc = fitz.open(input_path)
    original_size = input_path.stat().st_size
    doc.save(output_path, garbage=4, deflate=True, clean=True)
    doc.close()
    compressed_size = output_path.stat().st_size

    if target_kb and (compressed_size / 1024) > target_kb:
        doc = fitz.open(input_path)
        new_doc = fitz.open()
        for page in doc:
            pix = page.get_pixmap(dpi=110)
            img_bytes = pix.tobytes("jpeg", jpg_quality=65)
            new_page = new_doc.new_page(width=page.rect.width, height=page.rect.height)
            new_page.insert_image(new_page.rect, stream=img_bytes)
        new_doc.save(output_path, garbage=4, deflate=True)
        new_doc.close()
        doc.close()
        compressed_size = output_path.stat().st_size

    return {
        "original_bytes": original_size,
        "compressed_bytes": compressed_size,
        "saved_percent": round((1 - compressed_size / max(original_size, 1)) * 100, 2),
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
