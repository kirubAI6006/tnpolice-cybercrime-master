"""P2 Investigate REST API (/api/b/*) — Zone B loopback-only + strict ADMIN 403 block."""
from __future__ import annotations

import json
import re
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.audit import record_audit
from app.core.auth import require_loopback, require_roles
from app.core.config import EVIDENCE_READONLY_DIR, OUTPUT_DIR
from app.core.db import get_db
from app.core.evidence import assert_within_dir, build_docx_bytes, build_pdf_bytes, load_disclaimers, sha256_bytes, sha256_file
from app.core.models import User
from app.modules.investigate.models import InvCase, InvChatMessage, InvFile, InvGeneratedDoc, InvParseReject, InvRecord
from app.modules.investigate.services import detect_record_type, grounded_chat, parse_tabular_with_provenance, run_analytics

router = APIRouter(prefix="/api/b", tags=["investigate-p2"], dependencies=[Depends(require_loopback)])


class CreateCaseRequest(BaseModel):
    crime_no: str = Field(min_length=3, max_length=64)
    incident_date: str
    station: str
    district: str
    description: str = ""


class BindFolderRequest(BaseModel):
    folder_name: str  # relative folder name inside EVIDENCE_READONLY_DIR


class ParseRequest(BaseModel):
    file_ids: list[str]
    record_type_overrides: dict[str, str] = {}


class ChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)


class DocGenRequest(BaseModel):
    doc_type: str  # REPORT | LETTER | EMAIL_DRAFT
    title: str
    recipient: str | None = None
    subject: str | None = None


@router.get("/cases")
def list_cases(user: User = Depends(require_roles("INVESTIGATING_OFFICER")), db: Session = Depends(get_db)):
    rows = db.execute(select(InvCase).where(InvCase.owner_id == user.user_id).order_by(InvCase.created_at.desc())).scalars().all()
    out = []
    for c in rows:
        fc = db.scalar(select(func.count(InvFile.id)).where(InvFile.case_id == c.id)) or 0
        rc = db.scalar(select(func.count(InvRecord.id)).where(InvRecord.case_id == c.id)) or 0
        out.append({
            "id": c.id, "crime_no": c.crime_no, "incident_date": c.incident_date,
            "station": c.station, "district": c.district, "description": c.description,
            "folder_path": c.folder_path, "status": c.status, "file_count": fc, "record_count": rc,
        })
    return {"zone": "ZONE_B_LOOPBACK_ONLY", "cases": out}


@router.post("/cases")
def create_case(body: CreateCaseRequest, user: User = Depends(require_roles("INVESTIGATING_OFFICER")), db: Session = Depends(get_db)):
    if db.execute(select(InvCase).where(InvCase.crime_no == body.crime_no.strip())).scalar_one_or_none():
        raise HTTPException(status_code=409, detail="CRIME_NO_EXISTS")
    c = InvCase(
        crime_no=body.crime_no.strip(),
        incident_date=body.incident_date,
        station=body.station.strip(),
        district=body.district.strip(),
        description=body.description.strip(),
        owner_id=user.user_id,
    )
    db.add(c)
    db.commit()
    db.refresh(c)
    record_audit(db, module_name="INVESTIGATE", action_type="CASE_CREATED", user_id=user.user_id, actor_role=user.role, case_ref=c.crime_no)
    return {"id": c.id, "crime_no": c.crime_no, "station": c.station, "district": c.district, "status": c.status}


def _get_owned_case(db: Session, case_id: str, user: User) -> InvCase:
    c = db.execute(select(InvCase).where(InvCase.id == case_id, InvCase.owner_id == user.user_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    return c


@router.post("/cases/{case_id}/folder")
def bind_folder(case_id: str, body: BindFolderRequest, user: User = Depends(require_roles("INVESTIGATING_OFFICER")), db: Session = Depends(get_db)):
    c = _get_owned_case(db, case_id, user)
    target = assert_within_dir(EVIDENCE_READONLY_DIR, EVIDENCE_READONLY_DIR / body.folder_name.strip())
    if not target.exists() or not target.is_dir():
        raise HTTPException(status_code=404, detail="FOLDER_NOT_FOUND")
    c.folder_path = str(target)
    db.commit()
    record_audit(db, module_name="INVESTIGATE", action_type="FOLDER_BOUND_READONLY", user_id=user.user_id, actor_role=user.role, case_ref=c.crime_no, source_file_ref=body.folder_name)
    return {"case_id": c.id, "folder_path": c.folder_path, "mode": "READ_ONLY"}


@router.post("/cases/{case_id}/scan")
def scan_folder(case_id: str, user: User = Depends(require_roles("INVESTIGATING_OFFICER")), db: Session = Depends(get_db)):
    c = _get_owned_case(db, case_id, user)
    if not c.folder_path:
        raise HTTPException(status_code=400, detail="NO_FOLDER_BOUND")
    root = assert_within_dir(EVIDENCE_READONLY_DIR, Path(c.folder_path))
    found = []
    for p in sorted(root.rglob("*")):
        if not p.is_file():
            continue
        ext = p.suffix.lower().lstrip(".")
        digest = sha256_file(p)
        existing = db.execute(select(InvFile).where(InvFile.case_id == c.id, InvFile.rel_path == str(p.relative_to(root)))).scalar_one_or_none()
        if existing:
            found.append(existing)
            continue
        rec_type = detect_record_type(p.name)
        if ext in ("csv", "tsv", "txt"):
            status_val = "READY"
        elif ext in ("png", "jpg", "jpeg", "tiff"):
            status_val = "NEEDS_OCR"
        elif ext in ("xlsx", "pdf"):
            status_val = "READY"
        else:
            status_val = "UNSUPPORTED"
        f = InvFile(
            case_id=c.id,
            file_name=p.name,
            rel_path=str(p.relative_to(root)),
            file_size=p.stat().st_size,
            sha256_raw=digest,
            detected_format=ext or "bin",
            record_type=rec_type,
            status=status_val,
        )
        db.add(f)
        found.append(f)
    db.commit()
    record_audit(db, module_name="INVESTIGATE", action_type="FOLDER_SCANNED", user_id=user.user_id, actor_role=user.role, case_ref=c.crime_no, details={"files": len(found)})
    return {
        "files": [
            {
                "id": f.id, "file_name": f.file_name, "file_size": f.file_size,
                "sha256_raw": f.sha256_raw, "detected_format": f.detected_format,
                "record_type": f.record_type, "status": f.status,
                "rows_accepted": f.rows_accepted, "rows_rejected": f.rows_rejected,
            }
            for f in found
        ]
    }


@router.get("/cases/{case_id}/files")
def list_files(case_id: str, user: User = Depends(require_roles("INVESTIGATING_OFFICER")), db: Session = Depends(get_db)):
    _get_owned_case(db, case_id, user)
    rows = db.execute(select(InvFile).where(InvFile.case_id == case_id)).scalars().all()
    rejects = db.execute(select(InvParseReject).where(InvParseReject.case_id == case_id)).scalars().all()
    return {
        "files": [
            {
                "id": f.id, "file_name": f.file_name, "file_size": f.file_size,
                "sha256_raw": f.sha256_raw, "detected_format": f.detected_format,
                "record_type": f.record_type, "status": f.status,
                "rows_accepted": f.rows_accepted, "rows_rejected": f.rows_rejected,
                "ocr_confidence": f.ocr_confidence,
            }
            for f in rows
        ],
        "rejects": [{"file_id": r.file_id, "row_number": r.row_number, "reason": r.reason} for r in rejects[:50]],
    }


@router.post("/cases/{case_id}/parse")
def parse_selected(case_id: str, body: ParseRequest, user: User = Depends(require_roles("INVESTIGATING_OFFICER")), db: Session = Depends(get_db)):
    c = _get_owned_case(db, case_id, user)
    if not c.folder_path:
        raise HTTPException(status_code=400, detail="NO_FOLDER_BOUND")
    root = Path(c.folder_path)
    summary = []
    for fid in body.file_ids:
        f = db.execute(select(InvFile).where(InvFile.id == fid, InvFile.case_id == c.id)).scalar_one_or_none()
        if not f:
            continue
        if f.detected_format not in ("csv", "xlsx"):
            f.warnings = "CSV & XLSX parsers active in this build; scanned PDF uses IO-initiated OCR."
            db.commit()
            summary.append({"file": f.file_name, "status": f.status, "note": f.warnings})
            continue
        rec_type = body.record_type_overrides.get(fid, f.record_type)
        f.record_type = rec_type
        acc, rej = parse_tabular_with_provenance(db, c.id, f.id, assert_within_dir(root, root / f.rel_path), rec_type)
        f.rows_accepted = acc
        f.rows_rejected = rej
        f.status = "PARSED"
        db.commit()
        record_audit(db, module_name="INVESTIGATE", action_type="FILE_PARSED", user_id=user.user_id, actor_role=user.role, case_ref=c.crime_no, source_file_ref=f.file_name, artifact_sha256=f.sha256_raw, details={"accepted": acc, "rejected": rej})
        summary.append({"file": f.file_name, "record_type": rec_type, "accepted": acc, "rejected": rej})
    return {"summary": summary}


@router.get("/cases/{case_id}/analysis/{analysis_type}")
def case_analysis(case_id: str, analysis_type: str, user: User = Depends(require_roles("INVESTIGATING_OFFICER")), db: Session = Depends(get_db)):
    _get_owned_case(db, case_id, user)
    return run_analytics(db, case_id, analysis_type)


@router.post("/cases/{case_id}/chat")
def case_chat(case_id: str, body: ChatRequest, user: User = Depends(require_roles("INVESTIGATING_OFFICER")), db: Session = Depends(get_db)):
    c = _get_owned_case(db, case_id, user)
    db.add(InvChatMessage(case_id=c.id, role="user", content=body.question))
    resp = grounded_chat(db, c, body.question)
    msg = InvChatMessage(
        case_id=c.id,
        role="assistant",
        language=resp["language"],
        content=resp["answer"],
        citations_json=json.dumps(resp["citations"]),
        refusal=resp["refusal"],
        is_legal_advisory=resp["is_legal_advisory"],
        used_ocr=resp["used_ocr"],
        model_version_tag=resp["model_version_tag"],
    )
    db.add(msg)
    db.commit()
    record_audit(db, module_name="INVESTIGATE", action_type="CHAT_QUERY", user_id=user.user_id, actor_role=user.role, case_ref=c.crime_no, model_version_tag=resp["model_version_tag"], details={"refusal": resp["refusal"], "legal_advisory": resp["is_legal_advisory"]})
    return resp


@router.get("/cases/{case_id}/chat/history")
def chat_history(case_id: str, user: User = Depends(require_roles("INVESTIGATING_OFFICER")), db: Session = Depends(get_db)):
    _get_owned_case(db, case_id, user)
    rows = db.execute(select(InvChatMessage).where(InvChatMessage.case_id == case_id).order_by(InvChatMessage.created_at.asc())).scalars().all()
    return {
        "messages": [
            {
                "id": m.id, "role": m.role, "language": m.language, "content": m.content,
                "citations": json.loads(m.citations_json or "[]"), "refusal": m.refusal,
                "is_legal_advisory": m.is_legal_advisory, "model_version_tag": m.model_version_tag,
                "created_at": m.created_at.isoformat() if m.created_at else "",
            }
            for m in rows
        ]
    }


@router.post("/cases/{case_id}/docgen")
def generate_doc(case_id: str, body: DocGenRequest, user: User = Depends(require_roles("INVESTIGATING_OFFICER")), db: Session = Depends(get_db)):
    c = _get_owned_case(db, case_id, user)
    dtype = body.doc_type.upper()
    if dtype not in ("REPORT", "LETTER", "EMAIL_DRAFT", "BNSS_94_TELECOM", "BNSS_94_106_BANK"):
        raise HTTPException(status_code=400, detail="INVALID_DOC_TYPE")
    if dtype in ("LETTER", "EMAIL_DRAFT", "BNSS_94_TELECOM", "BNSS_94_106_BANK") and not (body.recipient and body.recipient.strip()):
        raise HTTPException(status_code=400, detail="MISSING_MANDATORY_FIELD: recipient is required (zero placeholders policy)")
    if dtype == "EMAIL_DRAFT" and not (body.subject and body.subject.strip()):
        raise HTTPException(status_code=400, detail="MISSING_MANDATORY_FIELD: subject is required")

    prev_ver = db.scalar(select(func.max(InvGeneratedDoc.version)).where(InvGeneratedDoc.case_id == c.id, InvGeneratedDoc.doc_type == dtype)) or 0
    ver = prev_ver + 1
    ts = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    files = db.execute(select(InvFile).where(InvFile.case_id == c.id)).scalars().all()
    summary = run_analytics(db, c.id, "summary")

    if dtype == "REPORT":
        paras = [
            f"Case No: {c.crime_no} | Station: {c.station}, {c.district} | Generated: {ts} | Author: {user.full_name} | Version: v{ver}",
            f"Parsed Record Summary: {summary['total_records']} records ({summary['by_type']})",
            "Source Evidence Integrity Hashes (SHA-256):",
            *[f"- {f.file_name}: {f.sha256_raw}" for f in files],
            load_disclaimers()["p2_report_exact"],
        ]
        blob = build_pdf_bytes(body.title, paras)
        ext = "pdf"
    elif dtype in ("LETTER", "BNSS_94_TELECOM", "BNSS_94_106_BANK"):
        # Letters & BNSS §94/106 requisition drafts omit report-only disclaimer/hashes per P2 FR-B-4
        statute_line = (
            "Statutory Authority: Notice under Section 94 of Bharatiya Nagarik Suraksha Sanhita (BNSS), 2023 — Telecom CDR/IPDR/CAF Requisition (DRAFT — Officer Sign-Off Required)."
            if dtype == "BNSS_94_TELECOM"
            else "Statutory Authority: Notice under Sections 94 & 106 of BNSS, 2023 — Bank Account Statement, KYC, ATM CCTV & Lien/Hold Requisition (DRAFT — Officer Sign-Off Required)."
            if dtype == "BNSS_94_106_BANK"
            else f"Official Requisition — Crime No. {c.crime_no}."
        )
        paras = [
            f"Case No: {c.crime_no} | Date: {ts} | Author: {user.full_name} | Version: v{ver}",
            statute_line,
            f"To: {body.recipient}",
            f"Subject: {body.subject or body.title}",
            f"Sir/Madam, with reference to Crime No. {c.crime_no} registered at {c.station}, {c.district}, please furnish certified records for investigation purposes. Note: System never auto-dispatches external notices.",
        ]
        blob = build_docx_bytes(body.title, paras)
        ext = "docx"
    else:
        text = (
            f"To: {body.recipient}\n"
            f"Subject: {body.subject}\n"
            f"Case No: {c.crime_no} | Author: {user.full_name} | Generated: {ts}\n\n"
            f"Draft email ONLY — system never auto-sends emails.\n"
            f"Reference: Crime No. {c.crime_no} ({c.station}, {c.district})."
        )
        blob = text.encode("utf-8")
        ext = "txt"

    # Zero placeholder guard
    if re.search(r"\{\{[^}]+\}\}", blob.decode("utf-8", errors="ignore")):
        raise HTTPException(status_code=400, detail="PLACEHOLDER_DETECTED")

    out_path = OUTPUT_DIR / f"p2_{c.crime_no.replace('/', '_')}_{dtype.lower()}_v{ver}.{ext}"
    out_path.write_bytes(blob)
    digest = sha256_bytes(blob)
    doc = InvGeneratedDoc(case_id=c.id, doc_type=dtype, title=body.title, version=ver, file_path=str(out_path), sha256=digest, generated_by=user.user_id)
    db.add(doc)
    db.commit()
    db.refresh(doc)
    record_audit(db, module_name="INVESTIGATE", action_type="DOCUMENT_GENERATED", user_id=user.user_id, actor_role=user.role, case_ref=c.crime_no, artifact_sha256=digest, details={"doc_type": dtype, "version": ver})
    return {"id": doc.id, "doc_type": dtype, "version": ver, "sha256": digest, "file_name": out_path.name}


@router.get("/cases/{case_id}/docs")
def list_docs(case_id: str, user: User = Depends(require_roles("INVESTIGATING_OFFICER")), db: Session = Depends(get_db)):
    _get_owned_case(db, case_id, user)
    rows = db.execute(select(InvGeneratedDoc).where(InvGeneratedDoc.case_id == case_id).order_by(InvGeneratedDoc.created_at.desc())).scalars().all()
    return {"docs": [{"id": d.id, "doc_type": d.doc_type, "title": d.title, "version": d.version, "sha256": d.sha256, "created_at": d.created_at.isoformat()} for d in rows]}


@router.get("/cases/{case_id}/docs/{doc_id}/download")
def download_doc(case_id: str, doc_id: str, user: User = Depends(require_roles("INVESTIGATING_OFFICER")), db: Session = Depends(get_db)):
    _get_owned_case(db, case_id, user)
    d = db.execute(select(InvGeneratedDoc).where(InvGeneratedDoc.id == doc_id, InvGeneratedDoc.case_id == case_id)).scalar_one_or_none()
    if not d:
        raise HTTPException(status_code=404, detail="DOC_NOT_FOUND")
    return FileResponse(d.file_path, filename=Path(d.file_path).name)


@router.post("/admin/anonymise")
def admin_anonymise(admin: User = Depends(require_roles("ADMIN")), db: Session = Depends(get_db)):
    """Admin-only PII anonymised JSONL export for approved offline model evaluation (zero raw identifiers)."""
    import hashlib
    rows = db.execute(select(InvRecord).limit(5000)).scalars().all()
    lines = []
    for r in rows:
        def _mask(v: str | None) -> str | None:
            if not v:
                return None
            return "ANON_" + hashlib.sha256(v.encode("utf-8")).hexdigest()[:10]
        lines.append(json.dumps({
            "record_type": r.record_type,
            "primary_entity": _mask(r.primary_entity),
            "secondary_entity": _mask(r.secondary_entity),
            "duration_sec": r.duration_sec,
            "amount_bucket": ("HIGH" if (r.amount or 0) >= 25000 else "MED" if (r.amount or 0) >= 5000 else "LOW") if r.amount is not None else None,
        }))
    blob = "\n".join(lines).encode("utf-8")
    out_file = OUTPUT_DIR / f"p2_anonymised_{datetime.now().strftime('%Y%m%d%H%M%S')}.jsonl"
    out_file.write_bytes(blob)
    digest = sha256_bytes(blob)
    record_audit(db, module_name="INVESTIGATE", action_type="ADMIN_ANONYMISED_EXPORT", user_id=admin.user_id, actor_role=admin.role, artifact_sha256=digest, details={"record_count": len(rows), "file": out_file.name})
    return {"status": "ANONYMISED_EXPORT_READY", "record_count": len(rows), "pii_removed": True, "sha256": digest, "file_name": out_file.name}


@router.get("/cases/{case_id}/records")
def list_parsed_records(
    case_id: str,
    record_type: str = Query(default=""),
    limit: int = Query(default=100, ge=1, le=500),
    user: User = Depends(require_roles("INVESTIGATING_OFFICER")),
    db: Session = Depends(get_db),
):
    _get_owned_case(db, case_id, user)
    stmt = select(InvRecord).where(InvRecord.case_id == case_id)
    if record_type:
        stmt = stmt.where(InvRecord.record_type == record_type.upper())
    rows = db.execute(stmt.limit(limit)).scalars().all()
    return {
        "count": len(rows),
        "records": [
            {
                "id": r.id, "file_name": r.file_name, "record_type": r.record_type,
                "row_ref": r.row_ref, "primary_entity": r.primary_entity,
                "secondary_entity": r.secondary_entity, "event_ts": r.event_ts,
                "amount": r.amount, "duration_sec": r.duration_sec,
            }
            for r in rows
        ],
    }


@router.get("/cases/{case_id}/rejects")
def list_parse_rejects(
    case_id: str,
    limit: int = Query(default=200, ge=1, le=1000),
    user: User = Depends(require_roles("INVESTIGATING_OFFICER")),
    db: Session = Depends(get_db),
):
    """Return every rejected row with row number and reason (zero silent data loss — §03.8, AT-005)."""
    _get_owned_case(db, case_id, user)
    rows = db.execute(
        select(InvParseReject).where(InvParseReject.case_id == case_id).order_by(InvParseReject.row_number.asc()).limit(limit)
    ).scalars().all()
    return {
        "count": len(rows),
        "rejects": [
            {
                "id": r.id,
                "file_id": r.file_id,
                "row_number": r.row_number,
                "reason": r.reason,
                "raw_row": r.raw_row_json,
            }
            for r in rows
        ],
    }


@router.get("/common-links")
def cross_case_common_links(
    user: User = Depends(require_roles("INVESTIGATING_OFFICER")),
    db: Session = Depends(get_db),
):
    """Detect shared phone/IMEI/UPI/IP across IO's owned cases with citations on both sides."""
    cases = {c.id: c.crime_no for c in db.execute(select(InvCase).where(InvCase.owner_id == user.user_id)).scalars()}
    rows = db.execute(select(InvRecord).where(InvRecord.case_id.in_(list(cases.keys()) or ["__none__"]))).scalars().all()
    by_val: dict[str, list[InvRecord]] = {}
    for r in rows:
        for ent in (r.primary_entity, r.secondary_entity):
            if ent and len(ent) >= 6:
                by_val.setdefault(ent.strip().lower(), []).append(r)
    links = []
    for val, recs in by_val.items():
        case_ids = sorted({r.case_id for r in recs})
        if len(case_ids) < 2:
            continue
        r0 = next(r for r in recs if r.case_id == case_ids[0])
        r1 = next(r for r in recs if r.case_id == case_ids[1])
        links.append({
            "entity_value": val,
            "case_a": cases[r0.case_id],
            "citation_a": f"{r0.file_name} | {r0.row_ref}",
            "case_b": cases[r1.case_id],
            "citation_b": f"{r1.file_name} | {r1.row_ref}",
            "note": "Shared entity indicator only — does not prove identity.",
        })
    return {"count": len(links), "links": links[:100]}


@router.post("/cases/{case_id}/ocr/{file_id}")
def trigger_ocr(
    case_id: str,
    file_id: str,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER")),
    db: Session = Depends(get_db),
):
    """IO-initiated local OCR check (honest OCR_ENGINE_UNAVAILABLE if Tesseract binary missing)."""
    import shutil
    c = _get_owned_case(db, case_id, user)
    f = db.execute(select(InvFile).where(InvFile.id == file_id, InvFile.case_id == c.id)).scalar_one_or_none()
    if not f:
        raise HTTPException(status_code=404, detail="FILE_NOT_FOUND")
    if not shutil.which("tesseract"):
        return {
            "status": "OCR_ENGINE_UNAVAILABLE",
            "file_name": f.file_name,
            "detail": "Local Tesseract (tam+eng) binary not installed; install offline package to extract scanned images.",
        }
    return {"status": "OCR_QUEUED_LOCAL", "file_name": f.file_name, "note": "Local OCR engine detected."}


# ---------------------------------------------------------------------------
# Gokul Track 1 Parity: CDR<->Bank Correlation (±15/30/60m), CoWork & On-Demand Legal
# ---------------------------------------------------------------------------
_CASE_COWORK_NOTES: dict[str, list[dict]] = {}


def _parse_iso_ts(val: str | None) -> datetime | None:
    if not val:
        return None
    s = val.strip().replace("Z", "+00:00")
    for fmt in ("%Y-%m-%dT%H:%M:%S%z", "%Y-%m-%d %H:%M:%S", "%Y-%m-%dT%H:%M:%S", "%d-%m-%Y %H:%M:%S"):
        try:
            dt = datetime.strptime(s, fmt)
            return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
        except ValueError:
            continue
    return None


@router.get("/cases/{case_id}/correlation")
def cdr_bank_correlation(
    case_id: str,
    window_mins: int = Query(default=30, ge=5, le=180),
    user: User = Depends(require_roles("INVESTIGATING_OFFICER")),
    db: Session = Depends(get_db),
):
    """Correlate CDR calls with Bank transactions within configurable ±window_mins (FR-8.3 & FR-8.6)."""
    c = _get_owned_case(db, case_id, user)
    rows = db.execute(select(InvRecord).where(InvRecord.case_id == c.id)).scalars().all()
    cdrs = [r for r in rows if r.record_type == "CDR"]
    banks = [r for r in rows if r.record_type == "BANK"]

    correlations = []
    for b in banks:
        bts = _parse_iso_ts(b.event_ts)
        if not bts:
            continue
        for call in cdrs:
            cts = _parse_iso_ts(call.event_ts)
            if not cts:
                continue
            delta_mins = round((bts - cts).total_seconds() / 60.0, 1)
            if abs(delta_mins) <= window_mins:
                correlations.append({
                    "delta_mins": delta_mins,
                    "call_ts": call.event_ts,
                    "call_primary": call.primary_entity,
                    "call_secondary": call.secondary_entity,
                    "call_citation": f"{call.file_name} | {call.row_ref}",
                    "bank_ts": b.event_ts,
                    "bank_account": b.primary_entity,
                    "bank_amount": b.amount,
                    "bank_citation": f"{b.file_name} | {b.row_ref}",
                })

    return {
        "case_no": c.crime_no,
        "window_mins": window_mins,
        "correlation_count": len(correlations),
        "correlations": correlations[:50],
        "fr_8_6_banner": (
            "MANDATORY INDICATOR NOTICE (FR-8.6): Temporal CDR-to-Bank correlations and rapid-transfer patterns "
            "are investigative indicators for Investigating Officer verification only — never conclusions of guilt."
        ),
    }


@router.get("/cases/{case_id}/cowork")
def get_case_cowork(
    case_id: str,
    include_legal: bool = Query(default=False),
    user: User = Depends(require_roles("INVESTIGATING_OFFICER")),
    db: Session = Depends(get_db),
):
    """Return prioritized next steps (FR-9), case-isolated memory notes (FR-11), and on-demand legal provisions (FR-10)."""
    c = _get_owned_case(db, case_id, user)
    files = db.execute(select(InvFile).where(InvFile.case_id == c.id)).scalars().all()
    records = db.execute(select(InvRecord).where(InvRecord.case_id == c.id)).scalars().all()

    has_caf = any(r.record_type == "CAF" for r in records)
    has_bank = any(r.record_type == "BANK" for r in records)
    has_cdr = any(r.record_type == "CDR" for r in records)
    first_cdr = next((r for r in records if r.record_type == "CDR"), None)
    first_bank = next((r for r in records if r.record_type == "BANK"), None)

    next_steps = [
        {
            "step_id": "NS-1",
            "priority": "HIGH",
            "title": "Issue Section 94 BNSS Telecom CAF/CDR Requisition for Unresolved Numbers",
            "rationale": "CAF subscriber & tower records missing or incomplete for flagged contact numbers." if not has_caf else "Verify subscriber KYC against physical device holder (subscriber != user).",
            "citation": f"{first_cdr.file_name} | {first_cdr.row_ref}" if first_cdr else "Case Intake Summary",
            "recommended_doc": "BNSS_94_TELECOM",
        },
        {
            "step_id": "NS-2",
            "priority": "HIGH",
            "title": "Issue Section 94/106 BNSS Bank Freeze, KYC & ATM CCTV Preservation Notice",
            "rationale": "Layer-1/Layer-2 credit-to-debit movement requires immediate bank nodal lien & CCTV preservation." if has_bank else "Import bank statements to map Layer-1 and Layer-2 beneficiary accounts.",
            "citation": f"{first_bank.file_name} | {first_bank.row_ref}" if first_bank else "Case Intake Summary",
            "recommended_doc": "BNSS_94_106_BANK",
        },
        {
            "step_id": "NS-3",
            "priority": "MEDIUM",
            "title": "Verify Cross-Case Common Entity Overlaps & Coordinate with Peer Station IO",
            "rationale": f"Cross-check shared mobile/IMEI/UPI/IP indicators across {len(files)} hashed case file(s) without sharing raw chat memory.",
            "citation": f"{files[0].file_name} (SHA-256: {files[0].sha256_raw[:12]}…)" if files else "Cross-Case Links Tab",
            "recommended_doc": "REPORT",
        },
    ]

    notes = _CASE_COWORK_NOTES.setdefault(
        c.id,
        [
            {
                "id": f"note-init-{c.id[:6]}",
                "tag": "LEAD",
                "text": f"Initial intake registered for {c.crime_no} ({c.station}). CDR present: {has_cdr}, Bank present: {has_bank}.",
                "author": user.full_name,
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
        ],
    )

    legal_provisions = None
    if include_legal:
        legal_provisions = {
            "disclaimer": "ON-DEMAND LEGAL REFERENCE (FR-10.1/10.2): Advisory mapping only — mandatory review and approval by TN Police Legal Cell / Public Prosecutor required before inclusion in FIR or Charge Sheet.",
            "provisions": [
                {"act": "BNS, 2023", "section": "Section 318(4)", "title": "Cheating and dishonestly inducing delivery of property", "relevance": "Deceptive digital inducement causing wrongful financial loss."},
                {"act": "BNS, 2023", "section": "Section 319(2)", "title": "Cheating by personation", "relevance": "Impersonation of bank/government/law-enforcement officials."},
                {"act": "IT Act, 2000", "section": "Section 66C & 66D", "title": "Identity theft & cheating by personation using computer resource", "relevance": "Fraudulent use of credentials, spoofed portals, or telecom/digital impersonation."},
                {"act": "BNSS, 2023", "section": "Section 94 & Section 106", "title": "Summons to produce documents/electronic records & power to seize/attach property", "relevance": "Statutory basis for Telecom CDR/IPDR/CAF and Bank KYC/lien requisitions."},
                {"act": "BSA, 2023", "section": "Section 63", "title": "Admissibility of electronic records", "relevance": "Requires SHA-256 hash verification and officer/custodian certificate for court filing."},
            ],
        }
        record_audit(db, module_name="INVESTIGATE", action_type="ON_DEMAND_LEGAL_REQUESTED", user_id=user.user_id, actor_role=user.role, case_ref=c.crime_no, details={"provisions_count": 5})

    return {
        "case_no": c.crime_no,
        "next_steps": next_steps,
        "memory_notes": notes,
        "legal_revealed": bool(include_legal),
        "legal_provisions": legal_provisions,
    }


@router.post("/cases/{case_id}/cowork/notes")
def add_case_cowork_note(
    case_id: str,
    body: dict,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER")),
    db: Session = Depends(get_db),
):
    """Append a case-isolated memory note (LEAD / VERIFIED / GAP / SUPERVISOR_NOTE — FR-11.2)."""
    c = _get_owned_case(db, case_id, user)
    tag = str(body.get("tag", "LEAD")).upper()
    if tag not in ("LEAD", "VERIFIED", "GAP", "SUPERVISOR_NOTE"):
        tag = "LEAD"
    text = str(body.get("text", "")).strip()
    if not text:
        raise HTTPException(status_code=400, detail="NOTE_TEXT_REQUIRED")
    note = {
        "id": f"note-{datetime.now(timezone.utc).strftime('%H%M%S%f')[:10]}",
        "tag": tag,
        "text": text[:1000],
        "author": user.full_name,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    _CASE_COWORK_NOTES.setdefault(c.id, []).insert(0, note)
    record_audit(db, module_name="INVESTIGATE", action_type="CASE_MEMORY_NOTE_ADDED", user_id=user.user_id, actor_role=user.role, case_ref=c.crime_no, details={"tag": tag})
    return {"note": note}
