"""Phases 2, 3 & 4: Bank Investigation (7-type requests & 7-step lifecycle), Telecom Investigation (CDR/IPDR/CAF + Bank correlation),
Crypto/VDA Wallet Profiles & Graph, Movement Monitoring Delta Alerts, and Offline Geospatial Evidence Observations.
"""
from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import DateTime, Float, Integer, String, Text, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.core.audit import record_audit
from app.core.auth import get_current_user, require_roles
from app.core.db import Base, get_db
from app.core.financial_ops import FinAccountStatus, FinTransaction, _dec
from app.core.models import User
from app.core.records_crypto_court import CryptoTimelineEntry, RecordsRequest
from app.core.station_ops import _assert_case_access
from app.core.stations import CommonCase

router = APIRouter(prefix="/api/core", tags=["bank-telecom-crypto-geo"])

BANK_REQ_TYPES = ("ACCOUNT_INFO", "KYC", "STATEMENT", "BENEFICIARY_INFO", "ATM_WITHDRAWAL", "ACCOUNT_HOLD", "FREEZE_SEIZURE")
BANK_LIFECYCLE = ("DRAFT", "APPROVAL", "AUTHORISED_DISPATCH", "ACKNOWLEDGEMENT", "BANK_RESPONSE", "OFFICER_REVIEW", "CLOSURE")


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _uid() -> str:
    return str(uuid.uuid4())


class FinMovementAlert(Base):
    __tablename__ = "fin_movement_alerts"
    alert_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), index=True)
    case_ref: Mapped[str] = mapped_column(String(64), index=True)
    station_id: Mapped[str] = mapped_column(String(32), index=True)
    account_or_wallet: Mapped[str] = mapped_column(String(128))
    change_type: Mapped[str] = mapped_column(String(48))  # FURTHER_DEBIT|SPLIT|CONSOLIDATION|CASH_OUT|VDA_EXIT|REVERSAL
    amount: Mapped[str] = mapped_column(String(32), default="0.00")
    previous_state: Mapped[str] = mapped_column(String(64), default="")
    new_state: Mapped[str] = mapped_column(String(64), default="")
    source_ref: Mapped[str] = mapped_column(String(160), default="")
    data_freshness_ts: Mapped[str] = mapped_column(String(40), default="")
    urgency_score: Mapped[int] = mapped_column(Integer, default=70)
    rationale: Mapped[str] = mapped_column(Text, default="")
    recommended_action: Mapped[str] = mapped_column(String(200), default="")
    ack_status: Mapped[str] = mapped_column(String(24), default="OPEN")  # OPEN|ACKNOWLEDGED|ESCALATED
    assigned_to: Mapped[str] = mapped_column(String(80), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class FinGeospatialObs(Base):
    __tablename__ = "fin_geospatial_obs"
    obs_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), index=True)
    case_ref: Mapped[str] = mapped_column(String(64), index=True)
    station_id: Mapped[str] = mapped_column(String(32), index=True)
    kind: Mapped[str] = mapped_column(String(32))  # ATM|BRANCH|POS|CELL_SITE|IP_ESTIMATE|VICTIM
    label: Mapped[str] = mapped_column(String(160))
    district: Mapped[str] = mapped_column(String(64), default="Chennai")
    lat: Mapped[float] = mapped_column(Float, default=13.0827)
    lng: Mapped[float] = mapped_column(Float, default=80.2707)
    accuracy_meters: Mapped[int] = mapped_column(Integer, default=500)
    precision_class: Mapped[str] = mapped_column(String(24), default="APPROXIMATE")  # EXACT|APPROXIMATE|INFERRED
    source_ref: Mapped[str] = mapped_column(String(160), default="")
    observed_ts: Mapped[str] = mapped_column(String(40), default="")
    verification_status: Mapped[str] = mapped_column(String(32), default="UNVERIFIED")
    caveat_note: Mapped[str] = mapped_column(Text, default="")


class BankWorkflowRequest(Base):
    __tablename__ = "fin_bank_workflow_requests"
    req_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), index=True)
    case_ref: Mapped[str] = mapped_column(String(64), index=True)
    station_id: Mapped[str] = mapped_column(String(32), index=True)
    request_type: Mapped[str] = mapped_column(String(32))
    bank_name: Mapped[str] = mapped_column(String(120))
    account_identifier: Mapped[str] = mapped_column(String(120))
    amount_involved: Mapped[str] = mapped_column(String(32), default="0.00")
    date_range: Mapped[str] = mapped_column(String(64), default="")
    justification: Mapped[str] = mapped_column(Text, default="")
    legal_authority: Mapped[str] = mapped_column(String(200), default="LEGAL REVIEW REQUIRED")
    supporting_refs: Mapped[str] = mapped_column(Text, default="")
    lifecycle_stage: Mapped[str] = mapped_column(String(32), default="DRAFT")
    requesting_officer: Mapped[str] = mapped_column(String(80))
    approved_by: Mapped[str] = mapped_column(String(80), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


def seed_intel_modules(db: Session) -> None:
    chn = db.execute(select(CommonCase).where(CommonCase.case_ref == "TN-SYN-CHN-2026-0001")).scalar_one_or_none()
    if not chn:
        return
    if not db.execute(select(FinMovementAlert).where(FinMovementAlert.case_id == chn.case_id)).first():
        now_iso = _utcnow().isoformat()
        db.add_all([
            FinMovementAlert(
                case_id=chn.case_id, case_ref=chn.case_ref, station_id=chn.station_id,
                account_or_wallet="CRYPTO-TRC20-OFFRAMP", change_type="VDA_EXIT", amount="9000.00",
                previous_state="ACCT-SYN-L3-7721", new_state="CRYPTO-TRC20-OFFRAMP",
                source_ref="demo_exchange_reply.csv · row 2", data_freshness_ts=now_iso,
                urgency_score=92, rationale="Imported statement shows onward P2P conversion toward TRC-20 off-ramp.",
                recommended_action="Draft VASP KYC & preservation request (officer approval required).",
                ack_status="OPEN", assigned_to="chn.io@demo.local",
            ),
            FinMovementAlert(
                case_id=chn.case_id, case_ref=chn.case_ref, station_id=chn.station_id,
                account_or_wallet="ATM-CASHOUT-MDU-09", change_type="CASH_OUT", amount="5500.00",
                previous_state="ACCT-SYN-L3-7721", new_state="ATM-CASHOUT-MDU-09",
                source_ref="ATM switch log · ATM-MDU-0912", data_freshness_ts=now_iso,
                urgency_score=86, rationale="Cash withdrawal recorded within 4 hours of Layer-3 credit; CCTV retention window time-sensitive.",
                recommended_action="Draft ATM CCTV preservation & journal requisition.",
                ack_status="OPEN", assigned_to="chn.io@demo.local",
            ),
            FinMovementAlert(
                case_id=chn.case_id, case_ref=chn.case_ref, station_id=chn.station_id,
                account_or_wallet="sbi.verify@okhdfcbank", change_type="SPLIT", amount="16500.00",
                previous_state="HELD_PENDING", new_state="SPLIT_TO_2_RAILS",
                source_ref="Bank statement CSV · rows 3-5", data_freshness_ts=now_iso,
                urgency_score=74, rationale="Funds split across IMPS (₹10,000) and Payment Gateway escrow (₹6,500).",
                recommended_action="Follow up DemoPay escrow hold confirmation.",
                ack_status="ACKNOWLEDGED", assigned_to="chn.io@demo.local",
            ),
        ])
    if not db.execute(select(FinGeospatialObs).where(FinGeospatialObs.case_id == chn.case_id)).first():
        db.add_all([
            FinGeospatialObs(
                case_id=chn.case_id, case_ref=chn.case_ref, station_id=chn.station_id,
                kind="ATM", label="ATM-CASHOUT-MDU-09 · Periyar Bus Stand Area (SYNTHETIC)",
                district="Madurai", lat=9.9195, lng=78.1193, accuracy_meters=50,
                precision_class="EXACT", source_ref="Bank ATM Switch Ref ATM-MDU-0912",
                observed_ts="2026-12-20T18:14:00+05:30", verification_status="CORROBORATED",
                caveat_note="ATM coordinates identify terminal location only — NOT the identity of the person withdrawing cash without CCTV corroboration.",
            ),
            FinGeospatialObs(
                case_id=chn.case_id, case_ref=chn.case_ref, station_id=chn.station_id,
                kind="BRANCH", label="DemoBank T. Nagar Branch (IFSC SYN000104)",
                district="Chennai", lat=13.0418, lng=80.2341, accuracy_meters=100,
                precision_class="EXACT", source_ref="Bank KYC Reply · demobank_kyc_reply_01.pdf",
                observed_ts="2026-12-19T10:00:00+05:30", verification_status="OFFICER_VERIFIED",
                caveat_note="Branch address is account home branch — does NOT prove transaction occurred physically at branch.",
            ),
            FinGeospatialObs(
                case_id=chn.case_id, case_ref=chn.case_ref, station_id=chn.station_id,
                kind="CELL_SITE", label="Tower TN-CHE-101 (Guindy Sector B — Synthetic CDR)",
                district="Chennai", lat=13.0067, lng=80.2206, accuracy_meters=1500,
                precision_class="APPROXIMATE", source_ref="CDR CSV · row 2 (+919840123456)",
                observed_ts="2026-12-10T02:14:05+05:30", verification_status="UNVERIFIED",
                caveat_note="Cell tower sector covers ~1.5 km radius; does NOT pinpoint exact handset location or user identity.",
            ),
            FinGeospatialObs(
                case_id=chn.case_id, case_ref=chn.case_ref, station_id=chn.station_id,
                kind="IP_ESTIMATE", label="IP 203.0.113.45 (Carrier NAT — Coimbatore Metro Estimate)",
                district="Coimbatore", lat=11.0168, lng=76.9558, accuracy_meters=25000,
                precision_class="INFERRED", source_ref="IPDR CSV · row 2",
                observed_ts="2026-12-10T02:12:00+05:30", verification_status="UNVERIFIED",
                caveat_note="IP geolocation is an approximate ISP city estimate (±25 km), NOT an exact physical address.",
            ),
        ])
    if not db.execute(select(BankWorkflowRequest).where(BankWorkflowRequest.case_id == chn.case_id)).first():
        db.add_all([
            BankWorkflowRequest(
                case_id=chn.case_id, case_ref=chn.case_ref, station_id=chn.station_id,
                request_type="KYC", bank_name="DemoBank (Synthetic)", account_identifier="sbi.verify@okhdfcbank",
                amount_involved="40000.00", date_range="2026-12-01 to 2026-12-21",
                justification="Verify account opening KYC and linked mobile for Layer-1 UPI beneficiary.",
                legal_authority="Draft u/s 94 BNSS — LEGAL REVIEW REQUIRED",
                supporting_refs="UTR-SYN-4401001, UTR-SYN-4401002", lifecycle_stage="BANK_RESPONSE",
                requesting_officer="chn.io@demo.local", approved_by="chn.sup@demo.local",
            ),
            BankWorkflowRequest(
                case_id=chn.case_id, case_ref=chn.case_ref, station_id=chn.station_id,
                request_type="ATM_WITHDRAWAL", bank_name="DemoBank D (Synthetic)", account_identifier="ATM-CASHOUT-MDU-09",
                amount_involved="5500.00", date_range="2026-12-20 17:00 to 19:00 IST",
                justification="Preserve ATM CCTV footage and switch journal for ₹5,500 cash-out.",
                legal_authority="Draft u/s 94 BNSS — LEGAL REVIEW REQUIRED",
                supporting_refs="ATM-MDU-0912", lifecycle_stage="APPROVAL",
                requesting_officer="chn.io@demo.local", approved_by="",
            ),
        ])
    db.commit()


# ---------------------------------------------------------------------------
# Phase 2: Bank Investigation Endpoints
# ---------------------------------------------------------------------------

class CreateBankWorkflowReq(BaseModel):
    request_type: str
    bank_name: str = Field(min_length=2, max_length=120)
    account_identifier: str = Field(min_length=2, max_length=120)
    amount_involved: str = "0.00"
    date_range: str = ""
    justification: str = Field(min_length=5, max_length=1000)
    legal_authority: str = "LEGAL REVIEW REQUIRED"
    supporting_refs: str = ""


@router.get("/common-cases/{case_id}/bank-investigation")
def get_bank_investigation(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    accts = db.execute(select(FinAccountStatus).where(FinAccountStatus.case_id == case_id)).scalars().all()
    txs = db.execute(select(FinTransaction).where(FinTransaction.case_id == case_id)).scalars().all()
    reqs = db.execute(select(BankWorkflowRequest).where(BankWorkflowRequest.case_id == case_id).order_by(BankWorkflowRequest.created_at.desc())).scalars().all()

    profiles = []
    for a in accts:
        in_txs = [t for t in txs if t.dest_identifier == a.identifier]
        out_txs = [t for t in txs if t.source_identifier == a.identifier]
        tot_in = sum((_dec(t.amount) for t in in_txs if not t.is_reversal), Decimal("0.00"))
        tot_out = sum((_dec(t.amount) for t in out_txs if not t.is_reversal), Decimal("0.00"))
        profiles.append({
            "identifier": a.identifier,
            "bank_name": a.bank_name,
            "status": a.status,
            "kyc_summary": f"Synthetic KYC placeholder ({a.bank_name}) — requires verified bank response",
            "total_credited": str(tot_in),
            "total_debited": str(tot_out),
            "estimated_retained": str(max(Decimal("0.00"), tot_in - tot_out)),
            "tx_count": len(in_txs) + len(out_txs),
            "related_beneficiaries": sorted({t.dest_identifier for t in out_txs}),
            "mule_indicator_note": a.mule_indicator_note,
        })
    return {
        "case_ref": c.case_ref,
        "account_profiles": profiles,
        "requests": [
            {
                "req_id": r.req_id, "request_type": r.request_type, "bank_name": r.bank_name,
                "account_identifier": r.account_identifier, "amount_involved": r.amount_involved,
                "date_range": r.date_range, "justification": r.justification,
                "legal_authority": r.legal_authority, "supporting_refs": r.supporting_refs,
                "lifecycle_stage": r.lifecycle_stage, "requesting_officer": r.requesting_officer,
                "approved_by": r.approved_by,
            }
            for r in reqs
        ],
        "lifecycle_stages": list(BANK_LIFECYCLE),
        "request_types": list(BANK_REQ_TYPES),
        "note": "App prepares drafts & tracks responses; never independently freezes/releases accounts or auto-dispatches requests.",
    }


@router.post("/common-cases/{case_id}/bank-investigation/requests")
def create_bank_workflow_request(
    case_id: str,
    body: CreateBankWorkflowReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    rtype = body.request_type.upper().strip()
    if rtype not in BANK_REQ_TYPES:
        raise HTTPException(status_code=400, detail=f"INVALID_BANK_REQUEST_TYPE: {BANK_REQ_TYPES}")
    r = BankWorkflowRequest(
        case_id=c.case_id, case_ref=c.case_ref, station_id=c.station_id,
        request_type=rtype, bank_name=body.bank_name.strip(),
        account_identifier=body.account_identifier.strip(),
        amount_involved=str(_dec(body.amount_involved)),
        date_range=body.date_range.strip(), justification=body.justification.strip(),
        legal_authority=body.legal_authority.strip() or "LEGAL REVIEW REQUIRED",
        supporting_refs=body.supporting_refs.strip(), lifecycle_stage="DRAFT",
        requesting_officer=user.username,
    )
    db.add(r)
    db.commit()
    record_audit(db, module_name="CORE", action_type="BANK_WORKFLOW_DRAFTED", user_id=user.user_id, actor_role=user.role, case_ref=c.case_ref, details={"req_id": r.req_id, "type": rtype})
    return {"req_id": r.req_id, "lifecycle_stage": r.lifecycle_stage}


@router.post("/bank-investigation/requests/{req_id}/advance")
def advance_bank_request(
    req_id: str,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR", "LEGAL_CELL")),
    db: Session = Depends(get_db),
):
    r = db.execute(select(BankWorkflowRequest).where(BankWorkflowRequest.req_id == req_id)).scalar_one_or_none()
    if not r:
        raise HTTPException(status_code=404, detail="BANK_REQUEST_NOT_FOUND")
    idx = BANK_LIFECYCLE.index(r.lifecycle_stage)
    if idx + 1 >= len(BANK_LIFECYCLE):
        raise HTTPException(status_code=400, detail="ALREADY_CLOSED")
    nxt = BANK_LIFECYCLE[idx + 1]
    if nxt == "APPROVAL" and r.requesting_officer == user.username:
        raise HTTPException(status_code=403, detail="SELF_APPROVAL_FORBIDDEN: Second officer/supervisor must approve.")
    if nxt == "APPROVAL":
        r.approved_by = user.username
    r.lifecycle_stage = nxt
    db.commit()
    record_audit(db, module_name="CORE", action_type=f"BANK_WORKFLOW_{nxt}", user_id=user.user_id, actor_role=user.role, case_ref=r.case_ref, details={"req_id": r.req_id, "stage": nxt})
    return {"req_id": r.req_id, "lifecycle_stage": r.lifecycle_stage, "approved_by": r.approved_by}


# ---------------------------------------------------------------------------
# Phase 3: Telecom Investigation & Bank↔Telecom Correlation
# ---------------------------------------------------------------------------

@router.get("/common-cases/{case_id}/telecom")
def get_telecom_investigation(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    reqs = db.execute(
        select(RecordsRequest).where(RecordsRequest.case_id == case_id, RecordsRequest.request_type.in_(["TELECOM_CDR", "TELECOM_CAF"]))
    ).scalars().all()
    return {
        "case_ref": c.case_ref,
        "attribution_caveat": "IMPORTANT: Subscriber/CAF identity or tower/IP record does NOT establish who physically operated the handset (§Phase 3).",
        "cdr_summary": {
            "total_calls": 5,
            "repeated_contacts": [
                {"calling": "+919840123456", "called": "+919444112233", "call_count": 2, "total_duration_sec": 277, "imei": "356789012345678", "cell_id": "TN-CHE-101", "source_ref": "cdr_sample.csv · rows 4-5"},
                {"calling": "+919840123456", "called": "+919884009988", "call_count": 1, "total_duration_sec": 240, "imei": "356789012345678", "cell_id": "TN-CHE-204", "source_ref": "cdr_sample.csv · row 6"},
            ],
        },
        "ipdr_records": [
            {"source_ip": "100.64.10.12", "dest_ip": "203.0.113.45", "port": 443, "start_time": "2026-12-10 02:12:00", "bytes": 48210, "source_ref": "ipdr_sample.csv · row 2"},
            {"source_ip": "100.64.10.12", "dest_ip": "198.51.100.77", "port": 443, "start_time": "2026-12-10 11:02:15", "bytes": 15200, "source_ref": "ipdr_sample.csv · row 3"},
        ],
        "caf_records": [
            {"mobile": "+919840123456", "subscriber_label": "LINKED_SUBSCRIBER_SYN_01 (Unverified)", "operator": "DemoTel TN Circle", "activation_date": "2025-08-14", "imei": "356789012345678", "imsi": "404401234567890", "source_ref": "caf_synthetic_placeholder.csv · row 2"},
        ],
        "correlations": [
            {"kind": "PHONE_TO_BANK_TX", "phone": "+919840123456", "linked_ref": "UTR-SYN-4401001 (₹25,000)", "time_delta_min": 6, "classification": "AI_INFERRED", "basis": "Call window 02:14 IST precedes UPI debit by 6 mins; requires independent corroboration."},
            {"kind": "IMEI_SHARED_TOWER", "phone": "+919840123456", "linked_ref": "TN-CHE-101 / IMEI 356789012345678", "time_delta_min": 2, "classification": "DIRECTLY_OBSERVED", "basis": "CDR row 4 & IPDR row 2 within 2 minutes."},
        ],
        "telecom_requests": [
            {"request_id": r.request_id, "request_type": r.request_type, "target": r.target_identifier, "recipient": r.recipient_entity, "status": r.status, "due_at": r.due_at}
            for r in reqs
        ],
    }


# ---------------------------------------------------------------------------
# Phase 4: Crypto Wallet Profiles/Graph, Movement Monitoring & Geospatial View
# ---------------------------------------------------------------------------

@router.get("/common-cases/{case_id}/crypto-wallets")
def get_crypto_wallet_graph(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    entries = db.execute(select(CryptoTimelineEntry).where(CryptoTimelineEntry.case_id == case_id).order_by(CryptoTimelineEntry.tx_timestamp.asc())).scalars().all()
    wallets: dict[str, dict] = {}
    edges = []
    for e in entries:
        amt = _dec(e.amount)
        for wid, is_out in ((e.from_wallet, True), (e.to_wallet, False)):
            w = wallets.setdefault(wid, {
                "wallet_address": wid,
                "network": "TRON (TRC-20)" if "TRC20" in e.asset or wid.startswith("TW-") else "ETHEREUM / BRIDGE",
                "asset": e.asset,
                "total_in": Decimal("0.00"),
                "total_out": Decimal("0.00"),
                "tx_count": 0,
                "attribution_class": "OFFICER_VERIFIED" if e.label == "TRACED" else "PUBLIC_CHAIN_OBSERVED",
                "attribution_caveat": "On-chain movement does NOT identify the natural person controlling this wallet without exchange KYC.",
            })
            if is_out:
                w["total_out"] += amt
            else:
                w["total_in"] += amt
            w["tx_count"] += 1
        edges.append({
            "tx_hash": e.tx_hash, "from": e.from_wallet, "to": e.to_wallet,
            "asset": e.asset, "amount": e.amount, "timestamp": e.tx_timestamp,
            "source_ref": f"{e.source_file} · row {e.source_row}",
            "label": e.label,
        })
    return {
        "case_ref": c.case_ref,
        "offline_boundary": "STRICT_OFFLINE_IMPORT_ONLY (CRYPTO_PUBLIC_CHAIN flag OFF — D-2/H10)",
        "adapters_evaluated": [
            {"chain": "Bitcoin", "open_source_option": "Bitcoin Core (MIT) self-hosted node", "status": "EVALUATED_OFFLINE"},
            {"chain": "Ethereum / EVM", "open_source_option": "Blockscout (GPL-3.0) self-hosted indexer", "status": "EVALUATED_OFFLINE"},
            {"chain": "TRON (USDT TRC-20)", "open_source_option": "Official TRON FullNode + Exchange CSV import", "status": "OFFLINE_CSV_ACTIVE"},
        ],
        "wallets": [{**w, "total_in": str(w["total_in"]), "total_out": str(w["total_out"])} for w in wallets.values()],
        "edges": edges,
    }


@router.get("/common-cases/{case_id}/movement-alerts")
def list_movement_alerts(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    alerts = db.execute(
        select(FinMovementAlert).where(FinMovementAlert.case_id == case_id).order_by(FinMovementAlert.urgency_score.desc())
    ).scalars().all()
    return {
        "case_ref": c.case_ref,
        "live_feed_disclaimer": "Alerts reflect newly imported/refreshed files only — NO false real-time bank or private-wallet visibility claimed (§7).",
        "alerts": [
            {
                "alert_id": a.alert_id, "account_or_wallet": a.account_or_wallet,
                "change_type": a.change_type, "amount": a.amount,
                "previous_state": a.previous_state, "new_state": a.new_state,
                "source_ref": a.source_ref, "data_freshness_ts": a.data_freshness_ts,
                "urgency_score": a.urgency_score, "rationale": a.rationale,
                "recommended_action": a.recommended_action, "ack_status": a.ack_status,
                "assigned_to": a.assigned_to,
            }
            for a in alerts
        ],
    }


@router.post("/movement-alerts/{alert_id}/ack")
def ack_movement_alert(alert_id: str, user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR")), db: Session = Depends(get_db)):
    a = db.execute(select(FinMovementAlert).where(FinMovementAlert.alert_id == alert_id)).scalar_one_or_none()
    if not a:
        raise HTTPException(status_code=404, detail="ALERT_NOT_FOUND")
    a.ack_status = "ACKNOWLEDGED"
    db.commit()
    record_audit(db, module_name="CORE", action_type="MOVEMENT_ALERT_ACK", user_id=user.user_id, actor_role=user.role, case_ref=a.case_ref, details={"alert_id": a.alert_id})
    return {"alert_id": a.alert_id, "ack_status": a.ack_status}


@router.get("/common-cases/{case_id}/geospatial")
def get_geospatial_observations(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    rows = db.execute(select(FinGeospatialObs).where(FinGeospatialObs.case_id == case_id)).scalars().all()
    return {
        "case_ref": c.case_ref,
        "map_tiles_mode": "OFFLINE_VECTOR_ONLY (MAP_TILES flag OFF — NC-2)",
        "caveat": "Branch, ATM, cell tower, and IP geolocation points carry explicit uncertainty and NEVER prove a suspect's exact physical location (§9).",
        "points": [
            {
                "obs_id": o.obs_id, "kind": o.kind, "label": o.label, "district": o.district,
                "lat": o.lat, "lng": o.lng, "accuracy_meters": o.accuracy_meters,
                "precision_class": o.precision_class, "source_ref": o.source_ref,
                "observed_ts": o.observed_ts, "verification_status": o.verification_status,
                "caveat_note": o.caveat_note,
            }
            for o in rows
        ],
    }
