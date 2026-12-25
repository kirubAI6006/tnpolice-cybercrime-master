"""SH-FLAGS: Approval-gated Feature Flag Service. All legal/platform/security flags default OFF (R4)."""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import Boolean, DateTime, String, Text, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.core.audit import record_audit
from app.core.auth import get_current_user, require_roles
from app.core.db import Base, get_db
from app.core.models import User

router = APIRouter(prefix="/api/core/flags", tags=["feature-flags"])


def _now() -> datetime:
    return datetime.now(timezone.utc)


class FeatureFlag(Base):
    __tablename__ = "core_feature_flags"

    flag_key: Mapped[str] = mapped_column(String(80), primary_key=True)
    enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    hard_locked_off: Mapped[bool] = mapped_column(Boolean, default=False)
    category: Mapped[str] = mapped_column(String(32), default="GOVERNANCE")
    description: Mapped[str] = mapped_column(Text, default="")
    decision_dep: Mapped[str] = mapped_column(String(64), default="")
    approval_ref: Mapped[str | None] = mapped_column(String(128), nullable=True)
    changed_by: Mapped[str | None] = mapped_column(String(128), nullable=True)
    changed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


DEFAULT_FLAGS: list[tuple[str, str, str, str, bool]] = [
    ("M3_REAL_ENGAGEMENT", "M3", "Allow real external engagements on authorised accounts", "TN-D6", False),
    ("M3_TELEGRAM_CONNECTOR", "M3", "Enable live Telegram Bot API connector", "TN-D6", False),
    ("M3_WHATSAPP_CONNECTOR", "M3", "Enable Meta WhatsApp Cloud API connector (24h window)", "TN-D6", False),
    ("M3_META_CONNECTORS", "M3", "Enable Meta Instagram/Messenger connectors", "TN-D6", False),
    ("M3_X_CONNECTOR", "M3", "Enable X API v2 DM connector", "TN-D6", False),
    ("M1_EXTERNAL_ENRICHMENT", "M1", "Allow external WHOIS/RDAP/DNS/threat feed egress", "TN-D1", False),
    ("M1_PLAYWRIGHT_CAPTURE", "M1", "Enable sandboxed Playwright capture worker egress", "TN-D4", False),
    ("M4_MAP_TILES", "M4", "Enable external map tile loading (offline vector only when OFF)", "R11", False),
    ("M4_GEOLOCATION", "M4", "Enable external IP geolocation lookup", "R11", False),
    ("NATIONAL_I4C_NCRP_API", "NATIONAL", "Live I4C NCRP complaint API route", "TN-D1", False),
    ("NATIONAL_SAMANVAYA_API", "NATIONAL", "Live I4C Samanvaya MIS interface", "TN-D1", False),
    ("NATIONAL_SUSPECT_REGISTRY_API", "NATIONAL", "Live I4C Suspect Registry lookup (lead only)", "TN-D1", False),
    ("NATIONAL_CFCFRMS_API", "NATIONAL", "Live I4C CFCFRMS financial freeze/complaint API", "TN-D1", False),
    ("CRYPTO_PUBLIC_CHAIN", "CRYPTO", "Public blockchain tracing (NOT BUILT — BLOCKED pending D-2 decision)", "D-2/H10", True),
    ("MAP_TILES", "MAP", "External map tiles (disabled; offline vector only when OFF)", "Stage-0", False),
    ("EXTERNAL_GEOLOCATION", "MAP", "External IP geolocation lookup (disabled by default)", "Stage-0", False),
    ("DIRECT_BANK_API", "INTEGRATION", "Direct bank electronic hold interface (default OFF; file import only)", "D-10/H2", False),
    ("DIRECT_TELECOM_API", "INTEGRATION", "Direct telecom CDR/CAF interface (default OFF; file import only)", "D-10/H2", False),
    ("CLOUD_MODEL", "SECURITY", "PERMANENTLY BLOCKED: External cloud LLM prohibited (NC-1/Stage-0)", "P-01/NC-1", True),
    ("EXTERNAL_CLOUD_LLM", "SECURITY", "PERMANENTLY BLOCKED: External cloud LLM APIs prohibited (NC-1/R11)", "P-01/NC-1", True),
]


def seed_feature_flags(db: Session) -> None:
    for key, cat, desc, dep, locked in DEFAULT_FLAGS:
        if not db.execute(select(FeatureFlag).where(FeatureFlag.flag_key == key)).scalar_one_or_none():
            db.add(
                FeatureFlag(
                    flag_key=key,
                    enabled=False,  # R4 / T0-4: Every flag defaults OFF
                    hard_locked_off=locked,
                    category=cat,
                    description=desc,
                    decision_dep=dep,
                )
            )
    db.commit()


def is_flag_enabled(db: Session, flag_key: str) -> bool:
    row = db.execute(select(FeatureFlag).where(FeatureFlag.flag_key == flag_key)).scalar_one_or_none()
    return bool(row and row.enabled and not row.hard_locked_off)


class ToggleFlagReq(BaseModel):
    enabled: bool
    approval_ref: str = Field(default="", max_length=128)


@router.get("")
def list_flags(_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.execute(select(FeatureFlag).order_by(FeatureFlag.category.asc(), FeatureFlag.flag_key.asc())).scalars().all()
    return {
        "flags": [
            {
                "flag_key": r.flag_key,
                "enabled": r.enabled,
                "hard_locked_off": r.hard_locked_off,
                "category": r.category,
                "description": r.description,
                "decision_dep": r.decision_dep,
                "approval_ref": r.approval_ref,
                "changed_by": r.changed_by,
                "changed_at": r.changed_at.isoformat() if r.changed_at else "",
            }
            for r in rows
        ],
        "note": "R4: All legal, platform, and security-dependent flags default OFF and require written approval_ref to enable.",
    }


@router.post("/{flag_key}")
def update_flag(
    flag_key: str,
    body: ToggleFlagReq,
    user: User = Depends(require_roles("ADMIN", "SUPERVISOR", "APPROVING_AUTHORITY")),
    db: Session = Depends(get_db),
):
    row = db.execute(select(FeatureFlag).where(FeatureFlag.flag_key == flag_key)).scalar_one_or_none()
    if not row:
        raise HTTPException(status_code=404, detail="FLAG_NOT_FOUND")
    if body.enabled and row.hard_locked_off:
        raise HTTPException(status_code=403, detail="FLAG_HARD_LOCKED_OFF: Prohibited by NC-1/R11.")
    if body.enabled and len(body.approval_ref.strip()) < 3:
        raise HTTPException(status_code=400, detail="APPROVAL_REF_REQUIRED: Written approval reference mandatory to enable flag (R4).")
    row.enabled = body.enabled
    row.approval_ref = body.approval_ref.strip() if body.enabled else None
    row.changed_by = user.username
    row.changed_at = _now()
    db.commit()
    record_audit(
        db,
        module_name="CORE",
        action_type="FEATURE_FLAG_CHANGED",
        user_id=user.user_id,
        actor_role=user.role,
        details={"flag_key": flag_key, "enabled": body.enabled, "approval_ref": row.approval_ref},
    )
    return {"flag_key": row.flag_key, "enabled": row.enabled, "approval_ref": row.approval_ref}
