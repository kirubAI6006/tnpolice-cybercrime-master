"""Evidence hashing, safe paths, and zero-dependency DOCX / PDF document builders."""
from __future__ import annotations

import hashlib
import io
import json
import zipfile
from pathlib import Path
from xml.sax.saxutils import escape as xml_escape

from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

from app.core.config import CONTRACTS_DIR


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def load_disclaimers() -> dict[str, str]:
    p = CONTRACTS_DIR / "disclaimers.json"
    if p.exists():
        return json.loads(p.read_text(encoding="utf-8"))
    return {
        "global_en": "Investigative intelligence and decision support only.",
        "p2_report_exact": "This document is a processed extract. Original files are preserved unaltered.",
        "p2_legal_advisory_en": "Advisory only — Legal Cell verification required.",
        "p2_refusal_en": "The stored records do not contain this information.",
    }


def assert_within_dir(base: Path, target: Path) -> Path:
    base_r = base.resolve()
    target_r = target.resolve()
    try:
        target_r.relative_to(base_r)
    except ValueError as exc:
        raise PermissionError("PATH_TRAVERSAL_BLOCKED") from exc
    return target_r


def build_docx_bytes(title: str, paragraphs: list[str]) -> bytes:
    """Build valid minimal OOXML .docx using stdlib zipfile (no external runtime dep)."""
    body_parts = [
        f'<w:p><w:r><w:rPr><w:b/><w:sz w:val="32"/></w:rPr>'
        f'<w:t xml:space="preserve">{xml_escape(title)}</w:t></w:r></w:p>'
    ]
    for p in paragraphs:
        body_parts.append(
            f'<w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr>'
            f'<w:t xml:space="preserve">{xml_escape(p)}</w:t></w:r></w:p>'
        )
    document_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
        f'<w:body>{"".join(body_parts)}<w:sectPr/></w:body></w:document>'
    )
    content_types = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        '<Default Extension="xml" ContentType="application/xml"/>'
        '<Override PartName="/word/document.xml" '
        'ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
        '</Types>'
    )
    rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" '
        'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" '
        'Target="word/document.xml"/></Relationships>'
    )
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("[Content_Types].xml", content_types)
        zf.writestr("_rels/.rels", rels)
        zf.writestr("word/document.xml", document_xml)
    return buf.getvalue()


def build_pdf_bytes(title: str, paragraphs: list[str]) -> bytes:
    """Build clean A4 PDF report using ReportLab (Tamil Nadu Police Navy header)."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=18 * mm, bottomMargin=18 * mm
    )
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "TNPTitle", parent=styles["Heading1"], textColor="#0B1F3A", fontSize=15, spaceAfter=8
    )
    body_style = ParagraphStyle("TNPBody", parent=styles["Normal"], fontSize=10, leading=14, spaceAfter=6)
    story = [Paragraph(xml_escape(title), title_style), Spacer(1, 4 * mm)]
    for p in paragraphs:
        story.append(Paragraph(xml_escape(p).replace("\n", "<br/>"), body_style))
    doc.build(story)
    return buf.getvalue()
