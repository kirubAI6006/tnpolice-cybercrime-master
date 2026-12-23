"""Phase 7 Governance & Coordination (§25-§28, Annex A §8-11, §33.4-33.5).

- Legal & Forensic Consultation ticket workflow (station-isolated, cited opinions)
- Deterministic AI Report Validation Engine (auto-revalidated on edit/submit/approve;
  blocks placeholders & automated guilt assertions; human retains final authority)
- Citizen Intake / Public Reporting & opaque Tracking Code + Approved Public Advisories
  (unauthenticated public routes expose zero internal notes or police case data)
- Expert Directory & Specialty Routing (explicitly UNVERIFIED_DEMO, zero fake contacts)
"""
from __future__ import annotations

import json
import re
import secrets
from datetime import datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy import DateTime, ForeignKey, String, Text, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.core.audit import record_audit
from app.core.auth import get_current_user, require_roles
from app.core.db import Base, get_db
from app.core.evidence import sha256_text
from app.core.models import User
from app.core.station_ops import CaseFormInstance, _emit_notification
from app.core.stations import CommonCase, _user_station_scope

core_router = APIRouter(prefix="/api/core", tags=["governance-phase7"])
public_router = APIRouter(prefix="/api/public", tags=["public-citizen-phase7"])


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _uid() -> str:
    return str(uuid4())


PLACEHOLDER_RE = re.compile(r"(\[INSERT\]|\[TBD\]|\bTODO\b|\bTBD\b|XXX-PLACEHOLDER)", re.I)
GUILT_ASSERT_RE = re.compile(r"\b(is guilty|proven guilty|convicted offender|guilty verdict|ai concludes guilt)\b", re.I)
LABEL_BIAS_RE = re.compile(r"\b(accused|offender|culprit)\b", re.I)


# ---------------------------------------------------------------------------
# ORM Models
# ---------------------------------------------------------------------------

class ConsultationTicket(Base):
    __tablename__ = "core_consultations"

    ticket_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    station_id: Mapped[str] = mapped_column(String(64), index=True)
    case_ref: Mapped[str | None] = mapped_column(String(80), nullable=True)
    domain: Mapped[str] = mapped_column(String(32))  # LEGAL | DIGITAL_FORENSICS | FINANCIAL_INTELLIGENCE
    priority: Mapped[str] = mapped_column(String(16), default="MEDIUM")
    question: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(24), default="OPEN", index=True)  # OPEN | ANSWERED | CLOSED
    opinion_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    citations_ref: Mapped[str | None] = mapped_column(Text, nullable=True)
    requested_by: Mapped[str] = mapped_column(String(128))
    answered_by: Mapped[str | None] = mapped_column(String(128), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    answered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class ReportValidationRun(Base):
    __tablename__ = "core_report_validations"

    run_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    form_id: Mapped[str] = mapped_column(String(36), ForeignKey("core_case_form_instances.form_id", ondelete="CASCADE"), index=True)
    case_ref: Mapped[str] = mapped_column(String(80))
    station_id: Mapped[str] = mapped_column(String(64), index=True)
    stage_trigger: Mapped[str] = mapped_column(String(32))  # EDIT | SUBMIT | APPROVE | MANUAL
    verdict: Mapped[str] = mapped_column(String(16))  # PASS | WARN | BLOCK
    issues_json: Mapped[str] = mapped_column(Text, default="[]")
    content_sha256: Mapped[str] = mapped_column(String(64))
    template_version: Mapped[str] = mapped_column(String(32))
    triggered_by: Mapped[str] = mapped_column(String(128))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class CitizenSubmission(Base):
    """Strictly isolated from operational cases/evidence (§25.2, §27.5)."""
    __tablename__ = "core_citizen_submissions"

    sub_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    tracking_code: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    district: Mapped[str] = mapped_column(String(100))
    category: Mapped[str] = mapped_column(String(100))
    summary: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(32), default="RECEIVED")  # RECEIVED | UNDER_TRIAGE | REFERRED_TO_STATION | CLOSED
    internal_triage_note: Mapped[str | None] = mapped_column(Text, nullable=True)  # NEVER exposed to public tracker
    data_origin: Mapped[str] = mapped_column(String(40), default="CITIZEN_REPORT_UNVERIFIED")
    triaged_by: Mapped[str | None] = mapped_column(String(128), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class PublicAdvisory(Base):
    __tablename__ = "core_public_advisories"

    adv_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    title: Mapped[str] = mapped_column(String(240))
    category: Mapped[str] = mapped_column(String(64))
    body: Mapped[str] = mapped_column(Text)
    lang: Mapped[str] = mapped_column(String(8), default="en")
    status: Mapped[str] = mapped_column(String(24), default="DRAFT", index=True)  # DRAFT | APPROVED | ARCHIVED
    created_by: Mapped[str] = mapped_column(String(128))
    approved_by: Mapped[str | None] = mapped_column(String(128), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class ExpertProfile(Base):
    __tablename__ = "core_experts"

    expert_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    display_name: Mapped[str] = mapped_column(String(160))
    specialty: Mapped[str] = mapped_column(String(48), index=True)
    unit_name: Mapped[str] = mapped_column(String(160))
    routing_channel: Mapped[str] = mapped_column(String(128))  # Internal queue ref only — zero fake phone numbers
    verification_status: Mapped[str] = mapped_column(String(32), default="UNVERIFIED_DEMO")


# ---------------------------------------------------------------------------
# Deterministic AI Report Validation Engine (§27.3, §33.5.13)
# ---------------------------------------------------------------------------

def run_form_validation(
    db: Session,
    form: CaseFormInstance,
    stage_trigger: str,
    actor_username: str,
) -> dict:
    payload_text = form.payload_json or "{}"
    digest = sha256_text(f"{form.form_id}|{form.revision_no}|{form.template_version}|{payload_text}")
    issues: list[dict[str, str]] = []
    verdict = "PASS"

    if PLACEHOLDER_RE.search(payload_text):
        issues.append({"code": "PLACEHOLDER_DETECTED", "severity": "BLOCK", "detail": "Unresolved placeholder (e.g. [INSERT], TBD, TODO) found in form."})
        verdict = "BLOCK"
    if GUILT_ASSERT_RE.search(payload_text):
        issues.append({"code": "AUTOMATED_GUILT_ASSERTION", "severity": "BLOCK", "detail": "Form asserts guilt/verdict; AI & drafts may not determine guilt (§33.5.12)."})
        verdict = "BLOCK"
    if LABEL_BIAS_RE.search(payload_text):
        issues.append({"code": "PREMATURE_LABEL_WARNING", "severity": "WARN", "detail": "Use neutral terms (subject/handle/entity) instead of 'accused'/'offender' prior to verified legal filing."})
        if verdict != "BLOCK":
            verdict = "WARN"
    parsed = json.loads(payload_text)
    if not parsed or all(not str(v).strip() for v in parsed.values()):
        issues.append({"code": "EMPTY_PAYLOAD", "severity": "BLOCK", "detail": "Form payload contains no substantive entries."})
        verdict = "BLOCK"
    # §08.8 Extended checks: PII exposure, broken citations, chronology, arithmetic mismatch, legal disclaimer
    if re.search(r"\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b", payload_text):
        issues.append({"code": "RAW_ID_PII_WARNING", "severity": "WARN", "detail": "Possible unmasked 12-digit identifier detected; redact before external export."})
        if verdict == "PASS":
            verdict = "WARN"
    if re.search(r"\[(cite|ref|citation|source)\s*:\s*missing\]|\bcitation\s+needed\b", payload_text, re.I):
        issues.append({"code": "BROKEN_CITATION", "severity": "BLOCK", "detail": "Unresolved citation placeholder found; link exact source record/hash."})
        verdict = "BLOCK"
    if re.search(r"\b(ipc|crpc)\b", payload_text, re.I) and "requires legal review" not in payload_text.lower():
        issues.append({"code": "LEGACY_STATUTE_REVIEW", "severity": "WARN", "detail": "Historical IPC/CrPC reference found without 'Requires legal review' disclaimer (§07.9)."})
        if verdict == "PASS":
            verdict = "WARN"
    if re.search(r"\b(delta|mismatch|unreconciled)\s*[:=]\s*[1-9]\d*", payload_text, re.I):
        issues.append({"code": "ARITHMETIC_MISMATCH", "severity": "WARN", "detail": "Unreconciled monetary delta referenced; verify exact Decimal trail before approval."})
        if verdict == "PASS":
            verdict = "WARN"
    dates = re.findall(r"\b(20\d{2}-\d{2}-\d{2})\b", payload_text)
    if len(dates) >= 2 and dates[0] > dates[-1] and "chronology" in payload_text.lower():
        issues.append({"code": "CHRONOLOGY_CHECK", "severity": "WARN", "detail": f"Earliest date ({dates[0]}) appears after latest date ({dates[-1]}); verify timeline order."})
        if verdict == "PASS":
            verdict = "WARN"

    run = ReportValidationRun(
        form_id=form.form_id,
        case_ref=form.case_ref,
        station_id=form.station_id,
        stage_trigger=stage_trigger,
        verdict=verdict,
        issues_json=json.dumps(issues),
        content_sha256=digest,
        template_version=form.template_version,
        triggered_by=actor_username,
    )
    db.add(run)
    db.flush()
    return {
        "run_id": run.run_id,
        "form_id": form.form_id,
        "stage_trigger": stage_trigger,
        "verdict": verdict,
        "issues": issues,
        "content_sha256": digest,
        "template_version": form.template_version,
    }


# ---------------------------------------------------------------------------
# Seed (Synthetic consultations, advisories, experts — zero fake contacts)
# ---------------------------------------------------------------------------

def seed_governance(db: Session) -> None:
    if not db.execute(select(ConsultationTicket)).scalars().first():
        db.add(
            ConsultationTicket(
                station_id="SYN-TN-CHN-01",
                case_ref="TN-SYN-CHN-2026-0001",
                domain="LEGAL",
                priority="HIGH",
                question="Confirm admissibility checklist for synthetic screenshot & bank CSV hash chain prior to notice drafting.",
                status="OPEN",
                requested_by="chn.io@demo.local",
            )
        )
        db.commit()

    if not db.execute(select(PublicAdvisory)).scalars().first():
        db.add_all([
            PublicAdvisory(
                title="Safety Advisory: Fake Bank KYC Update SMS Links (Synthetic Demo)",
                category="BANKING_PHISHING",
                body="Never enter OTP, PIN, or banking passwords via SMS links. Verify directly with your official bank branch. Demo advisory only.",
                lang="en",
                status="APPROVED",
                created_by="patrol@demo.local",
                approved_by="supervisor@demo.local",
            ),
            PublicAdvisory(
                title="Draft Advisory: Prepaid E-Commerce Storefront Caution",
                category="ECOMMERCE_FRAUD",
                body="Draft pending supervisory review — verify merchant GST/contact independently before prepaid transfers.",
                lang="en",
                status="DRAFT",
                created_by="patrol@demo.local",
            ),
        ])
        db.commit()

    if not db.execute(select(CitizenSubmission)).scalars().first():
        db.add_all([
            CitizenSubmission(
                tracking_code="TN-SUB-2026-DEMO01",
                district="Chennai",
                category="Banking / KYC Phishing",
                summary="Synthetic demo report: suspicious SMS requesting KYC update link verification.",
                status="UNDER_TRIAGE",
                internal_triage_note="Synthetic triage note — never exposed to public tracker.",
                data_origin="CITIZEN_REPORT_UNVERIFIED",
                triaged_by="patrol@demo.local",
            ),
            CitizenSubmission(
                tracking_code="TN-SUB-2026-DEMO02",
                district="Madurai",
                category="E-Commerce Prepaid Fraud",
                summary="Synthetic demo report: prepaid gadget order seller stopped responding.",
                status="RECEIVED",
                data_origin="CITIZEN_REPORT_UNVERIFIED",
            ),
        ])
        db.commit()

    if not db.execute(select(ExpertProfile)).scalars().first():
        db.add_all([
            ExpertProfile(display_name="Legal Cell Desk (Demo)", specialty="LEGAL_PROSECUTION", unit_name="TN-CCW Legal Cell HQ", routing_channel="internal://consult/legal-desk"),
            ExpertProfile(display_name="Digital Forensics Lab Queue (Demo)", specialty="DIGITAL_FORENSICS", unit_name="TN Forensic Science Unit (Placeholder)", routing_channel="internal://consult/dfsl-queue"),
            ExpertProfile(display_name="Financial / Mule Tracing Desk (Demo)", specialty="CRYPTO_TRACING", unit_name="TN-S4C FinInt Cell (Placeholder)", routing_channel="internal://consult/finint-desk"),
            ExpertProfile(display_name="Banking Nodal Liaison Queue (Demo)", specialty="BANKING_NODAL", unit_name="State Coordination Queue (Placeholder)", routing_channel="internal://consult/bank-nodal"),
        ])
        db.commit()


# ---------------------------------------------------------------------------
# Request Schemas
# ---------------------------------------------------------------------------

class OpenConsultReq(BaseModel):
    station_id: str
    case_ref: str | None = None
    domain: str = "LEGAL"
    priority: str = "MEDIUM"
    question: str = Field(min_length=8, max_length=1500)


class AnswerConsultReq(BaseModel):
    opinion_text: str = Field(min_length=8, max_length=3000)
    citations_ref: str = Field(min_length=3, max_length=500)


class CitizenSubmitReq(BaseModel):
    district: str = Field(min_length=2, max_length=100)
    category: str = Field(min_length=2, max_length=100)
    summary: str = Field(min_length=10, max_length=2000)


class TriageCitizenReq(BaseModel):
    status: str  # UNDER_TRIAGE | REFERRED_TO_STATION | CLOSED
    internal_triage_note: str = Field(min_length=3, max_length=1000)


class CreateAdvisoryReq(BaseModel):
    title: str = Field(min_length=5, max_length=240)
    category: str = Field(min_length=3, max_length=64)
    body: str = Field(min_length=10, max_length=3000)
    lang: str = "en"


# ---------------------------------------------------------------------------
# Core Authenticated Endpoints
# ---------------------------------------------------------------------------

@core_router.get("/consultations")
def list_consultations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    sids, state_wide = _user_station_scope(db, user)
    stmt = select(ConsultationTicket).order_by(ConsultationTicket.created_at.desc())
    if user.role not in ("ADMIN",) and not state_wide:
        if not sids:
            return {"consultations": []}
        stmt = stmt.where(ConsultationTicket.station_id.in_(list(sids)))
    rows = db.execute(stmt).scalars().all()
    return {
        "consultations": [
            {
                "ticket_id": t.ticket_id,
                "station_id": t.station_id,
                "case_ref": t.case_ref,
                "domain": t.domain,
                "priority": t.priority,
                "question": t.question,
                "status": t.status,
                "opinion_text": t.opinion_text,
                "citations_ref": t.citations_ref,
                "requested_by": t.requested_by,
                "answered_by": t.answered_by,
                "created_at": t.created_at.isoformat() if t.created_at else "",
            }
            for t in rows
        ]
    }


@core_router.post("/consultations")
def open_consultation(
    body: OpenConsultReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "PATROL_ANALYST", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    sid = body.station_id.strip().upper()
    sids, _ = _user_station_scope(db, user)
    if sid not in sids:
        raise HTTPException(status_code=403, detail="STATION_ACCESS_DENIED")
    dom = body.domain.strip().upper()
    if dom not in ("LEGAL", "DIGITAL_FORENSICS", "FINANCIAL_INTELLIGENCE"):
        raise HTTPException(status_code=400, detail="INVALID_CONSULT_DOMAIN")
    t = ConsultationTicket(
        station_id=sid,
        case_ref=body.case_ref,
        domain=dom,
        priority=body.priority.upper() if body.priority.upper() in ("LOW", "MEDIUM", "HIGH", "CRITICAL") else "MEDIUM",
        question=body.question.strip(),
        status="OPEN",
        requested_by=user.username,
    )
    db.add(t)
    db.commit()
    record_audit(db, module_name="CORE", action_type="CONSULTATION_OPENED", user_id=user.user_id, actor_role=user.role, case_ref=body.case_ref or sid, details={"ticket_id": t.ticket_id, "domain": dom})
    return {"ticket_id": t.ticket_id, "status": t.status}


@core_router.post("/consultations/{ticket_id}/answer")
def answer_consultation(
    ticket_id: str,
    body: AnswerConsultReq,
    user: User = Depends(require_roles("LEGAL_CELL", "LEGAL_REVIEWER", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    t = db.execute(select(ConsultationTicket).where(ConsultationTicket.ticket_id == ticket_id)).scalar_one_or_none()
    if not t:
        raise HTTPException(status_code=404, detail="CONSULTATION_NOT_FOUND")
    t.opinion_text = body.opinion_text.strip()
    t.citations_ref = body.citations_ref.strip()
    t.answered_by = user.username
    t.answered_at = _utcnow()
    t.status = "ANSWERED"
    _emit_notification(
        db,
        station_id=t.station_id,
        severity="INFO",
        category="CONSULT_ANSWERED",
        title=f"{t.domain} consultation answered",
        message=f"Ticket {t.case_ref or t.ticket_id[:8]} answered by {user.username}.",
        ref_id=t.ticket_id,
    )
    db.commit()
    record_audit(db, module_name="CORE", action_type="CONSULTATION_ANSWERED", user_id=user.user_id, actor_role=user.role, case_ref=t.case_ref or t.station_id, details={"ticket_id": t.ticket_id})
    return {"ticket_id": t.ticket_id, "status": t.status, "answered_by": t.answered_by}


@core_router.get("/report-validations")
def list_validations(form_id: str = Query(default=""), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    sids, state_wide = _user_station_scope(db, user)
    stmt = select(ReportValidationRun).order_by(ReportValidationRun.created_at.desc()).limit(100)
    if form_id:
        stmt = stmt.where(ReportValidationRun.form_id == form_id)
    if user.role != "ADMIN" and not state_wide:
        if not sids:
            return {"runs": []}
        stmt = stmt.where(ReportValidationRun.station_id.in_(list(sids)))
    rows = db.execute(stmt).scalars().all()
    return {
        "runs": [
            {
                "run_id": r.run_id,
                "form_id": r.form_id,
                "case_ref": r.case_ref,
                "station_id": r.station_id,
                "stage_trigger": r.stage_trigger,
                "verdict": r.verdict,
                "issues": json.loads(r.issues_json or "[]"),
                "content_sha256": r.content_sha256,
                "template_version": r.template_version,
                "triggered_by": r.triggered_by,
                "created_at": r.created_at.isoformat() if r.created_at else "",
            }
            for r in rows
        ]
    }


@core_router.post("/forms/{form_id}/validate")
def manual_validate_form(form_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    f = db.execute(select(CaseFormInstance).where(CaseFormInstance.form_id == form_id)).scalar_one_or_none()
    if not f:
        raise HTTPException(status_code=404, detail="FORM_NOT_FOUND")
    if user.role == "ADMIN":
        raise HTTPException(status_code=403, detail="ADMIN_NO_CASE_CONTENT")
    sids, state_wide = _user_station_scope(db, user)
    if not state_wide and f.station_id not in sids:
        raise HTTPException(status_code=403, detail="STATION_ACCESS_DENIED")
    res = run_form_validation(db, f, "MANUAL", user.username)
    db.commit()
    return res


@core_router.get("/citizen-submissions")
def list_citizen_submissions(
    _user: User = Depends(require_roles("PATROL_ANALYST", "INVESTIGATING_OFFICER", "SUPERVISOR", "LEGAL_CELL")),
    db: Session = Depends(get_db),
):
    rows = db.execute(select(CitizenSubmission).order_by(CitizenSubmission.created_at.desc()).limit(100)).scalars().all()
    return {
        "submissions": [
            {
                "sub_id": s.sub_id,
                "tracking_code": s.tracking_code,
                "district": s.district,
                "category": s.category,
                "summary": s.summary,
                "status": s.status,
                "internal_triage_note": s.internal_triage_note,
                "data_origin": s.data_origin,
                "triaged_by": s.triaged_by,
                "created_at": s.created_at.isoformat() if s.created_at else "",
            }
            for s in rows
        ]
    }


@core_router.post("/citizen-submissions/{sub_id}/triage")
def triage_citizen_submission(
    sub_id: str,
    body: TriageCitizenReq,
    user: User = Depends(require_roles("PATROL_ANALYST", "INVESTIGATING_OFFICER", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    s = db.execute(select(CitizenSubmission).where(CitizenSubmission.sub_id == sub_id)).scalar_one_or_none()
    if not s:
        raise HTTPException(status_code=404, detail="SUBMISSION_NOT_FOUND")
    st = body.status.strip().upper()
    if st not in ("UNDER_TRIAGE", "REFERRED_TO_STATION", "CLOSED"):
        raise HTTPException(status_code=400, detail="INVALID_STATUS")
    s.status = st
    s.internal_triage_note = body.internal_triage_note.strip()
    s.triaged_by = user.username
    db.commit()
    record_audit(db, module_name="CORE", action_type="CITIZEN_SUBMISSION_TRIAGED", user_id=user.user_id, actor_role=user.role, case_ref=s.tracking_code, details={"status": st})
    return {"tracking_code": s.tracking_code, "status": s.status}


@core_router.get("/advisories")
def list_all_advisories(
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.execute(select(PublicAdvisory).order_by(PublicAdvisory.created_at.desc())).scalars().all()
    return {
        "advisories": [
            {
                "adv_id": a.adv_id, "title": a.title, "category": a.category,
                "body": a.body, "lang": a.lang, "status": a.status,
                "created_by": a.created_by, "approved_by": a.approved_by,
            }
            for a in rows
        ]
    }


@core_router.post("/advisories")
def create_advisory_draft(
    body: CreateAdvisoryReq,
    user: User = Depends(require_roles("PATROL_ANALYST", "SUPERVISOR", "LEGAL_CELL")),
    db: Session = Depends(get_db),
):
    a = PublicAdvisory(
        title=body.title.strip(),
        category=body.category.strip().upper(),
        body=body.body.strip(),
        lang="ta" if body.lang == "ta" else "en",
        status="DRAFT",
        created_by=user.username,
    )
    db.add(a)
    db.commit()
    return {"adv_id": a.adv_id, "status": a.status}


@core_router.post("/advisories/{adv_id}/approve")
def approve_advisory(
    adv_id: str,
    user: User = Depends(require_roles("SUPERVISOR", "LEGAL_CELL")),
    db: Session = Depends(get_db),
):
    a = db.execute(select(PublicAdvisory).where(PublicAdvisory.adv_id == adv_id)).scalar_one_or_none()
    if not a:
        raise HTTPException(status_code=404, detail="ADVISORY_NOT_FOUND")
    if a.created_by == user.username:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="SELF_APPROVAL_FORBIDDEN: Author cannot approve own public advisory.")
    a.status = "APPROVED"
    a.approved_by = user.username
    db.commit()
    record_audit(db, module_name="CORE", action_type="PUBLIC_ADVISORY_APPROVED", user_id=user.user_id, actor_role=user.role, details={"adv_id": a.adv_id, "title": a.title})
    return {"adv_id": a.adv_id, "status": a.status, "approved_by": a.approved_by}


@core_router.get("/experts")
def list_experts(specialty: str = Query(default=""), _user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    stmt = select(ExpertProfile).order_by(ExpertProfile.specialty)
    if specialty:
        stmt = stmt.where(ExpertProfile.specialty == specialty.upper())
    rows = db.execute(stmt).scalars().all()
    return {
        "experts": [
            {
                "expert_id": e.expert_id,
                "display_name": e.display_name,
                "specialty": e.specialty,
                "unit_name": e.unit_name,
                "routing_channel": e.routing_channel,
                "verification_status": e.verification_status,
            }
            for e in rows
        ]
    }


# ---------------------------------------------------------------------------
# Public Unauthenticated Endpoints (strictly isolated — zero internal PII/notes)
# ---------------------------------------------------------------------------

@public_router.post("/submissions")
def submit_citizen_report(body: CitizenSubmitReq, db: Session = Depends(get_db)):
    code = f"TN-SUB-2026-{secrets.token_hex(3).upper()}"
    s = CitizenSubmission(
        tracking_code=code,
        district=body.district.strip(),
        category=body.category.strip(),
        summary=body.summary.strip(),
        status="RECEIVED",
        data_origin="CITIZEN_REPORT_UNVERIFIED",
    )
    db.add(s)
    db.commit()
    return {
        "tracking_code": code,
        "status": "RECEIVED",
        "notice": "Unverified citizen intake recorded separately from police cases. No auto-case registration occurs.",
    }


@public_router.get("/submissions/{tracking_code}")
def track_citizen_report(tracking_code: str, db: Session = Depends(get_db)):
    s = db.execute(select(CitizenSubmission).where(CitizenSubmission.tracking_code == tracking_code.strip().upper())).scalar_one_or_none()
    if not s:
        raise HTTPException(status_code=404, detail="TRACKING_CODE_NOT_FOUND")
    # Strict privacy filter: NEVER expose internal_triage_note, triaged_by, or police case references
    return {
        "tracking_code": s.tracking_code,
        "status": s.status,
        "district": s.district,
        "category": s.category,
        "updated_at": s.created_at.isoformat() if s.created_at else "",
    }


@public_router.get("/advisories")
def get_public_approved_advisories(db: Session = Depends(get_db)):
    rows = db.execute(select(PublicAdvisory).where(PublicAdvisory.status == "APPROVED").order_by(PublicAdvisory.created_at.desc())).scalars().all()
    return {
        "advisories": [
            {"adv_id": a.adv_id, "title": a.title, "category": a.category, "body": a.body, "lang": a.lang}
            for a in rows
        ]
    }


ALLOWED_CITIZEN_EXTS = {"pdf", "png", "jpg", "jpeg", "csv", "txt"}


@public_router.post("/submissions/validate-attachment")
async def validate_citizen_attachment(file: UploadFile = File(...)):
    """FR-CIT-03: Strict whitelist & size scan without storing or executing untrusted files."""
    name = (file.filename or "").strip()
    ext = name.lower().rsplit(".", 1)[-1] if "." in name else ""
    if ext not in ALLOWED_CITIZEN_EXTS:
        raise HTTPException(
            status_code=400,
            detail=f"UNSAFE_ATTACHMENT_EXT: '.{ext}' rejected. Allowed: {sorted(ALLOWED_CITIZEN_EXTS)}.",
        )
    raw = await file.read()
    if len(raw) > 2 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="ATTACHMENT_TOO_LARGE: Max 2 MB.")
    from app.core.evidence import sha256_bytes
    return {
        "filename": name,
        "ext": ext,
        "size_bytes": len(raw),
        "sha256": sha256_bytes(raw),
        "status": "QUARANTINE_SAFE_METADATA_ONLY",
        "note": "Validated without storing or opening untrusted payload (FR-CIT-03).",
    }
