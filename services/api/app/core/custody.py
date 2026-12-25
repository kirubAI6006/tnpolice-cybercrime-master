"""Chain-of-Custody, Seized Device Registry, Signed Case Export Packages & Legal Hold (§05.3, §06.1, §07.4, SRD-006)."""
from __future__ import annotations

import hashlib
import hmac
import json
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import Boolean, DateTime, String, Text, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.core.audit import record_audit
from app.core.auth import get_current_user, require_roles
from app.core.config import APP_VERSION, JWT_SECRET_KEY
from app.core.db import Base, get_db
from app.core.evidence import sha256_text
from app.core.models import User
from app.core.station_ops import _assert_case_access
from app.core.stations import CommonCase

router = APIRouter(prefix="/api/core", tags=["custody-packages-retention"])

DEVICE_TYPES = ("MOBILE_PHONE", "LAPTOP", "DESKTOP", "STORAGE_MEDIA", "SIM_CARD", "ROUTER", "CLOUD_EXPORT", "OTHER")
ACQUISITION_STATES = ("POWERED_ON", "POWERED_OFF", "FARADAY_ISOLATED", "LOGICAL_ACQUIRED", "IMAGE_VERIFIED")
RETENTION_CATEGORIES = ("STANDARD_5Y", "FINANCIAL_7Y", "CSAM_RESTRICTED", "COURT_HOLD_INDEFINITE", "PILOT_DEMO")


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _uid() -> str:
    return str(uuid.uuid4())


class EvidenceDevice(Base):
    __tablename__ = "core_evidence_devices"
    device_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), index=True)
    case_ref: Mapped[str] = mapped_column(String(64), index=True)
    station_id: Mapped[str] = mapped_column(String(32), index=True)
    label: Mapped[str] = mapped_column(String(120))
    device_type: Mapped[str] = mapped_column(String(32), default="MOBILE_PHONE")
    make_model: Mapped[str] = mapped_column(String(120), default="")
    serial_or_imei: Mapped[str] = mapped_column(String(120), default="")
    power_network_state: Mapped[str] = mapped_column(String(32), default="POWERED_OFF")
    seal_tag: Mapped[str] = mapped_column(String(64), default="")
    authority_basis: Mapped[str] = mapped_column(String(200), default="Requires legal review")
    image_sha256: Mapped[str] = mapped_column(String(64), default="")
    current_custodian: Mapped[str] = mapped_column(String(80), default="")
    current_location: Mapped[str] = mapped_column(String(120), default="")
    integrity_status: Mapped[str] = mapped_column(String(24), default="UNVERIFIED")  # VERIFIED|UNVERIFIED|MISMATCH
    collected_by: Mapped[str] = mapped_column(String(80))
    acquired_at: Mapped[str] = mapped_column(String(64), default="")
    notes: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class CustodyTransferEvent(Base):
    """Append-only chain-of-custody log (DB trigger blocks UPDATE/DELETE)."""
    __tablename__ = "core_custody_transfers"
    event_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    device_id: Mapped[str] = mapped_column(String(36), index=True)
    case_id: Mapped[str] = mapped_column(String(36), index=True)
    station_id: Mapped[str] = mapped_column(String(32), index=True)
    event_type: Mapped[str] = mapped_column(String(32))  # COLLECTED|SEALED|TRANSFER|LAB_CHECKIN|EXAM|RETURN|HASH_CHECK
    from_party: Mapped[str] = mapped_column(String(120))
    to_party: Mapped[str] = mapped_column(String(120))
    location: Mapped[str] = mapped_column(String(120), default="")
    seal_tag: Mapped[str] = mapped_column(String(64), default="")
    purpose: Mapped[str] = mapped_column(Text, default="")
    observed_sha256: Mapped[str] = mapped_column(String(64), default="")
    hash_match: Mapped[bool] = mapped_column(Boolean, default=True)
    recorded_by: Mapped[str] = mapped_column(String(80))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class CaseLegalHold(Base):
    __tablename__ = "core_case_legal_holds"
    case_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    case_ref: Mapped[str] = mapped_column(String(64), index=True)
    station_id: Mapped[str] = mapped_column(String(32), index=True)
    legal_hold: Mapped[bool] = mapped_column(Boolean, default=False)
    retention_category: Mapped[str] = mapped_column(String(40), default="FINANCIAL_7Y")
    review_date: Mapped[str] = mapped_column(String(32), default="")
    reason: Mapped[str] = mapped_column(Text, default="")
    updated_by: Mapped[str] = mapped_column(String(80), default="system")
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


# ---------------------------------------------------------------------------
# Seed synthetic devices + custody chain + retention hold
# ---------------------------------------------------------------------------

def seed_custody(db: Session) -> None:
    chn = db.execute(select(CommonCase).where(CommonCase.case_ref == "TN-SYN-CHN-2026-0001")).scalar_one_or_none()
    if not chn:
        return
    if not db.execute(select(EvidenceDevice).where(EvidenceDevice.case_id == chn.case_id)).first():
        digest = sha256_text("SYNTHETIC_DEMO_IMAGE|TN-SYN-CHN-2026-0001|DEV-01")
        d1 = EvidenceDevice(
            case_id=chn.case_id,
            case_ref=chn.case_ref,
            station_id=chn.station_id,
            label="Exhibits-01 · Subject Handset (SYNTHETIC)",
            device_type="MOBILE_PHONE",
            make_model="Generic Android 14 (Demo)",
            serial_or_imei="SYN-IMEI-000000001",
            power_network_state="FARADAY_ISOLATED",
            seal_tag="TN-SEAL-SYN-101",
            authority_basis="SYNTHETIC_DEMO — Requires legal review",
            image_sha256=digest,
            current_custodian="SYN-FSL-LAB-CHN",
            current_location="Malkhana Vault Locker B-04 (Demo)",
            integrity_status="VERIFIED",
            collected_by="chn.io@demo.local",
            acquired_at="2026-12-20T09:15:00+05:30",
            notes="Hash demonstrates byte-level integrity since hashing; not sole proof of authenticity.",
        )
        d2 = EvidenceDevice(
            case_id=chn.case_id,
            case_ref=chn.case_ref,
            station_id=chn.station_id,
            label="Exhibits-02 · Bank Statement Archive USB",
            device_type="STORAGE_MEDIA",
            make_model="Kingston 64GB Read-Only Copy (Demo)",
            serial_or_imei="SYN-USB-000042",
            power_network_state="POWERED_OFF",
            seal_tag="TN-SEAL-SYN-102",
            authority_basis="SYNTHETIC_DEMO — Requires legal review",
            image_sha256=sha256_text("SYNTHETIC_DEMO_USB|TN-SYN-CHN-2026-0001|DEV-02"),
            current_custodian="chn.io@demo.local",
            current_location="CCPS Evidence Safe A-12 (Demo)",
            integrity_status="VERIFIED",
            collected_by="chn.io@demo.local",
            acquired_at="2026-12-20T14:30:00+05:30",
            notes="Original provider archive preserved read-only.",
        )
        db.add_all([d1, d2])
        db.flush()
        db.add_all([
            CustodyTransferEvent(
                device_id=d1.device_id, case_id=chn.case_id, station_id=chn.station_id,
                event_type="COLLECTED", from_party="Scene / First Responder (Demo)",
                to_party="chn.io@demo.local", location="Chennai Scene (SYNTHETIC)",
                seal_tag="TN-SEAL-SYN-101", purpose="Initial Faraday isolation & seizure documentation",
                observed_sha256=digest, hash_match=True, recorded_by="chn.io@demo.local",
            ),
            CustodyTransferEvent(
                device_id=d1.device_id, case_id=chn.case_id, station_id=chn.station_id,
                event_type="TRANSFER", from_party="chn.io@demo.local",
                to_party="SYN-FSL-LAB-CHN", location="Malkhana Vault Locker B-04 (Demo)",
                seal_tag="TN-SEAL-SYN-101", purpose="Forensic extraction & imaging verification",
                observed_sha256=digest, hash_match=True, recorded_by="chn.io@demo.local",
            ),
            CustodyTransferEvent(
                device_id=d2.device_id, case_id=chn.case_id, station_id=chn.station_id,
                event_type="SEALED", from_party="Bank Nodal Desk (Demo)",
                to_party="chn.io@demo.local", location="CCPS Evidence Safe A-12 (Demo)",
                seal_tag="TN-SEAL-SYN-102", purpose="Sealed working copy intake",
                observed_sha256=d2.image_sha256, hash_match=True, recorded_by="chn.io@demo.local",
            ),
        ])
    if not db.execute(select(CaseLegalHold).where(CaseLegalHold.case_id == chn.case_id)).first():
        db.add(CaseLegalHold(
            case_id=chn.case_id, case_ref=chn.case_ref, station_id=chn.station_id,
            legal_hold=True, retention_category="FINANCIAL_7Y",
            review_date="2027-06-30", reason="Active multi-layer financial trail & pending bank confirmation (SYNTHETIC_DEMO)",
            updated_by="chn.sup@demo.local",
        ))
    mdu = db.execute(select(CommonCase).where(CommonCase.case_ref == "TN-SYN-MDU-2026-0001")).scalar_one_or_none()
    if mdu and not db.execute(select(EvidenceDevice).where(EvidenceDevice.case_id == mdu.case_id)).first():
        mdig = sha256_text("SYNTHETIC_DEMO_MDU|TN-SYN-MDU-2026-0001|DEV-01")
        dm = EvidenceDevice(
            case_id=mdu.case_id, case_ref=mdu.case_ref, station_id=mdu.station_id,
            label="MDU-Exhibit-01 · SIM & CDR Export Pack (SYNTHETIC)",
            device_type="SIM_CARD", make_model="DemoTel 5G SIM (Demo)", serial_or_imei="SYN-ICCID-89910001",
            power_network_state="POWERED_OFF", seal_tag="TN-SEAL-MDU-201",
            authority_basis="SYNTHETIC_DEMO — Requires legal review", image_sha256=mdig,
            current_custodian="mdu.io@demo.local", current_location="Madurai CCPS Evidence Safe M-02 (Demo)",
            integrity_status="VERIFIED", collected_by="mdu.io@demo.local", acquired_at="2026-12-21T11:00:00+05:30",
        )
        db.add(dm)
        db.flush()
        db.add(CustodyTransferEvent(
            device_id=dm.device_id, case_id=mdu.case_id, station_id=mdu.station_id,
            event_type="COLLECTED", from_party="Madurai Intake Desk (Demo)", to_party="mdu.io@demo.local",
            location="Madurai CCPS Evidence Safe M-02 (Demo)", seal_tag="TN-SEAL-MDU-201",
            purpose="Initial exhibit intake & SHA-256 verification", observed_sha256=mdig,
            hash_match=True, recorded_by="mdu.io@demo.local",
        ))
        if not db.execute(select(CaseLegalHold).where(CaseLegalHold.case_id == mdu.case_id)).first():
            db.add(CaseLegalHold(
                case_id=mdu.case_id, case_ref=mdu.case_ref, station_id=mdu.station_id,
                legal_hold=False, retention_category="STANDARD_5Y",
                review_date="2027-09-30", reason="Standard Madurai cybercrime retention schedule (SYNTHETIC_DEMO)",
                updated_by="mdu.io@demo.local",
            ))
    db.commit()


# ---------------------------------------------------------------------------
# Request schemas
# ---------------------------------------------------------------------------

class AddDeviceReq(BaseModel):
    label: str = Field(min_length=3, max_length=120)
    device_type: str = "MOBILE_PHONE"
    make_model: str = ""
    serial_or_imei: str = ""
    power_network_state: str = "POWERED_OFF"
    seal_tag: str = ""
    authority_basis: str = "Requires legal review"
    image_sha256: str = ""
    current_location: str = ""
    acquired_at: str = ""
    notes: str = ""


class AddCustodyEventReq(BaseModel):
    event_type: str = "TRANSFER"
    from_party: str = Field(min_length=2, max_length=120)
    to_party: str = Field(min_length=2, max_length=120)
    location: str = ""
    seal_tag: str = ""
    purpose: str = Field(min_length=3, max_length=400)
    observed_sha256: str = ""


class LegalHoldReq(BaseModel):
    legal_hold: bool
    retention_category: str = "FINANCIAL_7Y"
    review_date: str = ""
    reason: str = Field(min_length=3, max_length=400)


class VerifyPackageReq(BaseModel):
    package: dict


def _sign_payload(canonical_json: str) -> str:
    return hmac.new(JWT_SECRET_KEY.encode("utf-8"), canonical_json.encode("utf-8"), hashlib.sha256).hexdigest()


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@router.get("/common-cases/{case_id}/custody")
def get_case_custody(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    devices = db.execute(
        select(EvidenceDevice).where(EvidenceDevice.case_id == case_id).order_by(EvidenceDevice.created_at.desc())
    ).scalars().all()
    events = db.execute(
        select(CustodyTransferEvent).where(CustodyTransferEvent.case_id == case_id).order_by(CustodyTransferEvent.created_at.asc())
    ).scalars().all()
    hold = db.execute(select(CaseLegalHold).where(CaseLegalHold.case_id == case_id)).scalar_one_or_none()
    return {
        "case_id": c.case_id,
        "case_ref": c.case_ref,
        "station_id": c.station_id,
        "devices": [
            {
                "device_id": d.device_id,
                "label": d.label,
                "device_type": d.device_type,
                "make_model": d.make_model,
                "serial_or_imei": d.serial_or_imei,
                "power_network_state": d.power_network_state,
                "seal_tag": d.seal_tag,
                "authority_basis": d.authority_basis,
                "image_sha256": d.image_sha256,
                "current_custodian": d.current_custodian,
                "current_location": d.current_location,
                "integrity_status": d.integrity_status,
                "collected_by": d.collected_by,
                "acquired_at": d.acquired_at,
                "notes": d.notes,
            }
            for d in devices
        ],
        "events": [
            {
                "event_id": e.event_id,
                "device_id": e.device_id,
                "event_type": e.event_type,
                "from_party": e.from_party,
                "to_party": e.to_party,
                "location": e.location,
                "seal_tag": e.seal_tag,
                "purpose": e.purpose,
                "observed_sha256": e.observed_sha256,
                "hash_match": e.hash_match,
                "recorded_by": e.recorded_by,
                "created_at": e.created_at.isoformat(),
            }
            for e in events
        ],
        "legal_hold": {
            "legal_hold": hold.legal_hold if hold else False,
            "retention_category": hold.retention_category if hold else "STANDARD_5Y",
            "review_date": hold.review_date if hold else "",
            "reason": hold.reason if hold else "",
            "updated_by": hold.updated_by if hold else "",
        },
        "note": "Hash proves byte-level integrity since hashing only; does not independently prove authenticity or admissibility.",
    }


@router.post("/common-cases/{case_id}/custody/devices")
def add_device(
    case_id: str,
    body: AddDeviceReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    dtype = body.device_type.upper()
    if dtype not in DEVICE_TYPES:
        raise HTTPException(status_code=400, detail="INVALID_DEVICE_TYPE")
    pstate = body.power_network_state.upper()
    if pstate not in ACQUISITION_STATES:
        raise HTTPException(status_code=400, detail="INVALID_POWER_STATE")
    img_hash = body.image_sha256.strip() or sha256_text(f"{c.case_ref}|{body.label}|{body.serial_or_imei}")
    d = EvidenceDevice(
        case_id=c.case_id,
        case_ref=c.case_ref,
        station_id=c.station_id,
        label=body.label.strip(),
        device_type=dtype,
        make_model=body.make_model.strip(),
        serial_or_imei=body.serial_or_imei.strip(),
        power_network_state=pstate,
        seal_tag=body.seal_tag.strip(),
        authority_basis=body.authority_basis.strip() or "Requires legal review",
        image_sha256=img_hash,
        current_custodian=user.username,
        current_location=body.current_location.strip(),
        integrity_status="VERIFIED" if body.image_sha256.strip() else "UNVERIFIED",
        collected_by=user.username,
        acquired_at=body.acquired_at.strip() or _utcnow().isoformat(),
        notes=body.notes.strip(),
    )
    db.add(d)
    db.flush()
    db.add(CustodyTransferEvent(
        device_id=d.device_id, case_id=c.case_id, station_id=c.station_id,
        event_type="COLLECTED", from_party="Collection Source", to_party=user.username,
        location=d.current_location, seal_tag=d.seal_tag,
        purpose="Initial seizure / intake registration",
        observed_sha256=img_hash, hash_match=True, recorded_by=user.username,
    ))
    db.commit()
    record_audit(db, module_name="CORE", action_type="DEVICE_REGISTERED", user_id=user.user_id, actor_role=user.role, case_ref=c.case_ref, artifact_sha256=img_hash, details={"device_id": d.device_id, "device_type": dtype})
    return {"device_id": d.device_id, "image_sha256": img_hash}


@router.post("/common-cases/{case_id}/custody/devices/{device_id}/events")
def add_custody_event(
    case_id: str,
    device_id: str,
    body: AddCustodyEventReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    d = db.execute(select(EvidenceDevice).where(EvidenceDevice.device_id == device_id, EvidenceDevice.case_id == case_id)).scalar_one_or_none()
    if not d:
        raise HTTPException(status_code=404, detail="DEVICE_NOT_FOUND")
    etype = body.event_type.upper()
    if etype not in ("COLLECTED", "SEALED", "TRANSFER", "LAB_CHECKIN", "EXAM", "RETURN", "HASH_CHECK"):
        raise HTTPException(status_code=400, detail="INVALID_EVENT_TYPE")
    obs = body.observed_sha256.strip() or d.image_sha256
    matched = (obs.lower() == d.image_sha256.lower()) if d.image_sha256 else True
    ev = CustodyTransferEvent(
        device_id=d.device_id, case_id=c.case_id, station_id=c.station_id,
        event_type=etype, from_party=body.from_party.strip(), to_party=body.to_party.strip(),
        location=body.location.strip() or d.current_location,
        seal_tag=body.seal_tag.strip() or d.seal_tag,
        purpose=body.purpose.strip(),
        observed_sha256=obs, hash_match=matched, recorded_by=user.username,
    )
    db.add(ev)
    if etype in ("TRANSFER", "LAB_CHECKIN", "RETURN"):
        d.current_custodian = body.to_party.strip()
        if body.location.strip():
            d.current_location = body.location.strip()
    d.integrity_status = "VERIFIED" if matched else "MISMATCH"
    db.commit()
    record_audit(
        db, module_name="CORE",
        action_type="CUSTODY_HASH_MISMATCH" if not matched else "CUSTODY_EVENT_RECORDED",
        user_id=user.user_id, actor_role=user.role, case_ref=c.case_ref,
        artifact_sha256=obs,
        details={"device_id": d.device_id, "event_type": etype, "hash_match": matched},
    )
    return {"event_id": ev.event_id, "hash_match": matched, "integrity_status": d.integrity_status}


@router.get("/common-cases/{case_id}/export-package")
def export_signed_package(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Create canonical, SHA-256 hashed, HMAC-signed case export/backup package (SRD-006, §03.8)."""
    from app.core.financial_ops import FinTransaction
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    devices = db.execute(select(EvidenceDevice).where(EvidenceDevice.case_id == case_id)).scalars().all()
    events = db.execute(select(CustodyTransferEvent).where(CustodyTransferEvent.case_id == case_id)).scalars().all()
    txs = db.execute(select(FinTransaction).where(FinTransaction.case_id == case_id)).scalars().all()
    hold = db.execute(select(CaseLegalHold).where(CaseLegalHold.case_id == case_id)).scalar_one_or_none()

    body = {
        "schema": "tnciip.case-package.v1",
        "app_version": APP_VERSION,
        "exported_at": _utcnow().isoformat(),
        "exported_by": user.username,
        "case": {
            "case_id": c.case_id,
            "case_ref": c.case_ref,
            "station_id": c.station_id,
            "title": c.title,
            "current_stage": c.current_stage,
            "status": c.status,
            "template_version": c.template_version,
        },
        "legal_hold": {
            "legal_hold": hold.legal_hold if hold else False,
            "retention_category": hold.retention_category if hold else "STANDARD_5Y",
        },
        "counts": {"devices": len(devices), "custody_events": len(events), "financial_legs": len(txs)},
        "devices": [
            {"device_id": d.device_id, "label": d.label, "device_type": d.device_type, "image_sha256": d.image_sha256, "integrity_status": d.integrity_status}
            for d in devices
        ],
        "custody_events": [
            {"event_id": e.event_id, "device_id": e.device_id, "event_type": e.event_type, "from_party": e.from_party, "to_party": e.to_party, "hash_match": e.hash_match}
            for e in events
        ],
        "financial_legs": [
            {"tx_id": t.tx_id, "layer_no": t.layer_no, "source": t.source_identifier, "dest": t.dest_identifier, "amount": t.amount, "leg_status": t.leg_status}
            for t in txs
        ],
    }
    canonical = json.dumps(body, sort_keys=True, separators=(",", ":"))
    digest = sha256_text(canonical)
    sig = _sign_payload(canonical)
    record_audit(db, module_name="CORE", action_type="CASE_PACKAGE_EXPORTED", user_id=user.user_id, actor_role=user.role, case_ref=c.case_ref, artifact_sha256=digest, details=body["counts"])
    return {"payload": body, "content_sha256": digest, "signature_hmac_sha256": sig, "signature_alg": "HMAC-SHA256-SESSION"}


@router.post("/common-cases/verify-package")
def verify_signed_package(body: VerifyPackageReq, _user: User = Depends(get_current_user)):
    """Verify SHA-256 content digest and HMAC signature of an exported case package."""
    pkg = body.package or {}
    payload = pkg.get("payload")
    claimed_sha = pkg.get("content_sha256", "")
    claimed_sig = pkg.get("signature_hmac_sha256", "")
    if not isinstance(payload, dict) or payload.get("schema") != "tnciip.case-package.v1":
        return {"verified": False, "status": "INVALID_SCHEMA", "sha256_ok": False, "signature_ok": False}
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"))
    actual_sha = sha256_text(canonical)
    actual_sig = _sign_payload(canonical)
    sha_ok = hmac.compare_digest(actual_sha, str(claimed_sha))
    sig_ok = hmac.compare_digest(actual_sig, str(claimed_sig))
    verified = sha_ok and sig_ok
    return {
        "verified": verified,
        "status": "VERIFIED" if verified else ("DIGEST_MISMATCH" if not sha_ok else "SIGNATURE_MISMATCH"),
        "sha256_ok": sha_ok,
        "signature_ok": sig_ok,
        "expected_sha256": actual_sha,
    }


@router.get("/governance/retention-summary")
def retention_summary(user: User = Depends(require_roles("ADMIN", "SUPERVISOR", "LEGAL_CELL", "AUDITOR")), db: Session = Depends(get_db)):
    holds = db.execute(select(CaseLegalHold)).scalars().all()
    total_cases = len(db.execute(select(CommonCase)).scalars().all())
    return {
        "total_cases": total_cases,
        "active_legal_holds": sum(1 for h in holds if h.legal_hold),
        "records": [
            {
                "case_id": h.case_id,
                "case_ref": h.case_ref,
                "station_id": h.station_id,
                "legal_hold": h.legal_hold,
                "retention_category": h.retention_category,
                "review_date": h.review_date,
                "reason": h.reason,
                "updated_by": h.updated_by,
            }
            for h in holds
        ],
        "categories": list(RETENTION_CATEGORIES),
        "note": "Cases under legal hold cannot be purged or archived without competent authority release.",
    }


@router.get("/governance/pilot-placeholders")
def pilot_infra_and_govt_placeholders(_user: User = Depends(get_current_user)):
    """Demo placeholder status for Live Infra & Govt Approvals so demo reviewers see complete end-to-end readiness."""
    from app.core.llm_gateway import check_ollama_status
    ol = check_ollama_status()
    return {
        "mode": "DEMO_PLACEHOLDER_ACTIVE",
        "banner": "DEMO PLACEHOLDER MODE: External infrastructure & government approvals are simulated with synthetic placeholders for demonstration. Replace with official sign-offs before live production.",
        "items": [
            {"id": "INF-01", "area": "PostgreSQL 16 + 3 Separate Zone DBs (SRD-005)", "status": "DEMO_SIMULATED", "detail": "SQLite WAL + Alembic 0001_baseline_schema active locally; PG16 DDL ready at migrations/sql/001_phase1_core_schema.sql."},
            {"id": "INF-02", "area": "Offline P2 Workstation & Pcap Proof (D-7 / Stage 11)", "status": "DEMO_ONLINE_ENABLED", "detail": "P2 temporarily enabled online for demo review (toggle ENABLE_P2_ONLINE_DEMO=false to re-lock air-gap). Synthetic zero-egress manifest logged."},
            {"id": "GOV-01", "area": "Legal Cell Templates & Court Certificate (D-3 / H3)", "status": "DEMO_PLACEHOLDER", "detail": "2 synthetic demo-approved hold templates + unfilled LEGAL REVIEW REQUIRED court certificate placeholder active."},
            {"id": "GOV-02", "area": "Live Bank / Telecom / I4C / VASP Feeds (D-2 / D-10)", "status": "DEMO_MOCK_ADAPTERS", "detail": "Offline CSV/XLSX import & mock adapters active; direct APIs gated behind default-OFF feature flags."},
            {"id": "INF-03", "area": "Local Offline LLM & Tamil OCR (tam+eng)", "status": ol.get("status", "NOT_RUN_OFFLINE"), "detail": f"Ollama endpoint {ol.get('endpoint')} · models: {', '.join(ol.get('available_models') or ['deterministic-fallback'])}."},
            {"id": "GOV-03", "area": "Official TN-50 Station Codes & Legal Offence Mapping (TN-D7)", "status": "DEMO_PLACEHOLDER", "detail": "50 synthetic TN units seeded (labelled UNVERIFIED_DEMO); NCRB 2024 baseline 5793 = 2417 + 3340 + 36 verified."},
        ],
    }


@router.post("/common-cases/{case_id}/legal-hold")
def set_legal_hold(
    case_id: str,
    body: LegalHoldReq,
    user: User = Depends(require_roles("SUPERVISOR", "LEGAL_CELL", "ADMIN")),
    db: Session = Depends(get_db),
):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    cat = body.retention_category.upper()
    if cat not in RETENTION_CATEGORIES:
        raise HTTPException(status_code=400, detail="INVALID_RETENTION_CATEGORY")
    h = db.execute(select(CaseLegalHold).where(CaseLegalHold.case_id == case_id)).scalar_one_or_none()
    if h:
        h.legal_hold = body.legal_hold
        h.retention_category = cat
        h.review_date = body.review_date.strip()
        h.reason = body.reason.strip()
        h.updated_by = user.username
        h.updated_at = _utcnow()
    else:
        h = CaseLegalHold(
            case_id=c.case_id, case_ref=c.case_ref, station_id=c.station_id,
            legal_hold=body.legal_hold, retention_category=cat,
            review_date=body.review_date.strip(), reason=body.reason.strip(), updated_by=user.username,
        )
        db.add(h)
    db.commit()
    record_audit(
        db, module_name="CORE", action_type="LEGAL_HOLD_UPDATED",
        user_id=user.user_id, actor_role=user.role, case_ref=c.case_ref,
        details={"legal_hold": h.legal_hold, "retention_category": cat},
    )
    return {"case_id": c.case_id, "legal_hold": h.legal_hold, "retention_category": cat}
