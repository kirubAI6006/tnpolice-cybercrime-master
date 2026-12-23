"""Shared Core REST router: Auth, Health, Dashboard, Cross-Module IOC Search, Audit, Users, Config."""
from __future__ import annotations

import csv
import io
import json
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.audit import record_audit, verify_audit_chain
from app.core.auth import (
    ALL_ROLES,
    create_session_token,
    get_current_context,
    get_current_user,
    hash_password,
    require_roles,
    verify_password,
)
from app.core.config import (
    APP_VERSION,
    DEV_SQLITE_TEST_MODE,
    INACTIVITY_LOCK_MINUTES,
    LOOPBACK_HOSTS,
    ZONE_MODE,
)
from app.core.db import get_db, is_sqlite
from app.core.evidence import load_disclaimers
from app.core.llm_gateway import check_ollama_status
from app.core.models import AIModelRegistry, AuditLog, IndicatorIndex, User, UserSession
from app.core.rules import load_rule_yaml

router = APIRouter(prefix="/api/core", tags=["core"])


class LoginRequest(BaseModel):
    username: str
    password: str
    client_surface: str = "WEB"


class UnlockRequest(BaseModel):
    password: str


class CreateUserRequest(BaseModel):
    username: str = Field(min_length=3, max_length=128)
    full_name: str = Field(min_length=2, max_length=150)
    password: str = Field(min_length=8)
    role: str
    badge_number: str | None = None
    station_name: str | None = None
    district: str | None = None
    preferred_lang: str = "en"


class UpdateUserRequest(BaseModel):
    full_name: str | None = None
    is_active: bool | None = None
    preferred_lang: str | None = None


def _user_dict(u: User) -> dict:
    return {
        "user_id": u.user_id,
        "username": u.username,
        "full_name": u.full_name,
        "role": u.role,
        "badge_number": u.badge_number,
        "station_name": u.station_name,
        "district": u.district,
        "preferred_lang": u.preferred_lang,
        "is_active": u.is_active,
    }


@router.get("/health")
def health(request: Request, db: Session = Depends(get_db)):
    host = request.client.host if request.client else ""
    is_loopback = host in LOOPBACK_HOSTS
    return {
        "status": "ok",
        "version": APP_VERSION,
        "zone_mode": ZONE_MODE,
        "db_dialect": "sqlite_dev_test" if is_sqlite else "postgresql",
        "dev_sqlite_test_mode": DEV_SQLITE_TEST_MODE,
        "is_loopback_client": is_loopback,
        "inactivity_lock_minutes": INACTIVITY_LOCK_MINUTES,
        "ollama": check_ollama_status(),
        "disclaimers": load_disclaimers(),
    }


@router.post("/auth/login")
def login(body: LoginRequest, request: Request, db: Session = Depends(get_db)):
    user = db.execute(select(User).where(User.username == body.username.strip().lower())).scalar_one_or_none()
    if not user or not user.is_active or not verify_password(body.password, user.password_hash):
        record_audit(
            db,
            module_name="CORE",
            action_type="LOGIN_FAILED",
            client_surface=body.client_surface,
            workstation_name=request.client.host if request.client else "unknown",
            details={"username": body.username},
        )
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="INVALID_CREDENTIALS")
    token, sess = create_session_token(
        db,
        user,
        client_surface=body.client_surface.upper(),
        workstation_name=request.client.host if request.client else "local",
    )
    record_audit(
        db,
        module_name="CORE",
        action_type="LOGIN_SUCCESS",
        user_id=user.user_id,
        actor_role=user.role,
        client_surface=sess.client_surface,
        workstation_name=sess.workstation_name,
        details={"username": user.username},
    )
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": _user_dict(user),
        "session_id": sess.session_id,
        "is_screen_locked": sess.is_screen_locked,
    }


@router.post("/auth/lock")
def lock_session(ctx: tuple[User, UserSession, str] = Depends(get_current_context), db: Session = Depends(get_db)):
    user, sess, surface = ctx
    sess.is_screen_locked = True
    db.commit()
    record_audit(db, module_name="CORE", action_type="SESSION_LOCKED", user_id=user.user_id, actor_role=user.role, client_surface=surface)
    return {"is_screen_locked": True}


@router.post("/auth/unlock")
def unlock_session(body: UnlockRequest, ctx: tuple[User, UserSession, str] = Depends(get_current_context), db: Session = Depends(get_db)):
    user, sess, surface = ctx
    if not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="INVALID_PASSWORD")
    sess.is_screen_locked = False
    sess.last_activity_at = datetime.now(timezone.utc)
    db.commit()
    record_audit(db, module_name="CORE", action_type="SESSION_UNLOCKED", user_id=user.user_id, actor_role=user.role, client_surface=surface)
    return {"is_screen_locked": False}


@router.post("/auth/logout")
def logout(ctx: tuple[User, UserSession, str] = Depends(get_current_context), db: Session = Depends(get_db)):
    user, sess, surface = ctx
    sess.revoked_at = datetime.now(timezone.utc)
    db.commit()
    record_audit(db, module_name="CORE", action_type="LOGOUT", user_id=user.user_id, actor_role=user.role, client_surface=surface)
    return {"logged_out": True}


@router.get("/auth/me")
def me(request: Request, ctx: tuple[User, UserSession, str] = Depends(get_current_context)):
    user, sess, _ = ctx
    return {
        "user": _user_dict(user),
        "is_screen_locked": sess.is_screen_locked,
        "client_surface": sess.client_surface,
        "is_loopback_client": (request.client.host if request.client else "") in LOOPBACK_HOSTS,
    }


@router.get("/dashboard/summary")
def dashboard_summary(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    from app.modules.patrol.models import PatrolComplaint, PatrolDomain, PatrolMonitorAlert, PatrolNotice
    from app.modules.honeypot.models import HoneypotConversation, HoneypotCorrelation, HoneypotConnector

    p1_complaints = db.scalar(select(func.count(PatrolComplaint.id))) or 0
    p1_pending_verify = db.scalar(
        select(func.count(PatrolDomain.id)).where(PatrolDomain.human_status == "PENDING_VERIFICATION")
    ) or 0
    p1_high_critical = db.scalar(
        select(func.count(PatrolDomain.id)).where(PatrolDomain.risk_level.in_(["HIGH", "CRITICAL"]))
    ) or 0
    p1_notices = db.scalar(select(func.count(PatrolNotice.id))) or 0
    p1_alerts = db.scalar(select(func.count(PatrolMonitorAlert.id))) or 0

    p3_active = db.scalar(
        select(func.count(HoneypotConversation.id)).where(HoneypotConversation.status.in_(["ACTIVE", "AWAITING_APPROVAL"]))
    ) or 0
    p3_pending_corr = db.scalar(
        select(func.count(HoneypotCorrelation.id)).where(HoneypotCorrelation.human_status == "PENDING")
    ) or 0
    p3_connectors = db.execute(select(HoneypotConnector)).scalars().all()
    audit_count = db.scalar(select(func.count(AuditLog.log_id))) or 0
    ioc_count = db.scalar(select(func.count(IndicatorIndex.index_id))) or 0

    chain = verify_audit_chain(db)

    alerts = []
    for a in db.execute(select(PatrolMonitorAlert).order_by(PatrolMonitorAlert.created_at.desc()).limit(5)).scalars():
        alerts.append({
            "id": a.id,
            "module": "PATROL",
            "severity": a.severity,
            "title": f"{a.domain_fqdn}: {a.change_type}",
            "summary": a.summary,
            "created_at": a.created_at.isoformat() if a.created_at else "",
        })
    for c in db.execute(
        select(HoneypotConversation)
        .where(HoneypotConversation.status.in_(["AWAITING_APPROVAL", "PAUSED"]))
        .order_by(HoneypotConversation.updated_at.desc())
        .limit(5)
    ).scalars():
        alerts.append({
            "id": c.id,
            "module": "HONEYPOT",
            "severity": "HIGH" if c.status == "AWAITING_APPROVAL" else "MEDIUM",
            "title": f"{c.platform} · {c.counterparty_handle}",
            "summary": f"Conversation status: {c.status}",
            "created_at": c.updated_at.isoformat() if c.updated_at else "",
        })

    return {
        "role": user.role,
        "zone_mode": ZONE_MODE,
        "kpis": {
            "p1_complaints": p1_complaints,
            "p1_pending_verify": p1_pending_verify,
            "p1_high_critical": p1_high_critical,
            "p1_notices": p1_notices,
            "p1_alerts": p1_alerts,
            "p3_active_conversations": p3_active,
            "p3_pending_correlations": p3_pending_corr,
            "cross_module_iocs": ioc_count,
            "audit_events": audit_count,
            "audit_chain_valid": chain["valid"],
        },
        "connectors_summary": [
            {"platform": cn.platform, "status": cn.status, "reason": cn.status_reason} for cn in p3_connectors
        ],
        "priority_alerts": alerts,
        "p2_zone_status": "AIR_GAPPED_LOOPBACK_ONLY",
        "disclaimer": load_disclaimers()["global_en"],
    }


@router.get("/indicators/search")
def search_indicators(
    q: str = Query(default="", max_length=200),
    indicator_type: str = Query(default=""),
    user: User = Depends(require_roles("PATROL_ANALYST", "INVESTIGATING_OFFICER", "SUPERVISOR", "LEGAL_CELL")),
    db: Session = Depends(get_db),
):
    stmt = select(IndicatorIndex).order_by(IndicatorIndex.last_seen_at.desc())
    if indicator_type:
        stmt = stmt.where(IndicatorIndex.indicator_type == indicator_type.upper())
    term = q.strip().lower()
    if term:
        stmt = stmt.where(IndicatorIndex.normalized_value.contains(term))
    rows = db.execute(stmt.limit(100)).scalars().all()
    # Filter P2 raw indicators out if caller is not INVESTIGATING_OFFICER
    results = []
    grouped: dict[str, set[str]] = {}
    for r in rows:
        if r.source_module == "INVESTIGATE" and user.role != "INVESTIGATING_OFFICER":
            continue
        grouped.setdefault(f"{r.indicator_type}:{r.normalized_value}", set()).add(r.source_module)
        results.append({
            "index_id": r.index_id,
            "indicator_type": r.indicator_type,
            "normalized_value": r.normalized_value,
            "source_module": r.source_module,
            "source_case_ref": r.source_case_ref,
            "source_record_id": r.source_record_id,
            "source_citation": r.source_citation,
            "last_seen_at": r.last_seen_at.isoformat() if r.last_seen_at else "",
        })
    for item in results:
        mods = sorted(grouped.get(f"{item['indicator_type']}:{item['normalized_value']}", set()))
        item["linked_modules"] = mods
        item["is_cross_module"] = len(mods) > 1
    if len(results) >= 20:
        record_audit(
            db, module_name="CORE", action_type="BULK_ACCESS_ALERT",
            user_id=user.user_id, actor_role=user.role,
            details={"endpoint": "indicators/search", "query": q[:60], "returned_rows": len(results)},
        )
    return {"query": q, "count": len(results), "results": results}


@router.get("/audit")
def list_audit(
    module: str = Query(default=""),
    limit: int = Query(default=100, ge=1, le=500),
    _user: User = Depends(require_roles("ADMIN", "SUPERVISOR", "LEGAL_CELL")),
    db: Session = Depends(get_db),
):
    stmt = select(AuditLog).order_by(AuditLog.log_id.desc()).limit(limit)
    if module:
        stmt = stmt.where(AuditLog.module_name == module.upper())
    rows = db.execute(stmt).scalars().all()
    return {
        "count": len(rows),
        "chain": verify_audit_chain(db),
        "events": [
            {
                "log_id": r.log_id,
                "event_timestamp": r.event_timestamp,
                "user_id": r.user_id,
                "actor_role": r.actor_role,
                "client_surface": r.client_surface,
                "module_name": r.module_name,
                "action_type": r.action_type,
                "case_ref": r.case_ref,
                "artifact_sha256": r.artifact_sha256,
                "model_version_tag": r.model_version_tag,
                "details": json.loads(r.details_json or "{}"),
                "prev_hash": r.prev_hash,
                "entry_hash": r.entry_hash,
            }
            for r in rows
        ],
    }


@router.get("/audit/verify")
def verify_audit(_user: User = Depends(require_roles("ADMIN", "SUPERVISOR", "LEGAL_CELL")), db: Session = Depends(get_db)):
    return verify_audit_chain(db)


@router.get("/audit/export")
def export_audit_csv(user: User = Depends(require_roles("ADMIN")), db: Session = Depends(get_db)):
    rows = db.execute(select(AuditLog).order_by(AuditLog.log_id.asc())).scalars().all()
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["log_id", "event_timestamp", "actor_role", "surface", "module", "action", "case_ref", "sha256", "prev_hash", "entry_hash"])
    for r in rows:
        w.writerow([r.log_id, r.event_timestamp, r.actor_role, r.client_surface, r.module_name, r.action_type, r.case_ref, r.artifact_sha256, r.prev_hash, r.entry_hash])
    record_audit(db, module_name="CORE", action_type="AUDIT_EXPORTED", user_id=user.user_id, actor_role=user.role, details={"rows": len(rows)})
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="tnciip_audit_export.csv"'},
    )


@router.get("/users")
def list_users(_user: User = Depends(require_roles("ADMIN")), db: Session = Depends(get_db)):
    return {"users": [_user_dict(u) for u in db.execute(select(User).order_by(User.created_at.asc())).scalars()]}


@router.post("/users")
def create_user(body: CreateUserRequest, admin: User = Depends(require_roles("ADMIN")), db: Session = Depends(get_db)):
    if body.role not in ALL_ROLES:
        raise HTTPException(status_code=400, detail="INVALID_ROLE")
    uname = body.username.strip().lower()
    if db.execute(select(User).where(User.username == uname)).scalar_one_or_none():
        raise HTTPException(status_code=409, detail="USERNAME_EXISTS")
    u = User(
        username=uname,
        full_name=body.full_name.strip(),
        password_hash=hash_password(body.password),
        role=body.role,
        badge_number=body.badge_number,
        station_name=body.station_name,
        district=body.district,
        preferred_lang=body.preferred_lang if body.preferred_lang in ("en", "ta") else "en",
    )
    db.add(u)
    db.commit()
    db.refresh(u)
    record_audit(db, module_name="CORE", action_type="USER_CREATED", user_id=admin.user_id, actor_role=admin.role, details={"new_user": uname, "role": body.role})
    return _user_dict(u)


@router.patch("/users/{user_id}")
def update_user(user_id: str, body: UpdateUserRequest, admin: User = Depends(require_roles("ADMIN")), db: Session = Depends(get_db)):
    u = db.execute(select(User).where(User.user_id == user_id)).scalar_one_or_none()
    if not u:
        raise HTTPException(status_code=404, detail="USER_NOT_FOUND")
    if body.full_name is not None:
        u.full_name = body.full_name.strip()
    if body.is_active is not None:
        u.is_active = body.is_active
    if body.preferred_lang in ("en", "ta"):
        u.preferred_lang = body.preferred_lang
    db.commit()
    record_audit(db, module_name="CORE", action_type="USER_UPDATED", user_id=admin.user_id, actor_role=admin.role, details={"target_user_id": user_id})
    return _user_dict(u)


@router.get("/config/rules")
def get_rules(_user: User = Depends(require_roles("ADMIN", "SUPERVISOR", "LEGAL_CELL", "PATROL_ANALYST"))):
    return {
        "version": load_rule_yaml("VERSION.yaml"),
        "website_risk": load_rule_yaml("website_risk_v1.yaml"),
        "payment_risk": load_rule_yaml("payment_risk_v1.yaml"),
        "fraud_categories": load_rule_yaml("fraud_categories.yaml"),
    }


@router.get("/models")
def list_models(_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.execute(select(AIModelRegistry)).scalars().all()
    return {
        "runtime": check_ollama_status(),
        "models": [
            {
                "model_id": m.model_id,
                "model_name": m.model_name,
                "model_version": m.model_version,
                "license_name": m.license_name,
                "weights_sha256": m.weights_sha256,
                "supported_langs": m.supported_langs.split(","),
                "is_active": m.is_active,
            }
            for m in rows
        ],
    }


class MfaVerifyReq(BaseModel):
    otp_code: str


@router.post("/auth/mfa-verify")
def verify_mfa_stepup(
    body: MfaVerifyReq,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """FR-AUTH-02: Privileged MFA/TOTP step-up stub (DEMO_MFA_STUB — replace w/ real TOTP secret in pilot)."""
    code = body.otp_code.strip()
    if code != "123456":
        raise HTTPException(status_code=403, detail="INVALID_MFA_CODE: Demo step-up expects 123456.")
    record_audit(
        db,
        module_name="CORE",
        action_type="MFA_STEPUP_VERIFIED",
        user_id=user.user_id,
        actor_role=user.role,
        details={"mode": "DEMO_MFA_STUB"},
    )
    return {"verified": True, "mode": "DEMO_MFA_STUB", "user": user.username}


@router.get("/metrics")
def system_metrics(
    fmt: str = Query(default="prom", alias="format"),
    db: Session = Depends(get_db),
):
    """Observability endpoint (§03.9): Prometheus exposition or JSON snapshot incl. UTC clock metadata."""
    from fastapi.responses import PlainTextResponse
    from app.core.custody import CaseLegalHold, CustodyTransferEvent, EvidenceDevice
    now_utc = datetime.now(timezone.utc)
    audit_total = len(db.execute(select(AuditLog.log_id)).scalars().all())
    denied_total = len(
        db.execute(select(AuditLog.log_id).where(AuditLog.action_type.contains("DENIED") | AuditLog.action_type.contains("BLOCK") | AuditLog.action_type.contains("BULK_ACCESS"))).scalars().all()
    )
    active_users = len(db.execute(select(User.user_id).where(User.is_active == True)).scalars().all())  # noqa: E712
    devices_total = len(db.execute(select(EvidenceDevice.device_id)).scalars().all())
    custody_events = len(db.execute(select(CustodyTransferEvent.event_id)).scalars().all())
    holds_active = len(db.execute(select(CaseLegalHold.case_id).where(CaseLegalHold.legal_hold == True)).scalars().all())  # noqa: E712
    if fmt == "json":
        return {
            "app_version": APP_VERSION,
            "zone_mode": ZONE_MODE,
            "dev_sqlite_test_mode": DEV_SQLITE_TEST_MODE,
            "clock_utc": now_utc.isoformat(),
            "clock_source": "SYSTEM_UTC_LOCAL",
            "audit_events_total": audit_total,
            "security_alerts_total": denied_total,
            "active_users": active_users,
            "registered_devices": devices_total,
            "custody_events_total": custody_events,
            "active_legal_holds": holds_active,
        }
    lines = [
        "# HELP tnciip_audit_events_total Total append-only audit events recorded.",
        "# TYPE tnciip_audit_events_total counter",
        f"tnciip_audit_events_total {audit_total}",
        "# HELP tnciip_security_alerts_total Denied, blocked, or bulk-access anomaly audit events.",
        "# TYPE tnciip_security_alerts_total counter",
        f"tnciip_security_alerts_total {denied_total}",
        "# HELP tnciip_active_users Active user accounts.",
        "# TYPE tnciip_active_users gauge",
        f"tnciip_active_users {active_users}",
        "# HELP tnciip_registered_devices Seized/exhibit devices registered in custody log.",
        "# TYPE tnciip_registered_devices gauge",
        f"tnciip_registered_devices {devices_total}",
        "# HELP tnciip_custody_events_total Append-only chain-of-custody transfer events.",
        "# TYPE tnciip_custody_events_total counter",
        f"tnciip_custody_events_total {custody_events}",
        "# HELP tnciip_active_legal_holds Cases protected under active legal hold.",
        "# TYPE tnciip_active_legal_holds gauge",
        f"tnciip_active_legal_holds {holds_active}",
    ]
    return PlainTextResponse("\n".join(lines) + "\n", media_type="text/plain; version=0.0.4")
