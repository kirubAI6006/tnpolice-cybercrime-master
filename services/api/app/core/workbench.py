"""Phase 3 Investigation Workbench Foundations (Annex A §2, §4-§6 & §33.4).

- Knowledge Base & Reference Library index (honest UNVERIFIED pointers, zero fabrication)
- 6-way epistemic claim separation (OBSERVED | ALLEGED | INFERRED | CONTRADICTED | VERIFIED | UNKNOWN)
  with mandatory source_provenance (§33.5.10, §33.5.11)
- Missing-information gap tracker & draft requisition generator (never auto-sends)
- End-to-End Investigation Map (5 linked views: Timeline, Entity Graph, Money Trail, Infra/Location, Offence Matrix)
- Controlled cross-module metadata references (IDs only — zero raw P2 evidence pooling)
"""
from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import DateTime, ForeignKey, String, Text, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.core.audit import record_audit
from app.core.auth import get_current_user, require_roles
from app.core.db import Base, get_db
from app.core.models import User
from app.core.station_ops import _assert_case_access
from app.core.stations import CaseWorkflowEvent, CommonCase
from app.modules.dashboard.graph_engine import FlowEdge, analyze_flow_graph

router = APIRouter(prefix="/api/core", tags=["workbench-phase3"])

EPISTEMIC_TAGS = ("OBSERVED", "ALLEGED", "INFERRED", "CONTRADICTED", "VERIFIED", "UNKNOWN")
KB_CATEGORIES = ("POLICE_MANUAL", "TN_STATE_REF", "NATIONAL_I4C_NCRB", "BANKING_PAYMENT")
ENTITY_KINDS = ("ACCOUNT", "UPI_ID", "PHONE", "DOMAIN", "DEVICE", "PERSON_ALIAS", "SUSPECT_HANDLE", "WALLET", "IP_ADDR")
GAP_TYPES = ("BANK_KYC", "CDR_IPDR", "DEVICE_IMAGE", "PAYMENT_REF", "WITNESS_STMT", "LEGAL_OPINION", "PLATFORM_LOG")
XMOD_SOURCES = ("M1_PATROL", "M2_INVESTIGATE_REF", "M3_HONEYPOT", "M4_DASHBOARD")


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _uid() -> str:
    return str(uuid4())


# ---------------------------------------------------------------------------
# ORM Models
# ---------------------------------------------------------------------------

class KnowledgeRef(Base):
    """Reference library index pointer — never fabricates statute text or manuals."""
    __tablename__ = "core_knowledge_refs"

    ref_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    category: Mapped[str] = mapped_column(String(32), index=True)
    title: Mapped[str] = mapped_column(String(240))
    issuing_authority: Mapped[str] = mapped_column(String(160))
    version_tag: Mapped[str] = mapped_column(String(64), default="PENDING_VERIFICATION")
    state_scope: Mapped[str] = mapped_column(String(24), default="TN")  # TN | NATIONAL_REF
    source_pointer: Mapped[str | None] = mapped_column(Text, nullable=True)
    summary: Mapped[str] = mapped_column(Text)
    verification_status: Mapped[str] = mapped_column(String(32), default="UNVERIFIED_REFERENCE_INDEX")
    added_by: Mapped[str] = mapped_column(String(128), default="SYSTEM_SEED")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class CaseClaim(Base):
    """Epistemically tagged finding linked to mandatory source provenance (§33.5.10-11)."""
    __tablename__ = "core_case_claims"

    claim_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), ForeignKey("core_common_cases.case_id", ondelete="CASCADE"), index=True)
    station_id: Mapped[str] = mapped_column(String(64), index=True)
    statement: Mapped[str] = mapped_column(Text)
    epistemic_tag: Mapped[str] = mapped_column(String(24), index=True)
    source_provenance: Mapped[str] = mapped_column(Text)
    contradicts_claim_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    created_by: Mapped[str] = mapped_column(String(128))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class CaseMissingInfo(Base):
    __tablename__ = "core_case_missing_info"

    gap_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), ForeignKey("core_common_cases.case_id", ondelete="CASCADE"), index=True)
    station_id: Mapped[str] = mapped_column(String(64), index=True)
    gap_type: Mapped[str] = mapped_column(String(32))
    description: Mapped[str] = mapped_column(Text)
    severity: Mapped[str] = mapped_column(String(16), default="MEDIUM")
    status: Mapped[str] = mapped_column(String(24), default="OPEN")  # OPEN | REQUEST_DRAFTED | RECEIVED | CLOSED
    draft_request_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by: Mapped[str] = mapped_column(String(128))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class CaseEntity(Base):
    """Neutral entity node (never uses 'accused'/'offender' labels)."""
    __tablename__ = "core_case_entities"

    entity_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), ForeignKey("core_common_cases.case_id", ondelete="CASCADE"), index=True)
    station_id: Mapped[str] = mapped_column(String(64), index=True)
    entity_kind: Mapped[str] = mapped_column(String(32))
    label: Mapped[str] = mapped_column(String(200))
    epistemic_tag: Mapped[str] = mapped_column(String(24), default="OBSERVED")
    source_provenance: Mapped[str] = mapped_column(Text)
    created_by: Mapped[str] = mapped_column(String(128))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class CaseRelationship(Base):
    __tablename__ = "core_case_relationships"

    rel_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), ForeignKey("core_common_cases.case_id", ondelete="CASCADE"), index=True)
    station_id: Mapped[str] = mapped_column(String(64), index=True)
    source_entity_id: Mapped[str] = mapped_column(String(36), ForeignKey("core_case_entities.entity_id", ondelete="CASCADE"))
    target_entity_id: Mapped[str] = mapped_column(String(36), ForeignKey("core_case_entities.entity_id", ondelete="CASCADE"))
    relation_type: Mapped[str] = mapped_column(String(64))
    epistemic_tag: Mapped[str] = mapped_column(String(24), default="OBSERVED")
    source_provenance: Mapped[str] = mapped_column(Text)
    created_by: Mapped[str] = mapped_column(String(128))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class CrossModuleRef(Base):
    """Controlled metadata-only pointer linking common case to M1/M2/M3/M4 IDs (§33.2)."""
    __tablename__ = "core_cross_module_refs"

    link_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), ForeignKey("core_common_cases.case_id", ondelete="CASCADE"), index=True)
    station_id: Mapped[str] = mapped_column(String(64), index=True)
    source_module: Mapped[str] = mapped_column(String(32))
    external_ref_id: Mapped[str] = mapped_column(String(128))
    metadata_note: Mapped[str] = mapped_column(Text, default="")
    created_by: Mapped[str] = mapped_column(String(128))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


# ---------------------------------------------------------------------------
# Seed (Honest reference index + synthetic workbench graph for Chennai case)
# ---------------------------------------------------------------------------

def seed_workbench(db: Session) -> None:
    if not db.execute(select(KnowledgeRef)).scalars().first():
        refs = [
            KnowledgeRef(
                category="POLICE_MANUAL",
                title="Digital Evidence Handling & BSA §63 Hash Chain SOP (Index Placeholder)",
                issuing_authority="State Cyber Crime Wing / BPR&D",
                version_tag="PENDING_OFFICIAL_UPLOAD",
                state_scope="NATIONAL_REF",
                source_pointer=None,
                summary="Reference slot for verified SOP PDF. Statute text and official circulars must be uploaded after Legal Cell verification.",
            ),
            KnowledgeRef(
                category="TN_STATE_REF",
                title="Tamil Nadu Cyber Crime Wing — Station Escalation & Jurisdiction Directory",
                issuing_authority="Tamil Nadu Police (Home Dept)",
                version_tag="UNVERIFIED",
                state_scope="TN",
                source_pointer=None,
                summary="Placeholder index awaiting official G.O. and verified TN-50 Cyber Crime PS notifications.",
            ),
            KnowledgeRef(
                category="NATIONAL_I4C_NCRB",
                title="NCRB Crime in India 2024 — Tamil Nadu Baseline Reference",
                issuing_authority="NCRB (MHA)",
                version_tag="2024_REF_PANEL",
                state_scope="NATIONAL_REF",
                source_pointer="/api/ref/ncrb-2024",
                summary="Isolated statistical baseline (TN total 5793 = 2417 + 3340 + 36). Never summed with live operational cases.",
            ),
            KnowledgeRef(
                category="BANKING_PAYMENT",
                title="NPCI / RBI UPI Dispute & Mule Freeze Workflow Reference (Index Placeholder)",
                issuing_authority="RBI / NPCI",
                version_tag="PENDING_OFFICIAL_UPLOAD",
                state_scope="NATIONAL_REF",
                source_pointer=None,
                summary="Index pointer for verified nodal officer escalation matrix and CFCFRMS integration SOP (currently UNAVAILABLE).",
            ),
        ]
        db.add_all(refs)
        db.commit()

    chn_case = db.execute(select(CommonCase).where(CommonCase.case_ref == "TN-SYN-CHN-2026-0001")).scalar_one_or_none()
    if chn_case and not db.execute(select(CaseClaim).where(CaseClaim.case_id == chn_case.case_id)).scalars().first():
        c1 = CaseClaim(
            case_id=chn_case.case_id,
            station_id=chn_case.station_id,
            statement="Complainant reported Rs 25,000 debit following SMS phishing link click (synthetic demo).",
            epistemic_tag="ALLEGED",
            source_provenance="Synthetic Intake Form COMPLAINT_INTELLIGENCE_INTAKE rev#1",
            created_by="chn.io@demo.local",
        )
        c2 = CaseClaim(
            case_id=chn_case.case_id,
            station_id=chn_case.station_id,
            statement="Domain string sbi-kyc-update-alert.xyz matched local blacklist fixture.",
            epistemic_tag="OBSERVED",
            source_provenance="Synthetic M1 Patrol ref NCRP-2026-TN-9001",
            created_by="chn.io@demo.local",
        )
        c3 = CaseClaim(
            case_id=chn_case.case_id,
            station_id=chn_case.station_id,
            statement="UPI handle beneficiary identity remains unconfirmed pending nodal bank KYC.",
            epistemic_tag="UNKNOWN",
            source_provenance="Pending bank response",
            created_by="chn.io@demo.local",
        )
        db.add_all([c1, c2, c3])

        e1 = CaseEntity(case_id=chn_case.case_id, station_id=chn_case.station_id, entity_kind="UPI_ID", label="sbi.verify@okhdfcbank", epistemic_tag="OBSERVED", source_provenance="Synthetic NCRP-2026-TN-9001", created_by="chn.io@demo.local")
        e2 = CaseEntity(case_id=chn_case.case_id, station_id=chn_case.station_id, entity_kind="DOMAIN", label="sbi-kyc-update-alert.xyz", epistemic_tag="OBSERVED", source_provenance="Synthetic NCRP-2026-TN-9001", created_by="chn.io@demo.local")
        e3 = CaseEntity(case_id=chn_case.case_id, station_id=chn_case.station_id, entity_kind="PHONE", label="+919840123456", epistemic_tag="ALLEGED", source_provenance="Synthetic complainant SMS text", created_by="chn.io@demo.local")
        db.add_all([e1, e2, e3])
        db.flush()
        db.add_all([
            CaseRelationship(case_id=chn_case.case_id, station_id=chn_case.station_id, source_entity_id=e2.entity_id, target_entity_id=e1.entity_id, relation_type="REQUESTED_PAYMENT_TO", epistemic_tag="OBSERVED", source_provenance="Synthetic narrative row 1", created_by="chn.io@demo.local"),
            CaseRelationship(case_id=chn_case.case_id, station_id=chn_case.station_id, source_entity_id=e2.entity_id, target_entity_id=e3.entity_id, relation_type="LISTED_CONTACT_PHONE", epistemic_tag="ALLEGED", source_provenance="Synthetic SMS snippet", created_by="chn.io@demo.local"),
        ])
        db.add_all([
            CaseMissingInfo(case_id=chn_case.case_id, station_id=chn_case.station_id, gap_type="BANK_KYC", description="Nodal bank KYC & Layer-1 account statement for sbi.verify@okhdfcbank", severity="HIGH", status="OPEN", created_by="chn.io@demo.local"),
            CaseMissingInfo(case_id=chn_case.case_id, station_id=chn_case.station_id, gap_type="CDR_IPDR", description="Telecom CDR/IPDR for +919840123456 (synthetic fixture)", severity="MEDIUM", status="OPEN", created_by="chn.io@demo.local"),
        ])
        db.add(
            CrossModuleRef(
                case_id=chn_case.case_id,
                station_id=chn_case.station_id,
                source_module="M1_PATROL",
                external_ref_id="NCRP-2026-TN-9001",
                metadata_note="Approved metadata-only cross-link (no raw P2 evidence pooled).",
                created_by="chn.io@demo.local",
            )
        )
        db.commit()


# ---------------------------------------------------------------------------
# Request Schemas
# ---------------------------------------------------------------------------

class AddKnowledgeReq(BaseModel):
    category: str
    title: str = Field(min_length=4, max_length=240)
    issuing_authority: str = Field(min_length=2, max_length=160)
    version_tag: str = "PENDING_VERIFICATION"
    state_scope: str = "TN"
    source_pointer: str | None = None
    summary: str = Field(min_length=5, max_length=1000)


class AddClaimReq(BaseModel):
    statement: str = Field(min_length=5, max_length=1000)
    epistemic_tag: str
    source_provenance: str = Field(min_length=3, max_length=500)
    contradicts_claim_id: str | None = None


class AddMissingInfoReq(BaseModel):
    gap_type: str
    description: str = Field(min_length=5, max_length=500)
    severity: str = "MEDIUM"


class AddEntityReq(BaseModel):
    entity_kind: str
    label: str = Field(min_length=2, max_length=200)
    epistemic_tag: str = "OBSERVED"
    source_provenance: str = Field(min_length=3, max_length=500)


class AddRelReq(BaseModel):
    source_entity_id: str
    target_entity_id: str
    relation_type: str = Field(min_length=2, max_length=64)
    epistemic_tag: str = "OBSERVED"
    source_provenance: str = Field(min_length=3, max_length=500)


class AddCrossModuleRefReq(BaseModel):
    source_module: str
    external_ref_id: str = Field(min_length=2, max_length=128)
    metadata_note: str = ""


# ---------------------------------------------------------------------------
# Knowledge Base Endpoints
# ---------------------------------------------------------------------------

@router.get("/knowledge-base")
def list_knowledge_refs(
    category: str = Query(default=""),
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(KnowledgeRef).order_by(KnowledgeRef.created_at.desc())
    if category:
        stmt = stmt.where(KnowledgeRef.category == category.upper())
    rows = db.execute(stmt).scalars().all()
    return {
        "count": len(rows),
        "refs": [
            {
                "ref_id": r.ref_id,
                "category": r.category,
                "title": r.title,
                "issuing_authority": r.issuing_authority,
                "version_tag": r.version_tag,
                "state_scope": r.state_scope,
                "source_pointer": r.source_pointer,
                "summary": r.summary,
                "verification_status": r.verification_status,
                "added_by": r.added_by,
            }
            for r in rows
        ],
    }


@router.post("/knowledge-base")
def add_knowledge_ref(
    body: AddKnowledgeReq,
    user: User = Depends(require_roles("ADMIN", "SUPERVISOR", "LEGAL_CELL")),
    db: Session = Depends(get_db),
):
    cat = body.category.strip().upper()
    if cat not in KB_CATEGORIES:
        raise HTTPException(status_code=400, detail=f"INVALID_CATEGORY: Must be one of {KB_CATEGORIES}")
    ref = KnowledgeRef(
        category=cat,
        title=body.title.strip(),
        issuing_authority=body.issuing_authority.strip(),
        version_tag=body.version_tag.strip(),
        state_scope=body.state_scope.strip().upper() if body.state_scope.strip().upper() in ("TN", "NATIONAL_REF") else "TN",
        source_pointer=body.source_pointer,
        summary=body.summary.strip(),
        verification_status="UNVERIFIED_REFERENCE_INDEX",
        added_by=user.username,
    )
    db.add(ref)
    db.commit()
    record_audit(
        db,
        module_name="CORE",
        action_type="KB_REFERENCE_ADDED",
        user_id=user.user_id,
        actor_role=user.role,
        details={"ref_id": ref.ref_id, "category": cat, "title": ref.title},
    )
    return {"ref_id": ref.ref_id, "verification_status": ref.verification_status}


# ---------------------------------------------------------------------------
# Case Claims, Entities, Missing Info & Cross-Module Refs
# ---------------------------------------------------------------------------

def _validate_tag(tag: str) -> str:
    t = tag.strip().upper()
    if t not in EPISTEMIC_TAGS:
        raise HTTPException(status_code=400, detail=f"INVALID_EPISTEMIC_TAG: Must be one of {EPISTEMIC_TAGS}")
    return t


@router.post("/common-cases/{case_id}/claims")
def add_claim(
    case_id: str,
    body: AddClaimReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "PATROL_ANALYST", "SUPERVISOR", "LEGAL_CELL")),
    db: Session = Depends(get_db),
):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    tag = _validate_tag(body.epistemic_tag)
    cl = CaseClaim(
        case_id=c.case_id,
        station_id=c.station_id,
        statement=body.statement.strip(),
        epistemic_tag=tag,
        source_provenance=body.source_provenance.strip(),
        contradicts_claim_id=body.contradicts_claim_id,
        created_by=user.username,
    )
    db.add(cl)
    db.commit()
    record_audit(
        db, module_name="CORE", action_type="CLAIM_RECORDED",
        user_id=user.user_id, actor_role=user.role, case_ref=c.case_ref,
        details={"claim_id": cl.claim_id, "epistemic_tag": tag},
    )
    return {"claim_id": cl.claim_id, "epistemic_tag": tag}


@router.post("/common-cases/{case_id}/entities")
def add_entity(
    case_id: str,
    body: AddEntityReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "PATROL_ANALYST", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    kind = body.entity_kind.strip().upper()
    if kind not in ENTITY_KINDS:
        raise HTTPException(status_code=400, detail=f"INVALID_ENTITY_KIND: Must be one of {ENTITY_KINDS}")
    tag = _validate_tag(body.epistemic_tag)
    ent = CaseEntity(
        case_id=c.case_id, station_id=c.station_id, entity_kind=kind,
        label=body.label.strip(), epistemic_tag=tag,
        source_provenance=body.source_provenance.strip(), created_by=user.username,
    )
    db.add(ent)
    db.commit()
    return {"entity_id": ent.entity_id, "entity_kind": kind, "label": ent.label}


@router.post("/common-cases/{case_id}/relationships")
def add_relationship(
    case_id: str,
    body: AddRelReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "PATROL_ANALYST", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    tag = _validate_tag(body.epistemic_tag)
    rel = CaseRelationship(
        case_id=c.case_id, station_id=c.station_id,
        source_entity_id=body.source_entity_id, target_entity_id=body.target_entity_id,
        relation_type=body.relation_type.strip().upper(), epistemic_tag=tag,
        source_provenance=body.source_provenance.strip(), created_by=user.username,
    )
    db.add(rel)
    db.commit()
    return {"rel_id": rel.rel_id}


@router.post("/common-cases/{case_id}/missing-info")
def add_missing_info(
    case_id: str,
    body: AddMissingInfoReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "PATROL_ANALYST", "SUPERVISOR", "LEGAL_CELL")),
    db: Session = Depends(get_db),
):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    gtype = body.gap_type.strip().upper()
    if gtype not in GAP_TYPES:
        raise HTTPException(status_code=400, detail=f"INVALID_GAP_TYPE: Must be one of {GAP_TYPES}")
    gap = CaseMissingInfo(
        case_id=c.case_id, station_id=c.station_id, gap_type=gtype,
        description=body.description.strip(),
        severity=body.severity.upper() if body.severity.upper() in ("LOW", "MEDIUM", "HIGH") else "MEDIUM",
        status="OPEN", created_by=user.username,
    )
    db.add(gap)
    db.commit()
    return {"gap_id": gap.gap_id, "status": gap.status}


@router.post("/common-cases/{case_id}/missing-info/{gap_id}/draft-request")
def draft_missing_info_request(
    case_id: str,
    gap_id: str,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "PATROL_ANALYST", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    gap = db.execute(select(CaseMissingInfo).where(CaseMissingInfo.gap_id == gap_id, CaseMissingInfo.case_id == case_id)).scalar_one_or_none()
    if not gap:
        raise HTTPException(status_code=404, detail="GAP_NOT_FOUND")
    gap.status = "REQUEST_DRAFTED"
    gap.draft_request_text = (
        f"DRAFT ONLY — Requires IO & Supervisory Sign-Off (never auto-sent)\n"
        f"Case Ref: {c.case_ref} | Station: {c.station_id}\n"
        f"Request Type: {gap.gap_type}\n"
        f"Subject: Requisition / Preservation for — {gap.description}\n"
        f"Prepared By: {user.username} | Legal citations pending verified Legal Cell review."
    )
    db.commit()
    record_audit(
        db, module_name="CORE", action_type="REQUEST_DRAFT_CREATED",
        user_id=user.user_id, actor_role=user.role, case_ref=c.case_ref,
        details={"gap_id": gap.gap_id, "gap_type": gap.gap_type},
    )
    return {"gap_id": gap.gap_id, "status": gap.status, "draft_request_text": gap.draft_request_text}


@router.post("/common-cases/{case_id}/cross-module-refs")
def add_cross_module_ref(
    case_id: str,
    body: AddCrossModuleRefReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "PATROL_ANALYST", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    mod = body.source_module.strip().upper()
    if mod not in XMOD_SOURCES:
        raise HTTPException(status_code=400, detail=f"INVALID_SOURCE_MODULE: Must be one of {XMOD_SOURCES}")
    lk = CrossModuleRef(
        case_id=c.case_id, station_id=c.station_id, source_module=mod,
        external_ref_id=body.external_ref_id.strip(),
        metadata_note=body.metadata_note.strip(), created_by=user.username,
    )
    db.add(lk)
    db.commit()
    record_audit(
        db, module_name="CORE", action_type="CROSS_MODULE_REF_LINKED",
        user_id=user.user_id, actor_role=user.role, case_ref=c.case_ref,
        details={"source_module": mod, "external_ref_id": lk.external_ref_id},
    )
    return {"link_id": lk.link_id, "source_module": mod, "external_ref_id": lk.external_ref_id}


# ---------------------------------------------------------------------------
# End-to-End Investigation Map — 5 Linked Views (Annex A §4.1)
# ---------------------------------------------------------------------------

@router.get("/common-cases/{case_id}/investigation-map")
def get_investigation_map(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    access_via = _assert_case_access(db, user, c)

    events = db.execute(select(CaseWorkflowEvent).where(CaseWorkflowEvent.case_id == case_id).order_by(CaseWorkflowEvent.created_at.asc())).scalars().all()
    claims = db.execute(select(CaseClaim).where(CaseClaim.case_id == case_id).order_by(CaseClaim.created_at.asc())).scalars().all()
    entities = db.execute(select(CaseEntity).where(CaseEntity.case_id == case_id).order_by(CaseEntity.created_at.asc())).scalars().all()
    rels = db.execute(select(CaseRelationship).where(CaseRelationship.case_id == case_id)).scalars().all()
    gaps = db.execute(select(CaseMissingInfo).where(CaseMissingInfo.case_id == case_id)).scalars().all()
    xrefs = db.execute(select(CrossModuleRef).where(CrossModuleRef.case_id == case_id)).scalars().all()

    # View A — Incident Timeline
    timeline = [
        {"ts": e.created_at.isoformat() if e.created_at else "", "kind": "STAGE_EVENT", "label": f"{e.from_stage or 'OPEN'} -> {e.to_stage}", "epistemic_tag": "VERIFIED", "provenance": f"Template v{e.template_version} ({e.actor_role})"}
        for e in events
    ] + [
        {"ts": cl.created_at.isoformat() if cl.created_at else "", "kind": "CLAIM", "label": cl.statement, "epistemic_tag": cl.epistemic_tag, "provenance": cl.source_provenance}
        for cl in claims
    ]
    timeline.sort(key=lambda x: x["ts"])

    # View B — Entity & Relationship Graph (neutral labels — zero 'accused'/'offender')
    entity_graph = {
        "nodes": [{"id": e.entity_id, "kind": e.entity_kind, "label": e.label, "epistemic_tag": e.epistemic_tag, "provenance": e.source_provenance} for e in entities],
        "edges": [{"id": r.rel_id, "source": r.source_entity_id, "target": r.target_entity_id, "relation_type": r.relation_type, "epistemic_tag": r.epistemic_tag, "provenance": r.source_provenance} for r in rels],
    }

    # View C — Financial Flow / Money Trail (exact Decimal BFS engine)
    if c.data_origin == "SYNTHETIC_DEMO":
        edges = [
            FlowEdge("e1", "COMPLAINANT_SRC", "ACCT_L1_DEMO", Decimal("25000.00"), "TRACED", 1, "Synthetic intake demo"),
        ]
        money_trail = analyze_flow_graph(c.case_ref, Decimal("25000.00"), "COMPLAINANT_SRC", edges)
        money_trail["data_note"] = "SYNTHETIC_DEMO illustrative chain — attach verified bank CSV for operational trail."
    else:
        money_trail = analyze_flow_graph(c.case_ref, Decimal("0.00"), "COMPLAINANT_SRC", [])
        money_trail["data_note"] = "No verified financial ledger rows ingested yet."

    # View D — Digital Infra & Location (offline-safe, zero external map tile CDNs — NC-2)
    infra_nodes = [
        {"kind": e.entity_kind, "value": e.label, "epistemic_tag": e.epistemic_tag, "geo_status": "UNVERIFIED_OFFLINE"}
        for e in entities
        if e.entity_kind in ("DOMAIN", "IP_ADDR", "PHONE")
    ]
    infra_location = {
        "station_id": c.station_id,
        "state_code": c.state_code,
        "external_map_tiles": "DISABLED_FLAG_OFF (NC-2)",
        "items": infra_nodes,
    }

    # View E — Offence & Investigation Matrix (R8 / §33.5.12: empty until Legal Cell sign-off)
    tag_counts: dict[str, int] = {t: 0 for t in EPISTEMIC_TAGS}
    for cl in claims:
        tag_counts[cl.epistemic_tag] = tag_counts.get(cl.epistemic_tag, 0) + 1
    offence_matrix = {
        "status": "Requires legal review",
        "suggested_sections": [],
        "ai_note": "AI supports investigators; never determines guilt or statutory offence mapping (§33.5.12).",
        "epistemic_counts": tag_counts,
        "claims": [
            {"claim_id": cl.claim_id, "statement": cl.statement, "epistemic_tag": cl.epistemic_tag, "source_provenance": cl.source_provenance}
            for cl in claims
        ],
        "missing_info": [
            {"gap_id": g.gap_id, "gap_type": g.gap_type, "description": g.description, "severity": g.severity, "status": g.status, "draft_request_text": g.draft_request_text}
            for g in gaps
        ],
        "cross_module_refs": [
            {"link_id": x.link_id, "source_module": x.source_module, "external_ref_id": x.external_ref_id, "metadata_note": x.metadata_note}
            for x in xrefs
        ],
    }

    return {
        "case_ref": c.case_ref,
        "station_id": c.station_id,
        "access_via": access_via,
        "template_version": c.template_version,
        "views": {
            "timeline": timeline,
            "entity_graph": entity_graph,
            "money_trail": money_trail,
            "infra_location": infra_location,
            "offence_matrix": offence_matrix,
        },
    }
