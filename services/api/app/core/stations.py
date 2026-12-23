"""Phase 1 Standardised Tamil Nadu Police Station Operating Model (§32 & §33).

One common application template (TPL-TN-CCPS), immutable station_id references,
backend-enforced role + station + jurisdiction + share access, centrally versioned
templates (non-destructive to historical cases), and immutable audit logging.
Version 1 operational scope: Tamil Nadu only (state_code = "TN").
"""
from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.core.audit import record_audit
from app.core.auth import get_current_user, hash_password, require_roles
from app.core.config import DEMO_PASSWORD
from app.core.db import Base, get_db
from app.core.models import User

router = APIRouter(prefix="/api/core", tags=["stations-template"])


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _uid() -> str:
    return str(uuid4())


def _ensure_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)


STANDARD_TEMPLATE_ID = "TPL-TN-CCPS"

# §32.3 — 15 standard workspace modules provisioned for every TN station
STANDARD_MODULES_15 = [
    "STATION_DASHBOARD",
    "CASE_MANAGEMENT",
    "CYBER_INTELLIGENCE",
    "CYBER_PATROLLING",
    "AI_INVESTIGATION_WORKSPACE_P2_OFFLINE",
    "FINANCIAL_TRAIL_ANALYSIS",
    "DIGITAL_EVIDENCE",
    "ENTITY_RELATIONSHIP_INTELLIGENCE",
    "DIGITAL_ENGAGEMENT_PROFILING",
    "INTERNAL_COLLABORATION",
    "LEGAL_FORENSIC_SUPPORT",
    "REPORTS_APPROVALS",
    "NOTIFICATIONS",
    "POLICE_DIRECTORY",
    "AUDIT",
]

# §32.4 — 12 centrally versioned investigation lifecycle stages
STANDARD_STAGES_12 = [
    "INTELLIGENCE_COMPLAINT",
    "VERIFICATION",
    "CASE_REGISTRATION_OR_LINKING",
    "ASSIGNMENT",
    "EVIDENCE_COLLECTION",
    "EVIDENCE_ANALYSIS",
    "FINANCIAL_TRAIL_INVESTIGATION",
    "INVESTIGATION_ACTIONS",
    "LEGAL_REVIEW",
    "REPORT_PREPARATION",
    "SUPERVISORY_APPROVAL",
    "CLOSURE",
]

# §32.4 — 13 centrally versioned standard forms / report templates
STANDARD_FORMS_13 = [
    "COMPLAINT_INTELLIGENCE_INTAKE",
    "CASE_INFORMATION",
    "SUSPECT_ENTITY_RECORDS",
    "EVIDENCE_INVENTORY",
    "FINANCIAL_ANALYSIS",
    "BANK_TELECOM_REQUEST_DRAFTS",
    "DIGITAL_EVIDENCE_ANALYSIS",
    "CHRONOLOGY",
    "PROGRESS_REPORT",
    "LEGAL_REVIEW",
    "AI_VALIDATION",
    "SUPERVISORY_APPROVAL",
    "CLOSURE",
]


# ---------------------------------------------------------------------------
# ORM Models (§32.2 - §32.6)
# ---------------------------------------------------------------------------

class TemplateVersion(Base):
    """Centrally published common station & workflow template (immutable per version)."""
    __tablename__ = "core_template_versions"
    __table_args__ = (UniqueConstraint("template_id", "version", name="uq_tpl_ver"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    template_id: Mapped[str] = mapped_column(String(64), index=True)
    version: Mapped[str] = mapped_column(String(32))
    modules_json: Mapped[str] = mapped_column(Text)
    stages_json: Mapped[str] = mapped_column(Text)
    forms_json: Mapped[str] = mapped_column(Text)
    change_note: Mapped[str] = mapped_column(Text, default="")
    published_by: Mapped[str] = mapped_column(String(128), default="SYSTEM")
    published_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    is_latest: Mapped[bool] = mapped_column(Boolean, default=True, index=True)


class Station(Base):
    """Master station record. station_id is immutable DB & ACL reference; station_name is display only."""
    __tablename__ = "core_stations"

    station_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    state_code: Mapped[str] = mapped_column(String(8), default="TN", index=True)
    station_name: Mapped[str] = mapped_column(String(200))
    station_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    district: Mapped[str] = mapped_column(String(100), index=True)
    commissionerate_or_range: Mapped[str] = mapped_column(String(150), default="")
    zone: Mapped[str] = mapped_column(String(100), default="")
    jurisdiction_text: Mapped[str] = mapped_column(Text, default="")
    address: Mapped[str | None] = mapped_column(Text, nullable=True)
    official_contact_json: Mapped[str] = mapped_column(Text, default="{}")
    station_head_designation: Mapped[str | None] = mapped_column(String(128), nullable=True)
    supervisory_parent_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    template_id: Mapped[str] = mapped_column(String(64), default=STANDARD_TEMPLATE_ID)
    provisioned_template_version: Mapped[str] = mapped_column(String(32), default="1.0.0")
    modules_enabled_json: Mapped[str] = mapped_column(Text, default="[]")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    effective_from: Mapped[str] = mapped_column(String(32), default="2026-12-23")
    effective_to: Mapped[str | None] = mapped_column(String(32), nullable=True)
    source_ref: Mapped[str] = mapped_column(Text, default="Synthetic demonstration seed")
    data_origin: Mapped[str] = mapped_column(String(32), default="SYNTHETIC_DEMO")  # SYNTHETIC_DEMO | OFFICIAL_VERIFIED
    verification_status: Mapped[str] = mapped_column(String(32), default="UNVERIFIED")  # UNVERIFIED | VERIFIED
    last_verified_at: Mapped[str | None] = mapped_column(String(64), nullable=True)
    config_version: Mapped[int] = mapped_column(Integer, default=1)
    config_history_json: Mapped[str] = mapped_column(Text, default="[]")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class StationAssignment(Base):
    """Maps officers/supervisors to immutable station_ids and access scopes."""
    __tablename__ = "core_station_assignments"
    __table_args__ = (UniqueConstraint("user_id", "station_id", "assignment_type", name="uq_user_station_scope"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("core_users.user_id", ondelete="CASCADE"), index=True)
    station_id: Mapped[str] = mapped_column(String(64), ForeignKey("core_stations.station_id", ondelete="CASCADE"), index=True)
    assignment_type: Mapped[str] = mapped_column(String(32), default="PRIMARY")  # PRIMARY | SUPERVISOR_SCOPE | STATE_WIDE_VIEW
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    granted_by: Mapped[str] = mapped_column(String(128), default="SYSTEM")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class CommonCase(Base):
    """Station-isolated common case reference & lifecycle record (pinned to creation template_version)."""
    __tablename__ = "core_common_cases"

    case_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_ref: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    station_id: Mapped[str] = mapped_column(String(64), ForeignKey("core_stations.station_id"), index=True)
    state_code: Mapped[str] = mapped_column(String(8), default="TN")
    title: Mapped[str] = mapped_column(String(240))
    summary: Mapped[str] = mapped_column(Text, default="")
    classification: Mapped[str] = mapped_column(String(32), default="INTERNAL_OPERATIONAL")
    record_type: Mapped[str] = mapped_column(String(24), default="COMPLAINT")  # COMPLAINT | INTEL_LEAD | FIR_CASE | ENQUIRY
    secondary_jurisdictions_json: Mapped[str] = mapped_column(Text, default="[]")  # FR-JUR-02
    data_origin: Mapped[str] = mapped_column(String(32), default="SYNTHETIC_DEMO")
    assigned_user_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("core_users.user_id"), nullable=True)
    template_id: Mapped[str] = mapped_column(String(64), default=STANDARD_TEMPLATE_ID)
    template_version: Mapped[str] = mapped_column(String(32), default="1.0.0")
    current_stage: Mapped[str] = mapped_column(String(64), default="INTELLIGENCE_COMPLAINT")
    status: Mapped[str] = mapped_column(String(24), default="OPEN")
    created_by: Mapped[str] = mapped_column(String(36), ForeignKey("core_users.user_id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)


class CaseWorkflowEvent(Base):
    """Append-only lifecycle transition log preserving template_version used at transition time."""
    __tablename__ = "core_case_workflow_events"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), ForeignKey("core_common_cases.case_id", ondelete="CASCADE"), index=True)
    station_id: Mapped[str] = mapped_column(String(64), index=True)
    from_stage: Mapped[str | None] = mapped_column(String(64), nullable=True)
    to_stage: Mapped[str] = mapped_column(String(64))
    template_version: Mapped[str] = mapped_column(String(32))
    note: Mapped[str] = mapped_column(Text, default="")
    actor_user_id: Mapped[str] = mapped_column(String(36))
    actor_role: Mapped[str] = mapped_column(String(32))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class CrossStationShare(Base):
    """Explicit, audited, reason-bound & optionally time-limited cross-station access / transfer."""
    __tablename__ = "core_cross_station_shares"

    share_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), ForeignKey("core_common_cases.case_id", ondelete="CASCADE"), index=True)
    from_station_id: Mapped[str] = mapped_column(String(64), index=True)
    to_station_id: Mapped[str] = mapped_column(String(64), index=True)
    share_type: Mapped[str] = mapped_column(String(32), default="TEMPORARY_VIEW")  # TEMPORARY_VIEW | COLLABORATION | TRANSFER
    reason: Mapped[str] = mapped_column(Text)
    approved_by: Mapped[str] = mapped_column(String(36))
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    is_revoked: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


# ---------------------------------------------------------------------------
# Serializers & Backend RBAC Helpers (§32.5)
# ---------------------------------------------------------------------------

def _latest_template(db: Session) -> TemplateVersion:
    tpl = db.execute(
        select(TemplateVersion)
        .where(TemplateVersion.template_id == STANDARD_TEMPLATE_ID, TemplateVersion.is_latest.is_(True))
        .order_by(TemplateVersion.published_at.desc())
    ).scalars().first()
    if not tpl:
        raise HTTPException(status_code=500, detail="TEMPLATE_NOT_INITIALIZED")
    return tpl


def _user_station_scope(db: Session, user: User) -> tuple[set[str], bool]:
    """Returns (accessible_station_ids, has_state_wide_view)."""
    rows = db.execute(
        select(StationAssignment).where(
            StationAssignment.user_id == user.user_id,
            StationAssignment.is_active.is_(True),
        )
    ).scalars().all()
    station_ids = {r.station_id for r in rows}
    state_wide = any(r.assignment_type == "STATE_WIDE_VIEW" for r in rows) or user.role in ("LEGAL_CELL", "LEGAL_REVIEWER", "AUDITOR")
    return station_ids, state_wide


def _has_active_share(db: Session, case_id: str, target_station_ids: set[str]) -> bool:
    if not target_station_ids:
        return False
    now = _utcnow()
    shares = db.execute(
        select(CrossStationShare).where(
            CrossStationShare.case_id == case_id,
            CrossStationShare.to_station_id.in_(list(target_station_ids)),
            CrossStationShare.is_revoked.is_(False),
        )
    ).scalars().all()
    for s in shares:
        exp = _ensure_utc(s.expires_at)
        if exp is None or exp > now:
            return True
    return False


def _station_dict(s: Station) -> dict:
    return {
        "station_id": s.station_id,
        "state_code": s.state_code,
        "station_name": s.station_name,
        "station_code": s.station_code,
        "district": s.district,
        "commissionerate_or_range": s.commissionerate_or_range,
        "zone": s.zone,
        "jurisdiction_text": s.jurisdiction_text,
        "address": s.address,
        "official_contact": json.loads(s.official_contact_json or "{}"),
        "station_head_designation": s.station_head_designation,
        "supervisory_parent_id": s.supervisory_parent_id,
        "template_id": s.template_id,
        "provisioned_template_version": s.provisioned_template_version,
        "modules_enabled": json.loads(s.modules_enabled_json or "[]"),
        "is_active": s.is_active,
        "effective_from": s.effective_from,
        "effective_to": s.effective_to,
        "source_ref": s.source_ref,
        "data_origin": s.data_origin,
        "verification_status": s.verification_status,
        "last_verified_at": s.last_verified_at,
        "config_version": s.config_version,
        "config_history": json.loads(s.config_history_json or "[]"),
    }


def _case_dict(c: CommonCase, access_via: str = "STATION_SCOPE") -> dict:
    return {
        "case_id": c.case_id,
        "case_ref": c.case_ref,
        "station_id": c.station_id,
        "state_code": c.state_code,
        "title": c.title,
        "summary": c.summary,
        "classification": c.classification,
        "record_type": getattr(c, "record_type", "COMPLAINT") or "COMPLAINT",
        "secondary_jurisdictions": json.loads(getattr(c, "secondary_jurisdictions_json", "[]") or "[]"),
        "data_origin": c.data_origin,
        "assigned_user_id": c.assigned_user_id,
        "template_id": c.template_id,
        "template_version": c.template_version,
        "current_stage": c.current_stage,
        "status": c.status,
        "access_via": access_via,
        "created_at": c.created_at.isoformat() if c.created_at else "",
    }


# ---------------------------------------------------------------------------
# Seed (Two synthetic TN stations provisioned from exact same template)
# ---------------------------------------------------------------------------

def seed_stations_and_templates(db: Session) -> None:
    if not db.execute(
        select(TemplateVersion).where(
            TemplateVersion.template_id == STANDARD_TEMPLATE_ID,
            TemplateVersion.version == "1.0.0",
        )
    ).scalar_one_or_none():
        db.add(
            TemplateVersion(
                template_id=STANDARD_TEMPLATE_ID,
                version="1.0.0",
                modules_json=json.dumps(STANDARD_MODULES_15),
                stages_json=json.dumps(STANDARD_STAGES_12),
                forms_json=json.dumps(STANDARD_FORMS_13),
                change_note="Initial TN Cyber Crime PS standard workspace & 12-stage lifecycle template (§32).",
                published_by="SYSTEM_SEED",
                is_latest=True,
            )
        )
        db.commit()

    # Two synthetic TN stations — clearly marked SYNTHETIC_DEMO & UNVERIFIED (§33.5.8 & §33.5.9)
    stations_spec = [
        (
            "SYN-TN-CHN-01",
            "Synthetic Chennai Cyber Crime PS (Demo)",
            "Chennai",
            "Chennai City",
            "Chennai Zone",
            "Synthetic demo jurisdiction — replace with verified TN Police notification",
        ),
        (
            "SYN-TN-MDU-01",
            "Synthetic Madurai Cyber Crime PS (Demo)",
            "Madurai",
            "Madurai City",
            "South Zone",
            "Synthetic demo jurisdiction — replace with verified TN Police notification",
        ),
    ]
    for sid, sname, dist, comm, zone, jur in stations_spec:
        if not db.execute(select(Station).where(Station.station_id == sid)).scalar_one_or_none():
            db.add(
                Station(
                    station_id=sid,
                    state_code="TN",
                    station_name=sname,
                    station_code=None,  # Never fabricate official station code
                    district=dist,
                    commissionerate_or_range=comm,
                    zone=zone,
                    jurisdiction_text=jur,
                    address=None,
                    official_contact_json=json.dumps({"note": "UNVERIFIED — synthetic demo station"}),
                    station_head_designation="Inspector of Police (Cyber Crime — Demo)",
                    supervisory_parent_id="TN-CCW-HQ",
                    template_id=STANDARD_TEMPLATE_ID,
                    provisioned_template_version="1.0.0",
                    modules_enabled_json=json.dumps(STANDARD_MODULES_15),
                    is_active=True,
                    source_ref="SYNTHETIC_DEMO_SEED (§33.6)",
                    data_origin="SYNTHETIC_DEMO",
                    verification_status="UNVERIFIED",
                    last_verified_at=None,
                    config_version=1,
                    config_history_json=json.dumps([
                        {"version": 1, "event": "PROVISIONED_FROM_TEMPLATE", "template_version": "1.0.0", "by": "SYSTEM_SEED"}
                    ]),
                )
            )
    db.commit()

    # Dedicated station-scoped synthetic demo users for unmistakable isolation testing
    extra_users = [
        ("chn.io@demo.local", "SI Mullai (SYN-TN-CHN-01)", "INVESTIGATING_OFFICER", "SYN-CHN-101", "Synthetic Chennai Cyber Crime PS (Demo)", "Chennai"),
        ("mdu.io@demo.local", "SI Marutham (SYN-TN-MDU-01)", "INVESTIGATING_OFFICER", "SYN-MDU-201", "Synthetic Madurai Cyber Crime PS (Demo)", "Madurai"),
        ("chn.sup@demo.local", "DSP Vaagai (Chennai Scope)", "SUPERVISOR", "SYN-CHN-SUP", "Chennai Range (Demo)", "Chennai"),
        ("io.kurinji@demo.local", "Insp. Kurinji (T1)", "INVESTIGATING_OFFICER", "TN-CCW-4418", "Central Cyber Crime PS, Chennai", "Chennai"),
        ("admin.senbagam@demo.local", "DSP Senbagam (T1 Admin)", "ADMIN", "TN-CCW-1092", "State Cyber Crime Wing HQ", "Chennai"),
        ("auditor@demo.local", "Auditor Sembaruthi (Read-Only)", "AUDITOR", "TN-AUD-0007", "State Audit Cell (Demo)", "Chennai"),
    ]
    for uname, fname, role, badge, stn_name, dist in extra_users:
        existing = db.execute(select(User).where(User.username == uname)).scalar_one_or_none()
        if not existing:
            db.add(
                User(
                    username=uname,
                    full_name=fname,
                    role=role,
                    badge_number=badge,
                    station_name=stn_name,
                    district=dist,
                    password_hash=hash_password(DEMO_PASSWORD),
                )
            )
        elif existing.full_name != fname:
            existing.full_name = fname
    db.commit()

    assignments = [
        ("chn.io@demo.local", "SYN-TN-CHN-01", "PRIMARY"),
        ("mdu.io@demo.local", "SYN-TN-MDU-01", "PRIMARY"),
        ("chn.sup@demo.local", "SYN-TN-CHN-01", "SUPERVISOR_SCOPE"),
        ("supervisor@demo.local", "SYN-TN-CHN-01", "SUPERVISOR_SCOPE"),
        ("supervisor@demo.local", "SYN-TN-MDU-01", "SUPERVISOR_SCOPE"),
        ("patrol@demo.local", "SYN-TN-CHN-01", "PRIMARY"),
        ("io@demo.local", "SYN-TN-CHN-01", "PRIMARY"),
        ("io.kurinji@demo.local", "SYN-TN-CHN-01", "PRIMARY"),
        ("legal@demo.local", "SYN-TN-CHN-01", "STATE_WIDE_VIEW"),
        ("auditor@demo.local", "SYN-TN-CHN-01", "STATE_WIDE_VIEW"),
    ]
    for uname, sid, atype in assignments:
        u = db.execute(select(User).where(User.username == uname)).scalar_one_or_none()
        if not u:
            continue
        exists = db.execute(
            select(StationAssignment).where(
                StationAssignment.user_id == u.user_id,
                StationAssignment.station_id == sid,
                StationAssignment.assignment_type == atype,
            )
        ).scalar_one_or_none()
        if not exists:
            db.add(StationAssignment(user_id=u.user_id, station_id=sid, assignment_type=atype, granted_by="SYSTEM_SEED"))
    db.commit()

    # Seed two isolated synthetic common cases pinned to template v1.0.0
    chn_io = db.execute(select(User).where(User.username == "chn.io@demo.local")).scalar_one_or_none()
    mdu_io = db.execute(select(User).where(User.username == "mdu.io@demo.local")).scalar_one_or_none()
    case_seeds = [
        (
            "TN-SYN-CHN-2026-0001",
            "SYN-TN-CHN-01",
            "Synthetic UPI Phishing Triage (Chennai Demo)",
            "Synthetic demo case isolated to SYN-TN-CHN-01. Zero real citizen PII.",
            "VERIFICATION",
            chn_io,
        ),
        (
            "TN-SYN-MDU-2026-0001",
            "SYN-TN-MDU-01",
            "Synthetic E-Commerce Prepaid Fraud (Madurai Demo)",
            "Synthetic demo case isolated to SYN-TN-MDU-01. Zero real citizen PII.",
            "EVIDENCE_COLLECTION",
            mdu_io,
        ),
    ]
    for cref, sid, title, summ, stage, owner in case_seeds:
        if owner and not db.execute(select(CommonCase).where(CommonCase.case_ref == cref)).scalar_one_or_none():
            cc = CommonCase(
                case_ref=cref,
                station_id=sid,
                state_code="TN",
                title=title,
                summary=summ,
                classification="INTERNAL_OPERATIONAL",
                data_origin="SYNTHETIC_DEMO",
                assigned_user_id=owner.user_id,
                template_id=STANDARD_TEMPLATE_ID,
                template_version="1.0.0",
                current_stage=stage,
                status="OPEN",
                created_by=owner.user_id,
            )
            db.add(cc)
            db.flush()
            db.add(
                CaseWorkflowEvent(
                    case_id=cc.case_id,
                    station_id=sid,
                    from_stage=None,
                    to_stage=stage,
                    template_version="1.0.0",
                    note="Seeded synthetic demonstration case from TPL-TN-CCPS v1.0.0",
                    actor_user_id=owner.user_id,
                    actor_role=owner.role,
                )
            )
    db.commit()


# ---------------------------------------------------------------------------
# Request Schemas
# ---------------------------------------------------------------------------

class CreateStationReq(BaseModel):
    station_id: str = Field(min_length=4, max_length=64)
    state_code: str = "TN"
    station_name: str = Field(min_length=3, max_length=200)
    station_code: str | None = None
    district: str = Field(min_length=2, max_length=100)
    commissionerate_or_range: str = ""
    zone: str = ""
    jurisdiction_text: str = ""
    source_ref: str = "Pending official TN Police verification"
    data_origin: str = "SYNTHETIC_DEMO"


class UpdateStationReq(BaseModel):
    station_name: str | None = None
    station_code: str | None = None
    district: str | None = None
    commissionerate_or_range: str | None = None
    zone: str | None = None
    jurisdiction_text: str | None = None
    is_active: bool | None = None
    verification_status: str | None = None
    source_ref: str | None = None
    change_reason: str = Field(min_length=3, max_length=300)


class PublishTemplateReq(BaseModel):
    version: str = Field(min_length=3, max_length=32)
    change_note: str = Field(min_length=3, max_length=500)
    forms: list[str] | None = None


class CreateCommonCaseReq(BaseModel):
    station_id: str
    title: str = Field(min_length=3, max_length=240)
    summary: str = ""
    classification: str = "INTERNAL_OPERATIONAL"
    record_type: str = "COMPLAINT"
    secondary_jurisdictions: list[str] = Field(default_factory=list)


class StageTransitionReq(BaseModel):
    to_stage: str
    note: str = ""


class ShareCaseReq(BaseModel):
    to_station_id: str
    share_type: str = "TEMPORARY_VIEW"
    reason: str = Field(min_length=5, max_length=500)
    expires_hours: int | None = 72


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@router.get("/templates")
def get_templates(_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.execute(select(TemplateVersion).order_by(TemplateVersion.published_at.desc())).scalars().all()
    return {
        "template_id": STANDARD_TEMPLATE_ID,
        "versions": [
            {
                "version": t.version,
                "is_latest": t.is_latest,
                "modules": json.loads(t.modules_json),
                "stages": json.loads(t.stages_json),
                "forms": json.loads(t.forms_json),
                "change_note": t.change_note,
                "published_by": t.published_by,
                "published_at": t.published_at.isoformat() if t.published_at else "",
            }
            for t in rows
        ],
    }


@router.post("/templates/publish")
def publish_template_version(
    body: PublishTemplateReq,
    user: User = Depends(require_roles("ADMIN", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    exists = db.execute(
        select(TemplateVersion).where(
            TemplateVersion.template_id == STANDARD_TEMPLATE_ID,
            TemplateVersion.version == body.version.strip(),
        )
    ).scalar_one_or_none()
    if exists:
        raise HTTPException(status_code=409, detail="TEMPLATE_VERSION_EXISTS")
    current = _latest_template(db)
    current.is_latest = False
    new_forms = body.forms if body.forms else json.loads(current.forms_json)
    nv = TemplateVersion(
        template_id=STANDARD_TEMPLATE_ID,
        version=body.version.strip(),
        modules_json=current.modules_json,
        stages_json=current.stages_json,
        forms_json=json.dumps(new_forms),
        change_note=body.change_note.strip(),
        published_by=user.username,
        is_latest=True,
    )
    db.add(nv)
    db.commit()
    record_audit(
        db,
        module_name="CORE",
        action_type="TEMPLATE_VERSION_PUBLISHED",
        user_id=user.user_id,
        actor_role=user.role,
        details={"template_id": STANDARD_TEMPLATE_ID, "version": nv.version, "change_note": nv.change_note},
    )
    return {"template_id": STANDARD_TEMPLATE_ID, "version": nv.version, "is_latest": True}


@router.get("/stations/me")
def get_my_station_scope(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    sids, state_wide = _user_station_scope(db, user)
    if state_wide or user.role == "ADMIN":
        stations = db.execute(select(Station).order_by(Station.station_id)).scalars().all()
    elif sids:
        stations = db.execute(select(Station).where(Station.station_id.in_(list(sids))).order_by(Station.station_id)).scalars().all()
    else:
        stations = []
    return {
        "user": user.username,
        "role": user.role,
        "state_wide_view": state_wide,
        "assigned_station_ids": sorted(sids),
        "stations": [_station_dict(s) for s in stations],
    }


@router.get("/stations")
def list_stations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    sids, state_wide = _user_station_scope(db, user)
    if state_wide or user.role == "ADMIN":
        rows = db.execute(select(Station).order_by(Station.station_id)).scalars().all()
    else:
        rows = db.execute(select(Station).where(Station.station_id.in_(list(sids))).order_by(Station.station_id)).scalars().all()
    return {
        "state_code": "TN",
        "template_id": STANDARD_TEMPLATE_ID,
        "stations": [_station_dict(s) for s in rows],
    }


@router.post("/stations")
def provision_station(
    body: CreateStationReq,
    user: User = Depends(require_roles("ADMIN")),
    db: Session = Depends(get_db),
):
    if body.state_code.strip().upper() != "TN":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="TN_ONLY_VERSION_1: Version 1 operational scope is restricted to state_code='TN'.",
        )
    sid = body.station_id.strip().upper()
    if db.execute(select(Station).where(Station.station_id == sid)).scalar_one_or_none():
        raise HTTPException(status_code=409, detail="STATION_ID_EXISTS")
    latest = _latest_template(db)
    s = Station(
        station_id=sid,
        state_code="TN",
        station_name=body.station_name.strip(),
        station_code=body.station_code,
        district=body.district.strip(),
        commissionerate_or_range=body.commissionerate_or_range.strip(),
        zone=body.zone.strip(),
        jurisdiction_text=body.jurisdiction_text.strip(),
        template_id=STANDARD_TEMPLATE_ID,
        provisioned_template_version=latest.version,
        modules_enabled_json=latest.modules_json,
        is_active=True,
        source_ref=body.source_ref.strip(),
        data_origin=body.data_origin if body.data_origin in ("SYNTHETIC_DEMO", "OFFICIAL_VERIFIED") else "SYNTHETIC_DEMO",
        verification_status="UNVERIFIED",
        config_version=1,
        config_history_json=json.dumps([
            {"version": 1, "event": "PROVISIONED_FROM_TEMPLATE", "template_version": latest.version, "by": user.username}
        ]),
    )
    db.add(s)
    db.commit()
    record_audit(
        db,
        module_name="CORE",
        action_type="STATION_PROVISIONED",
        user_id=user.user_id,
        actor_role=user.role,
        case_ref=sid,
        details={"station_name": s.station_name, "template_version": latest.version, "state_code": "TN"},
    )
    return {"station": _station_dict(s)}


@router.patch("/stations/{station_id}")
def update_station_config(
    station_id: str,
    body: UpdateStationReq,
    user: User = Depends(require_roles("ADMIN")),
    db: Session = Depends(get_db),
):
    s = db.execute(select(Station).where(Station.station_id == station_id)).scalar_one_or_none()
    if not s:
        raise HTTPException(status_code=404, detail="STATION_NOT_FOUND")
    changes: dict[str, object] = {}
    for field_name in ("station_name", "station_code", "district", "commissionerate_or_range", "zone", "jurisdiction_text", "is_active", "source_ref"):
        val = getattr(body, field_name)
        if val is not None:
            setattr(s, field_name, val)
            changes[field_name] = val
    if body.verification_status in ("UNVERIFIED", "VERIFIED"):
        s.verification_status = body.verification_status
        if body.verification_status == "VERIFIED":
            s.last_verified_at = _utcnow().isoformat()
        changes["verification_status"] = body.verification_status
    s.config_version += 1
    hist = json.loads(s.config_history_json or "[]")
    hist.append({
        "version": s.config_version,
        "event": "CONFIG_UPDATED",
        "reason": body.change_reason,
        "changes": changes,
        "by": user.username,
        "at": _utcnow().isoformat(),
    })
    s.config_history_json = json.dumps(hist)
    db.commit()
    record_audit(
        db,
        module_name="CORE",
        action_type="STATION_CONFIG_UPDATED",
        user_id=user.user_id,
        actor_role=user.role,
        case_ref=s.station_id,
        details={"config_version": s.config_version, "reason": body.change_reason, "changes": changes},
    )
    return {"station": _station_dict(s)}


@router.get("/common-cases")
def list_common_cases(
    station_id: str = Query(default=""),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sids, state_wide = _user_station_scope(db, user)
    if user.role == "ADMIN":
        # Central Admin sees operational counts/metadata only — no unrestricted case content (§32.5)
        all_cases = db.execute(select(CommonCase)).scalars().all()
        counts: dict[str, int] = {}
        for c in all_cases:
            counts[c.station_id] = counts.get(c.station_id, 0) + 1
        return {"cases": [], "admin_metadata_counts": counts, "note": "ADMIN role receives metadata counts only (§32.5)."}

    all_cases = db.execute(select(CommonCase).order_by(CommonCase.created_at.desc())).scalars().all()
    out = []
    for c in all_cases:
        if station_id and c.station_id != station_id:
            # Allow explicitly shared case when caller filters by their own station? Only show exact station filter matches.
            continue
        if c.station_id in sids:
            out.append(_case_dict(c, "STATION_SCOPE"))
        elif _has_active_share(db, c.case_id, sids):
            out.append(_case_dict(c, "CROSS_STATION_SHARE"))
        elif state_wide:
            out.append(_case_dict(c, "STATE_WIDE_VIEW"))
    return {"count": len(out), "cases": out}


@router.get("/common-cases/duplicates")
def detect_duplicate_cases(
    title: str = Query(min_length=3),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """FR-CASE-04: Candidate duplicate detection by token Jaccard overlap — NEVER auto-merges."""
    sids, state_wide = _user_station_scope(db, user)
    tokens = {w for w in title.lower().split() if len(w) >= 3}
    stmt = select(CommonCase)
    if user.role != "ADMIN" and not state_wide:
        if not sids:
            return {"candidates": [], "auto_merged": False}
        stmt = stmt.where(CommonCase.station_id.in_(list(sids)))
    candidates = []
    for c in db.execute(stmt).scalars().all():
        ctoks = {w for w in c.title.lower().split() if len(w) >= 3}
        if not tokens or not ctoks:
            continue
        score = len(tokens & ctoks) / len(tokens | ctoks)
        if score >= 0.25:
            candidates.append({
                "case_id": c.case_id,
                "case_ref": c.case_ref,
                "station_id": c.station_id,
                "title": c.title,
                "similarity": round(score, 2),
                "matched_tokens": sorted(tokens & ctoks),
            })
    candidates.sort(key=lambda x: x["similarity"], reverse=True)
    return {"candidates": candidates, "auto_merged": False, "note": "Review candidate matches manually; never auto-merged (FR-CASE-04)."}


@router.get("/common-cases/{case_id}")
def get_common_case(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    if user.role == "ADMIN":
        raise HTTPException(status_code=403, detail="ADMIN_NO_CASE_CONTENT: Central ADMIN cannot open case records (§32.5).")
    sids, state_wide = _user_station_scope(db, user)
    access_via: str | None = None
    if c.station_id in sids:
        access_via = "STATION_SCOPE"
    elif _has_active_share(db, c.case_id, sids):
        access_via = "CROSS_STATION_SHARE"
    elif state_wide:
        access_via = "STATE_WIDE_VIEW"
    if not access_via:
        record_audit(
            db,
            module_name="CORE",
            action_type="CROSS_STATION_ACCESS_DENIED",
            user_id=user.user_id,
            actor_role=user.role,
            case_ref=c.case_ref,
            details={"target_station": c.station_id, "caller_stations": sorted(sids)},
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"STATION_ACCESS_DENIED: Case belongs to {c.station_id}; no active cross-station share.",
        )
    events = db.execute(
        select(CaseWorkflowEvent).where(CaseWorkflowEvent.case_id == c.case_id).order_by(CaseWorkflowEvent.created_at.asc())
    ).scalars().all()
    shares = db.execute(
        select(CrossStationShare).where(CrossStationShare.case_id == c.case_id).order_by(CrossStationShare.created_at.desc())
    ).scalars().all()
    return {
        "case": _case_dict(c, access_via),
        "workflow_events": [
            {
                "id": e.id,
                "from_stage": e.from_stage,
                "to_stage": e.to_stage,
                "template_version": e.template_version,
                "note": e.note,
                "actor_role": e.actor_role,
                "created_at": e.created_at.isoformat() if e.created_at else "",
            }
            for e in events
        ],
        "shares": [
            {
                "share_id": s.share_id,
                "from_station_id": s.from_station_id,
                "to_station_id": s.to_station_id,
                "share_type": s.share_type,
                "reason": s.reason,
                "expires_at": s.expires_at.isoformat() if s.expires_at else None,
                "is_revoked": s.is_revoked,
            }
            for s in shares
        ],
    }


@router.post("/common-cases")
def create_common_case(
    body: CreateCommonCaseReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "PATROL_ANALYST", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    sid = body.station_id.strip().upper()
    st = db.execute(select(Station).where(Station.station_id == sid, Station.is_active.is_(True))).scalar_one_or_none()
    if not st:
        raise HTTPException(status_code=404, detail="STATION_NOT_FOUND_OR_INACTIVE")
    sids, _ = _user_station_scope(db, user)
    if sid not in sids:
        raise HTTPException(status_code=403, detail=f"STATION_ACCESS_DENIED: User not assigned to {sid}.")
    latest = _latest_template(db)
    seq = len(db.execute(select(CommonCase).where(CommonCase.station_id == sid)).scalars().all()) + 1
    case_ref = f"TN-{sid}-2026-{seq:04d}"
    rt = body.record_type.strip().upper()
    if rt not in ("COMPLAINT", "INTEL_LEAD", "FIR_CASE", "ENQUIRY"):
        raise HTTPException(status_code=400, detail="INVALID_RECORD_TYPE")
    cc = CommonCase(
        case_ref=case_ref,
        station_id=sid,
        state_code="TN",
        title=body.title.strip(),
        summary=body.summary.strip(),
        classification=body.classification,
        record_type=rt,
        secondary_jurisdictions_json=json.dumps([j.strip().upper() for j in body.secondary_jurisdictions if j.strip()]),
        data_origin=st.data_origin,
        assigned_user_id=user.user_id,
        template_id=STANDARD_TEMPLATE_ID,
        template_version=latest.version,
        current_stage="INTELLIGENCE_COMPLAINT",
        status="OPEN",
        created_by=user.user_id,
    )
    db.add(cc)
    db.flush()
    db.add(
        CaseWorkflowEvent(
            case_id=cc.case_id,
            station_id=sid,
            from_stage=None,
            to_stage="INTELLIGENCE_COMPLAINT",
            template_version=latest.version,
            note="Case opened from common template",
            actor_user_id=user.user_id,
            actor_role=user.role,
        )
    )
    db.commit()
    record_audit(
        db,
        module_name="CORE",
        action_type="COMMON_CASE_CREATED",
        user_id=user.user_id,
        actor_role=user.role,
        case_ref=cc.case_ref,
        details={"station_id": sid, "template_version": latest.version},
    )
    return {"case": _case_dict(cc, "STATION_SCOPE")}


@router.post("/common-cases/{case_id}/stage")
def transition_case_stage(
    case_id: str,
    body: StageTransitionReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "PATROL_ANALYST", "SUPERVISOR", "LEGAL_CELL")),
    db: Session = Depends(get_db),
):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    sids, state_wide = _user_station_scope(db, user)
    if c.station_id not in sids and not (state_wide and body.to_stage == "LEGAL_REVIEW"):
        raise HTTPException(status_code=403, detail="STATION_ACCESS_DENIED")
    target = body.to_stage.strip().upper()
    if target not in STANDARD_STAGES_12:
        raise HTTPException(status_code=400, detail=f"INVALID_STAGE: Must be one of {STANDARD_STAGES_12}")
    prev = c.current_stage
    c.current_stage = target
    if target == "CLOSURE":
        c.status = "CLOSED"
    db.add(
        CaseWorkflowEvent(
            case_id=c.case_id,
            station_id=c.station_id,
            from_stage=prev,
            to_stage=target,
            template_version=c.template_version,  # Retains historical case template version!
            note=body.note.strip(),
            actor_user_id=user.user_id,
            actor_role=user.role,
        )
    )
    db.commit()
    record_audit(
        db,
        module_name="CORE",
        action_type="CASE_STAGE_TRANSITION",
        user_id=user.user_id,
        actor_role=user.role,
        case_ref=c.case_ref,
        details={"station_id": c.station_id, "from": prev, "to": target, "template_version": c.template_version},
    )
    return {"case": _case_dict(c, "STATION_SCOPE")}


@router.post("/common-cases/{case_id}/share")
def share_case_cross_station(
    case_id: str,
    body: ShareCaseReq,
    user: User = Depends(require_roles("SUPERVISOR", "INVESTIGATING_OFFICER")),
    db: Session = Depends(get_db),
):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    sids, _ = _user_station_scope(db, user)
    if c.station_id not in sids:
        raise HTTPException(status_code=403, detail="STATION_ACCESS_DENIED: Only owning station/supervisor can share.")
    target_sid = body.to_station_id.strip().upper()
    if target_sid == c.station_id:
        raise HTTPException(status_code=400, detail="SAME_STATION_SHARE_UNNECESSARY")
    if not db.execute(select(Station).where(Station.station_id == target_sid)).scalar_one_or_none():
        raise HTTPException(status_code=404, detail="TARGET_STATION_NOT_FOUND")
    exp = _utcnow() + timedelta(hours=body.expires_hours) if body.expires_hours else None
    sh = CrossStationShare(
        case_id=c.case_id,
        from_station_id=c.station_id,
        to_station_id=target_sid,
        share_type=body.share_type if body.share_type in ("TEMPORARY_VIEW", "COLLABORATION", "TRANSFER") else "TEMPORARY_VIEW",
        reason=body.reason.strip(),
        approved_by=user.user_id,
        expires_at=exp,
        is_revoked=False,
    )
    db.add(sh)
    db.commit()
    record_audit(
        db,
        module_name="CORE",
        action_type="CROSS_STATION_SHARE_GRANTED",
        user_id=user.user_id,
        actor_role=user.role,
        case_ref=c.case_ref,
        details={
            "from_station_id": c.station_id,
            "to_station_id": target_sid,
            "share_type": sh.share_type,
            "reason": sh.reason,
            "expires_at": exp.isoformat() if exp else None,
        },
    )
    return {
        "share": {
            "share_id": sh.share_id,
            "case_id": c.case_id,
            "from_station_id": sh.from_station_id,
            "to_station_id": sh.to_station_id,
            "share_type": sh.share_type,
            "reason": sh.reason,
            "expires_at": exp.isoformat() if exp else None,
            "is_revoked": False,
        }
    }


@router.post("/common-cases/{case_id}/shares/{share_id}/revoke")
def revoke_cross_station_share(
    case_id: str,
    share_id: str,
    user: User = Depends(require_roles("SUPERVISOR", "INVESTIGATING_OFFICER")),
    db: Session = Depends(get_db),
):
    sh = db.execute(
        select(CrossStationShare).where(CrossStationShare.share_id == share_id, CrossStationShare.case_id == case_id)
    ).scalar_one_or_none()
    if not sh:
        raise HTTPException(status_code=404, detail="SHARE_NOT_FOUND")
    sids, _ = _user_station_scope(db, user)
    if sh.from_station_id not in sids:
        raise HTTPException(status_code=403, detail="STATION_ACCESS_DENIED")
    sh.is_revoked = True
    db.commit()
    record_audit(
        db,
        module_name="CORE",
        action_type="CROSS_STATION_SHARE_REVOKED",
        user_id=user.user_id,
        actor_role=user.role,
        case_ref=case_id,
        details={"share_id": share_id, "to_station_id": sh.to_station_id},
    )
    return {"share_id": share_id, "is_revoked": True}
