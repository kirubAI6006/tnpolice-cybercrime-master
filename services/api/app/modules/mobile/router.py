"""MB: Mobile Companion API — approvals, IDs-only alerts, emergency stop. Zero M2/M4 case data (R9)."""
from __future__ import annotations

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.audit import record_audit
from app.core.auth import get_current_user, require_roles
from app.core.db import get_db
from app.core.models import User
from app.modules.honeypot.models import HoneypotConversation
from app.modules.patrol.models import PatrolDomain

router = APIRouter(prefix="/api/mb", tags=["mobile-companion"])


class EmergencyStopReq(BaseModel):
    reason: str = "Mobile emergency stop triggered"


@router.get("/alerts")
def mobile_ids_only_alerts(_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """R9: Push/alert payload carries opaque IDs & severity ONLY — ZERO case content, names, phones, or UPIs."""
    alerts = []
    for d in db.execute(select(PatrolDomain).where(PatrolDomain.human_status == "PENDING_VERIFICATION").limit(10)).scalars():
        alerts.append({"id": d.id, "module": "M1", "type": "APPROVAL_PENDING", "severity": d.risk_level})
    for cv in db.execute(select(HoneypotConversation).where(HoneypotConversation.status.in_(["ACTIVE", "AWAITING_APPROVAL"])).limit(10)).scalars():
        alerts.append({"id": cv.id, "module": "M3", "type": f"ENG_{cv.status}", "severity": "HIGH"})
    return {
        "alerts": alerts,
        "privacy_policy": "IDs-only payload (R9): zero case content, suspect identifiers, or P2 data.",
    }


@router.post("/emergency-stop/{conv_id}")
def mobile_emergency_stop(
    conv_id: str,
    body: EmergencyStopReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR", "APPROVING_AUTHORITY")),
    db: Session = Depends(get_db),
):
    cv = db.execute(select(HoneypotConversation).where(HoneypotConversation.id == conv_id)).scalar_one_or_none()
    if not cv:
        return {"ok": False, "error": "NOT_FOUND"}
    cv.status = "PAUSED"
    cv.kill_switch_active = True
    db.commit()
    record_audit(db, module_name="MOBILE", action_type="EMERGENCY_STOP", user_id=user.user_id, actor_role=user.role, client_surface="MOBILE", case_ref=conv_id, details={"reason": body.reason})
    return {"ok": True, "conversation_id": conv_id, "kill_switch_active": True}
