import os
import tempfile
from contextlib import contextmanager
from pathlib import Path
from typing import List, Optional, Tuple

import pymupdf as fitz
import pikepdf
from pyhanko.pdf_utils.incremental_writer import IncrementalPdfFileWriter
from pyhanko.sign import fields, signers


@contextmanager
def ephemeral_workspace():
    """Privacy-first temporary directory; auto-deleted immediately after processing."""
    with tempfile.TemporaryDirectory(prefix="DoxPDF_") as tmpdir:
        yield Path(tmpdir)


def scrub_pdf_metadata(input_path: Path, output_path: Path) -> Path:
    """Removes DocInfo and XMP metadata completely using pikepdf."""
    with pikepdf.open(input_path) as pdf:
        try:
            pdf.docinfo.clear()
        except Exception:
            pass
        try:
            with pdf.open_metadata() as meta:
                meta.clear()
        except Exception:
            pass
        try:
            pdf.remove_unreferenced_resources()
        except Exception:
            pass
        pdf.save(output_path)
    return output_path


def protect_pdf(
    input_path: Path,
    output_path: Path,
    user_password: str,
    owner_password: Optional[str] = None,
    allow_print: bool = False,
    allow_extract: bool = False,
) -> Path:
    """Applies AES-256 open and permission passwords."""
    perms = pikepdf.Permissions(
        print_lowres=allow_print,
        print_highres=allow_print,
        extract=allow_extract,
        modify_assembly=False,
        modify_annotation=False,
        modify_form=False,
        modify_other=False,
    )
    encryption = pikepdf.Encryption(
        user=user_password,
        owner=owner_password or user_password,
        R=6,  # AES-256
        allow=perms,
    )
    with pikepdf.open(input_path) as pdf:
        pdf.save(output_path, encryption=encryption)
    return output_path


def unlock_pdf(input_path: Path, output_path: Path, password: str) -> Path:
    """Decrypts a password-protected PDF when valid password is supplied."""
    with pikepdf.open(input_path, password=password) as pdf:
        pdf.save(output_path)
    return output_path


def real_redact_pdf(
    input_path: Path,
    output_path: Path,
    rects_by_page: List[Tuple[int, Tuple[float, float, float, float]]],
    scrub_meta: bool = True,
) -> Path:
    """
    Permanently removes underlying text/images inside redaction boxes
    (NOT a superficial black overlay).
    """
    doc = fitz.open(input_path)
    for page_idx, bbox in rects_by_page:
        page = doc[page_idx]
        page.add_redact_annot(fitz.Rect(*bbox), fill=(0, 0, 0))
        page.apply_redactions(images=fitz.PDF_REDACT_IMAGE_REMOVE)

    tmp_out = output_path.parent / (output_path.stem + "_tmp.pdf")
    doc.save(tmp_out, garbage=4, deflate=True)
    doc.close()

    if scrub_meta:
        try:
            scrub_pdf_metadata(tmp_out, output_path)
            tmp_out.unlink(missing_ok=True)
        except Exception:
            os.replace(tmp_out, output_path)
    else:
        os.replace(tmp_out, output_path)
    return output_path


def visual_sign_pdf(
    input_path: Path,
    output_path: Path,
    sig_image_path: Path,
    page_index: int,
    bbox: Tuple[float, float, float, float],
) -> Path:
    """Places a transparent PNG signature image onto a specific page coordinate."""
    doc = fitz.open(input_path)
    page = doc[page_index]
    page.insert_image(fitz.Rect(*bbox), filename=str(sig_image_path), keep_proportion=True)
    doc.save(output_path, garbage=4, deflate=True)
    doc.close()
    return output_path


def text_redact_pdf(
    input_path: Path,
    output_path: Path,
    terms: str,
    scrub_meta: bool = True,
) -> dict:
    """Search for text terms (comma-separated) and permanently redact all occurrences."""
    term_list = [t.strip() for t in terms.split(",") if t.strip()]
    if not term_list:
        raise ValueError("No search terms provided.")
    doc = fitz.open(input_path)
    total_hits = 0
    for page in doc:
        for term in term_list:
            hits = page.search_for(term)
            for rect in hits:
                page.add_redact_annot(rect, fill=(0, 0, 0))
                total_hits += 1
        if total_hits:
            page.apply_redactions(images=fitz.PDF_REDACT_IMAGE_NONE)
    tmp_out = output_path.parent / (output_path.stem + "_tmp.pdf")
    doc.save(tmp_out, garbage=4, deflate=True)
    doc.close()
    if scrub_meta:
        try:
            scrub_pdf_metadata(tmp_out, output_path)
            tmp_out.unlink(missing_ok=True)
        except Exception:
            os.replace(tmp_out, output_path)
    else:
        os.replace(tmp_out, output_path)
    return {"redactions": total_hits, "terms": len(term_list)}


def esign_simple(
    input_path: Path,
    output_path: Path,
    sig_image_path: Path,
    page_index: int = 0,
) -> Path:
    """Places a signature image at the bottom-right of the specified page (auto-sized)."""
    doc = fitz.open(input_path)
    page = doc[page_index]
    pw, ph = page.rect.width, page.rect.height
    sig_w, sig_h = pw * 0.30, ph * 0.08
    bbox = fitz.Rect(pw - sig_w - 36, ph - sig_h - 36, pw - 36, ph - 36)
    page.insert_image(bbox, filename=str(sig_image_path), keep_proportion=True)
    doc.save(output_path, garbage=4, deflate=True)
    doc.close()
    return output_path


def digital_sign_pdf_pkcs12(
    input_path: Path,
    output_path: Path,
    pfx_path: Path,
    pfx_passphrase: bytes,
    field_name: str = "DoxPDF_Signature",
    reason: str = "Document signed via DoxPDF",
) -> Path:
    """Applies a legally verifiable PKCS#12 cryptographic digital signature via pyHanko."""
    signer = signers.SimpleSigner.load_pkcs12(
        pfx_file=str(pfx_path),
        passphrase=pfx_passphrase,
    )
    with open(input_path, "rb") as inf:
        writer = IncrementalPdfFileWriter(inf)
        fields.append_signature_field(
            writer,
            sig_field_spec=fields.SigFieldSpec(sig_field_name=field_name),
        )
        meta = signers.PdfSignatureMetadata(field_name=field_name, reason=reason)
        pdf_signer = signers.PdfSigner(meta, signer=signer)
        with open(output_path, "wb") as outf:
            pdf_signer.sign_pdf(writer, output=outf)
    return output_path