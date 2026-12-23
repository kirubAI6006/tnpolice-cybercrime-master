"""Phase 2 Common Station Operations (§32.4 & §33.4).

- Station-scoped Tasks & SLA tracking with overdue detection & escalation
- Notification Inbox & critical alert routing
- 13 Centrally versioned Form Instances pinned to historical case template_version
  + two-person submit/approve gate + real PDF/DOCX export w/ SHA-256 digest
- Live Station Metrics Dashboard (strictly scoped by station/role; ADMIN metadata only)
"""
from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.core.audit import record_audit
from app.core.auth import get_current_user, require_roles
from app.core.db import Base, get_db
from app.core.evidence import build_docx_bytes, build_pdf_bytes, load_disclaimers, sha256_bytes
from app.core.models import User
from app.core.stations import (
    STANDARD_FORMS_13,
    CommonCase,
    Station,
    _ensure_utc,
    _has_active_share,
    _user_station_scope,
)

router = APIRouter(prefix="/api/core", tags=["station-ops-phase2"])


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _uid() -> str:
    return str(uuid4())


# ---------------------------------------------------------------------------
# ORM Models
# ---------------------------------------------------------------------------

class StationTask(Base):
    __tablename__ = "core_station_tasks"

    task_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    station_id: Mapped[str] = mapped_column(String(64), ForeignKey("core_stations.station_id"), index=True)
    case_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("core_common_cases.case_id", ondelete="SET NULL"), nullable=True, index=True)
    case_ref: Mapped[str | None] = mapped_column(String(80), nullable=True)
    title: Mapped[str] = mapped_column(String(240))
    description: Mapped[str] = mapped_column(Text, default="")
    task_type: Mapped[str] = mapped_column(String(40), default="INVESTIGATION")
    priority: Mapped[str] = mapped_column(String(16), default="MEDIUM")  # LOW | MEDIUM | HIGH | CRITICAL
    assignee_username: Mapped[str | None] = mapped_column(String(128), nullable=True)
    status: Mapped[str] = mapped_column(String(24), default="OPEN", index=True)  # OPEN | IN_PROGRESS | DONE | ESCALATED
    escalated: Mapped[bool] = mapped_column(Boolean, default=False)
    due_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_by: Mapped[str] = mapped_column(String(128))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)


class StationNotification(Base):
    __tablename__ = "core_station_notifications"

    notif_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    station_id: Mapped[str] = mapped_column(String(64), index=True)
    severity: Mapped[str] = mapped_column(String(16), default="INFO")  # INFO | WARN | CRITICAL
    category: Mapped[str] = mapped_column(String(48), default="GENERAL")
    title: Mapped[str] = mapped_column(String(200))
    message: Mapped[str] = mapped_column(Text)
    ref_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class CaseFormInstance(Base):
    """Form instance pinned permanently to historical case.template_version (§32.4)."""
    __tablename__ = "core_case_form_instances"

    form_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), ForeignKey("core_common_cases.case_id", ondelete="CASCADE"), index=True)
    case_ref: Mapped[str] = mapped_column(String(80))
    station_id: Mapped[str] = mapped_column(String(64), index=True)
    form_type: Mapped[str] = mapped_column(String(64), index=True)
    template_id: Mapped[str] = mapped_column(String(64), default="TPL-TN-CCPS")
    template_version: Mapped[str] = mapped_column(String(32))  # Immutable historical snapshot
    revision_no: Mapped[int] = mapped_column(Integer, default=1)
    payload_json: Mapped[str] = mapped_column(Text, default="{}")
    status: Mapped[str] = mapped_column(String(24), default="DRAFT")  # DRAFT | SUBMITTED | APPROVED | RETURNED
    submitted_by: Mapped[str | None] = mapped_column(String(128), nullable=True)
    approved_by: Mapped[str | None] = mapped_column(String(128), nullable=True)
    last_export_sha256: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_by: Mapped[str] = mapped_column(String(128))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _emit_notification(
    db: Session,
    station_id: str,
    severity: str,
    category: str,
    title: str,
    message: str,
    ref_id: str | None = None,
) -> StationNotification:
    n = StationNotification(
        station_id=station_id,
        severity=severity,
        category=category,
        title=title,
        message=message,
        ref_id=ref_id,
    )
    db.add(n)
    return n


def _sla_status(task: StationTask) -> str:
    if task.status == "DONE":
        return "COMPLETED"
    due = _ensure_utc(task.due_at)
    if not due:
        return "ON_TRACK"
    now = _utcnow()
    if due < now:
        return "OVERDUE"
    if (due - now) <= timedelta(hours=24):
        return "DUE_SOON"
    return "ON_TRACK"


def _task_dict(t: StationTask) -> dict:
    return {
        "task_id": t.task_id,
        "station_id": t.station_id,
        "case_id": t.case_id,
        "case_ref": t.case_ref,
        "title": t.title,
        "description": t.description,
        "task_type": t.task_type,
        "priority": t.priority,
        "assignee_username": t.assignee_username,
        "status": t.status,
        "escalated": t.escalated,
        "sla_status": _sla_status(t),
        "due_at": t.due_at.isoformat() if t.due_at else None,
        "created_by": t.created_by,
        "created_at": t.created_at.isoformat() if t.created_at else "",
    }


def _notif_dict(n: StationNotification) -> dict:
    return {
        "notif_id": n.notif_id,
        "station_id": n.station_id,
        "severity": n.severity,
        "category": n.category,
        "title": n.title,
        "message": n.message,
        "ref_id": n.ref_id,
        "is_read": n.is_read,
        "created_at": n.created_at.isoformat() if n.created_at else "",
    }


def _form_dict(f: CaseFormInstance) -> dict:
    return {
        "form_id": f.form_id,
        "case_id": f.case_id,
        "case_ref": f.case_ref,
        "station_id": f.station_id,
        "form_type": f.form_type,
        "template_id": f.template_id,
        "template_version": f.template_version,
        "revision_no": f.revision_no,
        "payload": json.loads(f.payload_json or "{}"),
        "status": f.status,
        "submitted_by": f.submitted_by,
        "approved_by": f.approved_by,
        "last_export_sha256": f.last_export_sha256,
        "created_by": f.created_by,
        "updated_at": f.updated_at.isoformat() if f.updated_at else "",
    }


def _assert_case_access(db: Session, user: User, case: CommonCase) -> str:
    if user.role == "ADMIN":
        raise HTTPException(status_code=403, detail="ADMIN_NO_CASE_CONTENT: Central ADMIN cannot read form contents (§32.5).")
    sids, state_wide = _user_station_scope(db, user)
    if case.station_id in sids:
        return "STATION_SCOPE"
    if _has_active_share(db, case.case_id, sids):
        return "CROSS_STATION_SHARE"
    if state_wide:
        return "STATE_WIDE_VIEW"
    raise HTTPException(status_code=403, detail=f"STATION_ACCESS_DENIED: Case belongs to {case.station_id}.")


# ---------------------------------------------------------------------------
# Seed (Synthetic Phase 2 tasks, notifications, forms)
# ---------------------------------------------------------------------------

def seed_station_ops(db: Session) -> None:
    if not db.execute(select(StationTask)).scalars().first():
        chn_case = db.execute(select(CommonCase).where(CommonCase.case_ref == "TN-SYN-CHN-2026-0001")).scalar_one_or_none()
        mdu_case = db.execute(select(CommonCase).where(CommonCase.case_ref == "TN-SYN-MDU-2026-0001")).scalar_one_or_none()
        now = _utcnow()
        tasks = [
            StationTask(
                station_id="SYN-TN-CHN-01",
                case_id=chn_case.case_id if chn_case else None,
                case_ref=chn_case.case_ref if chn_case else None,
                title="Verify bank freeze acknowledgement (Synthetic SLA Demo)",
                description="Follow up on nodal bank response within 24h SLA.",
                task_type="VERIFICATION",
                priority="HIGH",
                assignee_username="chn.io@demo.local",
                status="OPEN",
                due_at=now - timedelta(hours=4),  # Deliberately overdue for SLA check demo
                created_by="chn.sup@demo.local",
            ),
            StationTask(
                station_id="SYN-TN-CHN-01",
                case_id=chn_case.case_id if chn_case else None,
                case_ref=chn_case.case_ref if chn_case else None,
                title="Compile intake chronology draft",
                description="Draft preliminary incident chronology from complaint log.",
                task_type="REPORT",
                priority="MEDIUM",
                assignee_username="chn.io@demo.local",
                status="IN_PROGRESS",
                due_at=now + timedelta(hours=18),
                created_by="chn.io@demo.local",
            ),
            StationTask(
                station_id="SYN-TN-MDU-01",
                case_id=mdu_case.case_id if mdu_case else None,
                case_ref=mdu_case.case_ref if mdu_case else None,
                title="Collect synthetic storefront receipt evidence",
                description="Document payment screenshot hash in Madurai station workspace.",
                task_type="EVIDENCE_COLLECTION",
                priority="HIGH",
                assignee_username="mdu.io@demo.local",
                status="OPEN",
                due_at=now + timedelta(hours=48),
                created_by="supervisor@demo.local",
            ),
        ]
        db.add_all(tasks)
        db.commit()

    if not db.execute(select(StationNotification)).scalars().first():
        db.add_all([
            StationNotification(
                station_id="SYN-TN-CHN-01",
                severity="WARN",
                category="TASK_ASSIGNED",
                title="High-priority verification task assigned",
                message="Synthetic demo task assigned for TN-SYN-CHN-2026-0001.",
            ),
            StationNotification(
                station_id="SYN-TN-MDU-01",
                severity="INFO",
                category="TEMPLATE_PUBLISHED",
                title="Station provisioned on TPL-TN-CCPS v1.0.0",
                message="Common Tamil Nadu Cyber Crime PS workspace ready (UNVERIFIED demo).",
            ),
        ])
        db.commit()

    if not db.execute(select(CaseFormInstance)).scalars().first():
        chn_case = db.execute(select(CommonCase).where(CommonCase.case_ref == "TN-SYN-CHN-2026-0001")).scalar_one_or_none()
        if chn_case:
            db.add(
                CaseFormInstance(
                    case_id=chn_case.case_id,
                    case_ref=chn_case.case_ref,
                    station_id=chn_case.station_id,
                    form_type="COMPLAINT_INTELLIGENCE_INTAKE",
                    template_id=chn_case.template_id,
                    template_version=chn_case.template_version,
                    revision_no=1,
                    payload_json=json.dumps({
                        "channel": "Synthetic NCRP Demo",
                        "reported_modus": "UPI Phishing (synthetic)",
                        "amount_inr": "25000.00",
                        "data_notice": "SYNTHETIC_DEMO — zero real citizen PII",
                    }),
                    status="SUBMITTED",
                    submitted_by="chn.io@demo.local",
                    created_by="chn.io@demo.local",
                )
            )
            db.commit()


# ---------------------------------------------------------------------------
# Request Schemas
# ---------------------------------------------------------------------------

class CreateTaskReq(BaseModel):
    station_id: str
    case_id: str | None = None
    title: str = Field(min_length=3, max_length=240)
    description: str = ""
    task_type: str = "INVESTIGATION"
    priority: str = "MEDIUM"
    assignee_username: str | None = None
    due_hours: int | None = 48


class UpdateTaskReq(BaseModel):
    status: str | None = None
    assignee_username: str | None = None


class EscalateTaskReq(BaseModel):
    reason: str = Field(min_length=3, max_length=400)


class CreateFormReq(BaseModel):
    form_type: str
    payload: dict = Field(default_factory=dict)


class UpdateFormReq(BaseModel):
    payload: dict


# ---------------------------------------------------------------------------
# Tasks & SLA Endpoints
# ---------------------------------------------------------------------------

@router.get("/station-tasks")
def list_tasks(
    station_id: str = Query(default=""),
    status_filter: str = Query(default="", alias="status"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sids, state_wide = _user_station_scope(db, user)
    stmt = select(StationTask).order_by(StationTask.created_at.desc())
    if station_id:
        if user.role != "ADMIN" and not state_wide and station_id not in sids:
            raise HTTPException(status_code=403, detail="STATION_ACCESS_DENIED")
        stmt = stmt.where(StationTask.station_id == station_id)
    elif user.role != "ADMIN" and not state_wide:
        if not sids:
            return {"count": 0, "tasks": []}
        stmt = stmt.where(StationTask.station_id.in_(list(sids)))
    if status_filter:
        stmt = stmt.where(StationTask.status == status_filter.upper())
    rows = db.execute(stmt).scalars().all()
    if user.role == "ADMIN":
        return {"count": len(rows), "tasks": [], "admin_note": "ADMIN sees counts only (§32.5)."}
    return {"count": len(rows), "tasks": [_task_dict(t) for t in rows]}


@router.post("/station-tasks")
def create_task(
    body: CreateTaskReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "PATROL_ANALYST", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    sid = body.station_id.strip().upper()
    sids, _ = _user_station_scope(db, user)
    if sid not in sids:
        raise HTTPException(status_code=403, detail=f"STATION_ACCESS_DENIED: Not assigned to {sid}.")
    case_ref = None
    if body.case_id:
        c = db.execute(select(CommonCase).where(CommonCase.case_id == body.case_id)).scalar_one_or_none()
        if not c or c.station_id != sid:
            raise HTTPException(status_code=400, detail="INVALID_CASE_FOR_STATION")
        case_ref = c.case_ref
    due = _utcnow() + timedelta(hours=body.due_hours) if body.due_hours is not None else None
    t = StationTask(
        station_id=sid,
        case_id=body.case_id,
        case_ref=case_ref,
        title=body.title.strip(),
        description=body.description.strip(),
        task_type=body.task_type.upper(),
        priority=body.priority.upper() if body.priority.upper() in ("LOW", "MEDIUM", "HIGH", "CRITICAL") else "MEDIUM",
        assignee_username=body.assignee_username,
        status="OPEN",
        due_at=due,
        created_by=user.username,
    )
    db.add(t)
    db.flush()
    _emit_notification(
        db,
        station_id=sid,
        severity="WARN" if t.priority in ("HIGH", "CRITICAL") else "INFO",
        category="TASK_ASSIGNED",
        title=f"New {t.priority} task: {t.title[:60]}",
        message=f"Assigned to {t.assignee_username or 'station queue'} ({t.task_type}).",
        ref_id=t.task_id,
    )
    db.commit()
    record_audit(
        db,
        module_name="CORE",
        action_type="TASK_CREATED",
        user_id=user.user_id,
        actor_role=user.role,
        case_ref=case_ref or sid,
        details={"task_id": t.task_id, "station_id": sid, "priority": t.priority},
    )
    return {"task": _task_dict(t)}


@router.patch("/station-tasks/{task_id}")
def update_task(
    task_id: str,
    body: UpdateTaskReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "PATROL_ANALYST", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    t = db.execute(select(StationTask).where(StationTask.task_id == task_id)).scalar_one_or_none()
    if not t:
        raise HTTPException(status_code=404, detail="TASK_NOT_FOUND")
    sids, _ = _user_station_scope(db, user)
    if t.station_id not in sids:
        raise HTTPException(status_code=403, detail="STATION_ACCESS_DENIED")
    if body.status:
        st = body.status.upper()
        if st not in ("OPEN", "IN_PROGRESS", "DONE", "ESCALATED"):
            raise HTTPException(status_code=400, detail="INVALID_TASK_STATUS")
        t.status = st
    if body.assignee_username is not None:
        t.assignee_username = body.assignee_username
    db.commit()
    record_audit(
        db,
        module_name="CORE",
        action_type="TASK_UPDATED",
        user_id=user.user_id,
        actor_role=user.role,
        case_ref=t.case_ref or t.station_id,
        details={"task_id": t.task_id, "status": t.status},
    )
    return {"task": _task_dict(t)}


@router.post("/station-tasks/{task_id}/escalate")
def escalate_task(
    task_id: str,
    body: EscalateTaskReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "PATROL_ANALYST", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    t = db.execute(select(StationTask).where(StationTask.task_id == task_id)).scalar_one_or_none()
    if not t:
        raise HTTPException(status_code=404, detail="TASK_NOT_FOUND")
    sids, _ = _user_station_scope(db, user)
    if t.station_id not in sids:
        raise HTTPException(status_code=403, detail="STATION_ACCESS_DENIED")
    t.status = "ESCALATED"
    t.escalated = True
    t.priority = "CRITICAL"
    _emit_notification(
        db,
        station_id=t.station_id,
        severity="CRITICAL",
        category="SLA_ESCALATION",
        title=f"ESCALATED: {t.title[:70]}",
        message=f"Reason: {body.reason.strip()} (by {user.username})",
        ref_id=t.task_id,
    )
    db.commit()
    record_audit(
        db,
        module_name="CORE",
        action_type="TASK_ESCALATED",
        user_id=user.user_id,
        actor_role=user.role,
        case_ref=t.case_ref or t.station_id,
        details={"task_id": t.task_id, "reason": body.reason.strip()},
    )
    return {"task": _task_dict(t)}


@router.post("/station-tasks/check-sla")
def run_sla_check(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    sids, state_wide = _user_station_scope(db, user)
    stmt = select(StationTask).where(StationTask.status != "DONE")
    if not state_wide and user.role != "ADMIN":
        if not sids:
            return {"overdue_found": 0, "alerts_emitted": 0}
        stmt = stmt.where(StationTask.station_id.in_(list(sids)))
    tasks = db.execute(stmt).scalars().all()
    overdue = 0
    emitted = 0
    for t in tasks:
        if _sla_status(t) == "OVERDUE":
            overdue += 1
            exists = db.execute(
                select(StationNotification).where(
                    StationNotification.ref_id == t.task_id,
                    StationNotification.category == "TASK_OVERDUE",
                )
            ).scalar_one_or_none()
            if not exists:
                _emit_notification(
                    db,
                    station_id=t.station_id,
                    severity="CRITICAL",
                    category="TASK_OVERDUE",
                    title=f"SLA Overdue: {t.title[:70]}",
                    message=f"Task passed due_at ({t.due_at.isoformat() if t.due_at else 'n/a'}). Supervisory attention required.",
                    ref_id=t.task_id,
                )
                emitted += 1
    db.commit()
    return {"overdue_found": overdue, "alerts_emitted": emitted}


# ---------------------------------------------------------------------------
# Notification Inbox Endpoints
# ---------------------------------------------------------------------------

@router.get("/notifications")
def list_notifications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    sids, state_wide = _user_station_scope(db, user)
    stmt = select(StationNotification).order_by(StationNotification.created_at.desc()).limit(100)
    if user.role != "ADMIN" and not state_wide:
        if not sids:
            return {"unread_count": 0, "notifications": []}
        stmt = stmt.where(StationNotification.station_id.in_(list(sids)))
    rows = db.execute(stmt).scalars().all()
    unread = sum(1 for n in rows if not n.is_read)
    return {"unread_count": unread, "notifications": [_notif_dict(n) for n in rows]}


@router.post("/notifications/{notif_id}/read")
def mark_notification_read(notif_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    n = db.execute(select(StationNotification).where(StationNotification.notif_id == notif_id)).scalar_one_or_none()
    if not n:
        raise HTTPException(status_code=404, detail="NOTIFICATION_NOT_FOUND")
    sids, state_wide = _user_station_scope(db, user)
    if user.role != "ADMIN" and not state_wide and n.station_id not in sids:
        raise HTTPException(status_code=403, detail="STATION_ACCESS_DENIED")
    n.is_read = True
    db.commit()
    return {"notification": _notif_dict(n)}


@router.post("/notifications/read-all")
def mark_all_notifications_read(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    sids, state_wide = _user_station_scope(db, user)
    stmt = select(StationNotification).where(StationNotification.is_read.is_(False))
    if user.role != "ADMIN" and not state_wide:
        if not sids:
            return {"marked": 0}
        stmt = stmt.where(StationNotification.station_id.in_(list(sids)))
    rows = db.execute(stmt).scalars().all()
    for n in rows:
        n.is_read = True
    db.commit()
    return {"marked": len(rows)}


# ---------------------------------------------------------------------------
# Versioned Standard Form Instances & Export (§32.4)
# ---------------------------------------------------------------------------

@router.get("/common-cases/{case_id}/forms")
def list_case_forms(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    rows = db.execute(
        select(CaseFormInstance).where(CaseFormInstance.case_id == case_id).order_by(CaseFormInstance.created_at.desc())
    ).scalars().all()
    return {"case_ref": c.case_ref, "pinned_template_version": c.template_version, "forms": [_form_dict(f) for f in rows]}


@router.post("/common-cases/{case_id}/forms")
def create_case_form(
    case_id: str,
    body: CreateFormReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "PATROL_ANALYST", "SUPERVISOR", "LEGAL_CELL")),
    db: Session = Depends(get_db),
):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    ftype = body.form_type.strip().upper()
    if ftype not in STANDARD_FORMS_13:
        raise HTTPException(status_code=400, detail=f"INVALID_FORM_TYPE: Must be one of {STANDARD_FORMS_13}")
    f = CaseFormInstance(
        case_id=c.case_id,
        case_ref=c.case_ref,
        station_id=c.station_id,
        form_type=ftype,
        template_id=c.template_id,
        template_version=c.template_version,  # Pinned permanently to case template version!
        revision_no=1,
        payload_json=json.dumps(body.payload),
        status="DRAFT",
        created_by=user.username,
    )
    db.add(f)
    db.commit()
    record_audit(
        db,
        module_name="CORE",
        action_type="FORM_INSTANCE_CREATED",
        user_id=user.user_id,
        actor_role=user.role,
        case_ref=c.case_ref,
        details={"form_id": f.form_id, "form_type": ftype, "template_version": f.template_version},
    )
    return {"form": _form_dict(f)}


@router.patch("/forms/{form_id}")
def update_form_draft(
    form_id: str,
    body: UpdateFormReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "PATROL_ANALYST", "SUPERVISOR", "LEGAL_CELL")),
    db: Session = Depends(get_db),
):
    f = db.execute(select(CaseFormInstance).where(CaseFormInstance.form_id == form_id)).scalar_one_or_none()
    if not f:
        raise HTTPException(status_code=404, detail="FORM_NOT_FOUND")
    c = db.execute(select(CommonCase).where(CommonCase.case_id == f.case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    if f.status == "APPROVED":
        raise HTTPException(status_code=409, detail="FORM_APPROVED_IMMUTABLE")
    f.payload_json = json.dumps(body.payload)
    f.revision_no += 1
    from app.core.governance import run_form_validation
    val = run_form_validation(db, f, "EDIT", user.username)
    db.commit()
    record_audit(
        db,
        module_name="CORE",
        action_type="FORM_INSTANCE_UPDATED",
        user_id=user.user_id,
        actor_role=user.role,
        case_ref=f.case_ref,
        details={"form_id": f.form_id, "revision_no": f.revision_no, "template_version": f.template_version, "validation": val["verdict"]},
    )
    return {"form": _form_dict(f), "validation": val}


@router.post("/forms/{form_id}/submit")
def submit_form(
    form_id: str,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "PATROL_ANALYST", "SUPERVISOR", "LEGAL_CELL")),
    db: Session = Depends(get_db),
):
    f = db.execute(select(CaseFormInstance).where(CaseFormInstance.form_id == form_id)).scalar_one_or_none()
    if not f:
        raise HTTPException(status_code=404, detail="FORM_NOT_FOUND")
    c = db.execute(select(CommonCase).where(CommonCase.case_id == f.case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    f.status = "SUBMITTED"
    f.submitted_by = user.username
    from app.core.governance import run_form_validation
    val = run_form_validation(db, f, "SUBMIT", user.username)
    _emit_notification(
        db,
        station_id=f.station_id,
        severity="INFO",
        category="FORM_SUBMITTED",
        title=f"Form awaiting approval: {f.form_type}",
        message=f"{f.case_ref} (tpl v{f.template_version}) submitted by {user.username}. Validation: {val['verdict']}.",
        ref_id=f.form_id,
    )
    db.commit()
    record_audit(
        db,
        module_name="CORE",
        action_type="FORM_SUBMITTED",
        user_id=user.user_id,
        actor_role=user.role,
        case_ref=f.case_ref,
        details={"form_id": f.form_id, "template_version": f.template_version, "validation": val["verdict"]},
    )
    return {"form": _form_dict(f), "validation": val}


@router.post("/forms/{form_id}/approve")
def approve_form(
    form_id: str,
    user: User = Depends(require_roles("SUPERVISOR", "LEGAL_CELL")),
    db: Session = Depends(get_db),
):
    f = db.execute(select(CaseFormInstance).where(CaseFormInstance.form_id == form_id)).scalar_one_or_none()
    if not f:
        raise HTTPException(status_code=404, detail="FORM_NOT_FOUND")
    c = db.execute(select(CommonCase).where(CommonCase.case_id == f.case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    if f.status != "SUBMITTED":
        raise HTTPException(status_code=409, detail="FORM_NOT_SUBMITTED")
    if f.submitted_by and f.submitted_by == user.username:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="SELF_APPROVAL_FORBIDDEN: Submitter cannot approve their own form (two-person rule).",
        )
    from app.core.governance import run_form_validation
    val = run_form_validation(db, f, "APPROVE", user.username)
    if val["verdict"] == "BLOCK":
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"VALIDATION_BLOCKED: Fix issues before approval ({val['issues']}).",
        )
    f.status = "APPROVED"
    f.approved_by = user.username
    db.commit()
    record_audit(
        db,
        module_name="CORE",
        action_type="FORM_APPROVED",
        user_id=user.user_id,
        actor_role=user.role,
        case_ref=f.case_ref,
        details={"form_id": f.form_id, "template_version": f.template_version, "approved_by": user.username, "validation": val["verdict"]},
    )
    return {"form": _form_dict(f), "validation": val}


def _mask_pii(text: str) -> str:
    """FR-CASE-09 / FR-REP-05 deterministic identifier redaction."""
    import re
    out = re.sub(r"(\+?\d[\d\s-]{6,})(\d{4})", r"[REDACTED-PHONE-\2]", text)
    out = re.sub(r"([a-zA-Z0-9._-]+)(@[a-zA-Z0-9.-]+)", r"[REDACTED-ID]\2", out)
    out = re.sub(r"\b(\d{6,})(\d{4})\b", r"[REDACTED-ACCT-\2]", out)
    return out


@router.get("/forms/{form_id}/export")
def export_form(
    form_id: str,
    fmt: str = Query(default="pdf"),
    redacted: bool = Query(default=False),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    f = db.execute(select(CaseFormInstance).where(CaseFormInstance.form_id == form_id)).scalar_one_or_none()
    if not f:
        raise HTTPException(status_code=404, detail="FORM_NOT_FOUND")
    c = db.execute(select(CommonCase).where(CommonCase.case_id == f.case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)

    payload = json.loads(f.payload_json or "{}")
    title = f"TN Police Form{' [REDACTED]' if redacted else ''} — {f.form_type} ({f.case_ref})"
    rows_txt = [_mask_pii(f"{k}: {v}") if redacted else f"{k}: {v}" for k, v in payload.items()]
    paras = [
        f"Mode: {'REDACTED COPY (FR-REP-05)' if redacted else 'FULL INTERNAL COPY'}",
        f"Case Ref: {f.case_ref} | Station ID: {f.station_id} | Data Origin: {c.data_origin}",
        f"Template: {f.template_id} | Pinned Historical Version: v{f.template_version} | Revision: #{f.revision_no}",
        f"Status: {f.status} | Submitted By: {f.submitted_by or '—'} | Approved By: {f.approved_by or '—'}",
        "--- Form Contents ---",
        *rows_txt,
        "--- Disclaimer ---",
        load_disclaimers().get("global_en", "AI decision-support only; human officer retains final authority."),
    ]
    if fmt.lower() == "docx":
        raw = build_docx_bytes(title, paras)
        media = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        ext = "docx"
    else:
        raw = build_pdf_bytes(title, paras)
        media = "application/pdf"
        ext = "pdf"
    digest = sha256_bytes(raw)
    f.last_export_sha256 = digest
    db.commit()
    record_audit(
        db,
        module_name="CORE",
        action_type="FORM_EXPORTED",
        user_id=user.user_id,
        actor_role=user.role,
        case_ref=f.case_ref,
        artifact_sha256=digest,
        details={"form_id": f.form_id, "format": ext, "template_version": f.template_version, "redacted": redacted},
    )
    suffix = "_REDACTED" if redacted else ""
    return Response(
        content=raw,
        media_type=media,
        headers={
            "Content-Disposition": f'attachment; filename="{f.case_ref}_{f.form_type}_v{f.template_version}{suffix}.{ext}"',
            "X-Artifact-SHA256": digest,
            "X-Template-Version": f.template_version,
            "X-Redacted": "true" if redacted else "false",
        },
    )


# ---------------------------------------------------------------------------
# Station Metrics Dashboard (§32.6 & §33.4)
# ---------------------------------------------------------------------------

@router.get("/stations/metrics")
def get_station_metrics(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    sids, state_wide = _user_station_scope(db, user)
    if state_wide or user.role == "ADMIN":
        stations = db.execute(select(Station).order_by(Station.station_id)).scalars().all()
    elif sids:
        stations = db.execute(select(Station).where(Station.station_id.in_(list(sids))).order_by(Station.station_id)).scalars().all()
    else:
        stations = []

    metrics = []
    for s in stations:
        scases = db.execute(select(CommonCase).where(CommonCase.station_id == s.station_id)).scalars().all()
        stasks = db.execute(select(StationTask).where(StationTask.station_id == s.station_id)).scalars().all()
        sforms = db.execute(select(CaseFormInstance).where(CaseFormInstance.station_id == s.station_id)).scalars().all()
        snotifs = db.execute(select(StationNotification).where(StationNotification.station_id == s.station_id)).scalars().all()
        stages: dict[str, int] = {}
        for c in scases:
            stages[c.current_stage] = stages.get(c.current_stage, 0) + 1
        metrics.append({
            "station_id": s.station_id,
            "station_name": s.station_name,
            "district": s.district,
            "data_origin": s.data_origin,
            "verification_status": s.verification_status,
            "template_version_provisioned": s.provisioned_template_version,
            "cases_total": len(scases),
            "cases_open": sum(1 for c in scases if c.status != "CLOSED"),
            "cases_closed": sum(1 for c in scases if c.status == "CLOSED"),
            "stages_breakdown": stages,
            "tasks_total": len(stasks),
            "tasks_open": sum(1 for t in stasks if t.status != "DONE"),
            "tasks_overdue": sum(1 for t in stasks if _sla_status(t) == "OVERDUE"),
            "tasks_escalated": sum(1 for t in stasks if t.escalated),
            "tasks_done": sum(1 for t in stasks if t.status == "DONE"),
            "forms_total": len(sforms),
            "forms_draft": sum(1 for f in sforms if f.status == "DRAFT"),
            "forms_submitted": sum(1 for f in sforms if f.status == "SUBMITTED"),
            "forms_approved": sum(1 for f in sforms if f.status == "APPROVED"),
            "notifications_unread": sum(1 for n in snotifs if not n.is_read),
            "critical_alerts": sum(1 for n in snotifs if not n.is_read and n.severity == "CRITICAL"),
        })
    return {
        "state_code": "TN",
        "scope_mode": "METADATA_ONLY_ADMIN" if user.role == "ADMIN" else ("STATE_WIDE" if state_wide else "STATION_SCOPED"),
        "stations": metrics,
    }
