"""FR-FIN-01..12 Financial Investigation, Fund-Flow, Hold/Freeze/Seizure, Bank Requests & Grievance/Restoration.

Strictly enforces:
- Exact Decimal arithmetic reconciliation (zero floats!)
- Multi-victim competing claims flagged honestly (ZERO auto-allocation)
- Money-mule patterns labelled as indicators only (never guilt conclusions)
- Manual CFCFRMS/NCRP references unless approved live API exists
- Station-isolated RBAC reusing _assert_case_access
"""
from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.core.audit import record_audit
from app.core.auth import get_current_user, require_roles
from app.core.db import Base, get_db
from app.core.models import User
from app.core.station_ops import _assert_case_access
from app.core.stations import CommonCase

router = APIRouter(prefix="/api/core", tags=["financial-fr-fin"])

ACCOUNT_STATUSES = (
    "REPORTED",
    "UNDER_VERIFICATION",
    "HOLD_REQUESTED",
    "HOLD_CONFIRMED_BY_BANK",
    "DEBIT_FREEZE",
    "SEIZURE_ORDER",
    "RELEASED_DEFROZEN",
    "DISPUTED",
    "UNKNOWN",
)
LEG_STATUSES = ("TRACED", "HELD", "SEIZED", "REVERSED", "REFUNDED", "UNTRACED", "DISPUTED")
CHANNELS = ("UPI", "IMPS", "NEFT", "RTGS", "CARD", "WALLET", "CRYPTO", "CASH_OUT", "GATEWAY")
GRIEVANCE_STAGES = (
    "GRIEVANCE_FILED",
    "ACCOUNT_HOLDER_REPRESENTATION",
    "PROPORTIONALITY_REVIEW",
    "COURT_DIRECTION",
    "INTERIM_CUSTODY",
    "VICTIM_RESTORATION",
)


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _uid() -> str:
    return str(uuid4())


def _dec(val: str | int | float | None) -> Decimal:
    try:
        return Decimal(str(val or "0")).quantize(Decimal("0.01"))
    except Exception:
        raise HTTPException(status_code=400, detail="INVALID_DECIMAL_AMOUNT")


# ---------------------------------------------------------------------------
# ORM Models
# ---------------------------------------------------------------------------

class FinTransaction(Base):
    __tablename__ = "fin_transactions"

    tx_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), ForeignKey("core_common_cases.case_id", ondelete="CASCADE"), index=True)
    case_ref: Mapped[str] = mapped_column(String(80))
    station_id: Mapped[str] = mapped_column(String(64), index=True)
    victim_ref: Mapped[str] = mapped_column(String(64), default="VICTIM-1")
    layer_no: Mapped[int] = mapped_column(Integer, default=1)
    tx_timestamp: Mapped[str] = mapped_column(String(48))
    amount: Mapped[str] = mapped_column(String(32))  # Exact Decimal string
    fee_amount: Mapped[str] = mapped_column(String(32), default="0.00")
    currency: Mapped[str] = mapped_column(String(8), default="INR")
    channel: Mapped[str] = mapped_column(String(24), default="UPI")
    bank_name: Mapped[str] = mapped_column(String(120), default="")
    utr_rrn: Mapped[str] = mapped_column(String(80), default="")
    source_identifier: Mapped[str] = mapped_column(String(160))
    dest_identifier: Mapped[str] = mapped_column(String(160))
    leg_status: Mapped[str] = mapped_column(String(24), default="TRACED")
    is_reversal: Mapped[bool] = mapped_column(Boolean, default=False)
    evidence_source: Mapped[str] = mapped_column(Text)
    created_by: Mapped[str] = mapped_column(String(128))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class FinAccountStatus(Base):
    __tablename__ = "fin_account_statuses"

    acct_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), ForeignKey("core_common_cases.case_id", ondelete="CASCADE"), index=True)
    station_id: Mapped[str] = mapped_column(String(64), index=True)
    identifier: Mapped[str] = mapped_column(String(160), index=True)
    bank_name: Mapped[str] = mapped_column(String(120), default="")
    status: Mapped[str] = mapped_column(String(32), default="REPORTED")
    mule_indicator_note: Mapped[str] = mapped_column(Text, default="Indicator only — not a guilt conclusion.")
    updated_by: Mapped[str] = mapped_column(String(128))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)


class FinBankRequest(Base):
    __tablename__ = "fin_bank_requests"

    req_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), ForeignKey("core_common_cases.case_id", ondelete="CASCADE"), index=True)
    station_id: Mapped[str] = mapped_column(String(64), index=True)
    institution_name: Mapped[str] = mapped_column(String(160))
    statutory_basis: Mapped[str] = mapped_column(String(160), default="Draft u/s 94/106 BNSS (pending legal review)")
    cfcfrms_ref: Mapped[str | None] = mapped_column(String(80), nullable=True)  # Manual ref entry
    dispatch_channel: Mapped[str] = mapped_column(String(64), default="MANUAL_OFFICIAL_EMAIL")
    ack_status: Mapped[str] = mapped_column(String(32), default="DRAFT")  # DRAFT | DISPATCHED | ACKNOWLEDGED | RESPONDED | OVERDUE
    deadline_at: Mapped[str | None] = mapped_column(String(48), nullable=True)
    issuing_officer: Mapped[str] = mapped_column(String(128))
    approved_by: Mapped[str | None] = mapped_column(String(128), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class FinGrievance(Base):
    __tablename__ = "fin_grievances"

    grievance_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), ForeignKey("core_common_cases.case_id", ondelete="CASCADE"), index=True)
    station_id: Mapped[str] = mapped_column(String(64), index=True)
    account_identifier: Mapped[str] = mapped_column(String(160))
    stage: Mapped[str] = mapped_column(String(40), default="GRIEVANCE_FILED")
    applicant_note: Mapped[str] = mapped_column(Text)
    court_direction_ref: Mapped[str | None] = mapped_column(String(120), nullable=True)
    restoration_amount: Mapped[str] = mapped_column(String(32), default="0.00")
    auto_allocated: Mapped[bool] = mapped_column(Boolean, default=False)  # Always False (FR-FIN-11)
    updated_by: Mapped[str] = mapped_column(String(128))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


# ---------------------------------------------------------------------------
# Seed (Synthetic multi-victim split/hold/grievance trail for Chennai case)
# ---------------------------------------------------------------------------

def seed_financial_ops(db: Session) -> None:
    if db.execute(select(FinTransaction)).scalars().first():
        return
    chn_case = db.execute(select(CommonCase).where(CommonCase.case_ref == "TN-SYN-CHN-2026-0001")).scalar_one_or_none()
    if not chn_case:
        return
    cid, cref, sid = chn_case.case_id, chn_case.case_ref, chn_case.station_id
    db.add_all([
        FinTransaction(
            case_id=cid, case_ref=cref, station_id=sid, victim_ref="VICTIM-01",
            layer_no=1, tx_timestamp="2026-12-19T10:15:00+05:30", amount="25000.00", fee_amount="0.00",
            channel="UPI", bank_name="DemoBank A", utr_rrn="UTR-SYN-4401001",
            source_identifier="victim01@okdemo", dest_identifier="sbi.verify@okhdfcbank",
            leg_status="HELD", evidence_source="Synthetic NCRP-2026-TN-9001 bank row 1", created_by="chn.io@demo.local",
        ),
        FinTransaction(
            case_id=cid, case_ref=cref, station_id=sid, victim_ref="VICTIM-02",
            layer_no=1, tx_timestamp="2026-12-19T11:40:00+05:30", amount="15000.00", fee_amount="0.00",
            channel="UPI", bank_name="DemoBank B", utr_rrn="UTR-SYN-4401002",
            source_identifier="victim02@okdemo", dest_identifier="sbi.verify@okhdfcbank",
            leg_status="SEIZED", evidence_source="Synthetic competing claim intake row 2", created_by="chn.io@demo.local",
        ),
        FinTransaction(
            case_id=cid, case_ref=cref, station_id=sid, victim_ref="VICTIM-01",
            layer_no=2, tx_timestamp="2026-12-19T12:05:00+05:30", amount="10000.00", fee_amount="15.00",
            channel="IMPS", bank_name="DemoBank C", utr_rrn="UTR-SYN-4401003",
            source_identifier="sbi.verify@okhdfcbank", dest_identifier="ACCT-SYN-L2-9910",
            leg_status="UNTRACED", evidence_source="Synthetic layer-2 split statement", created_by="chn.io@demo.local",
        ),
        FinTransaction(
            case_id=cid, case_ref=cref, station_id=sid, victim_ref="VICTIM-01",
            layer_no=2, tx_timestamp="2026-12-20T09:10:00+05:30", amount="5000.00", fee_amount="0.00",
            channel="UPI", bank_name="DemoBank A", utr_rrn="UTR-SYN-4401004",
            source_identifier="sbi.verify@okhdfcbank", dest_identifier="victim01@okdemo",
            leg_status="REVERSED", is_reversal=True, evidence_source="Synthetic reversal credit memo", created_by="chn.io@demo.local",
        ),
    ])
    db.add_all([
        FinAccountStatus(
            case_id=cid, station_id=sid, identifier="sbi.verify@okhdfcbank", bank_name="DemoBank (Synthetic)",
            status="HOLD_CONFIRMED_BY_BANK", mule_indicator_note="Shared destination across 2 synthetic victims — indicator only, not guilt conclusion.",
            updated_by="chn.io@demo.local",
        ),
        FinAccountStatus(
            case_id=cid, station_id=sid, identifier="ACCT-SYN-L2-9910", bank_name="DemoBank C (Synthetic)",
            status="DEBIT_FREEZE", mule_indicator_note="Layer-2 pass-through account — indicator only pending KYC.",
            updated_by="chn.sup@demo.local",
        ),
    ])
    db.add(
        FinBankRequest(
            case_id=cid, station_id=sid, institution_name="DemoBank Nodal Officer (Synthetic)",
            statutory_basis="Draft u/s 94/106 BNSS (pending legal review)", cfcfrms_ref="CFCFRMS-MANUAL-SYN-901",
            dispatch_channel="MANUAL_OFFICIAL_EMAIL", ack_status="ACKNOWLEDGED",
            deadline_at=(_utcnow() + timedelta(days=3)).strftime("%Y-%m-%d"),
            issuing_officer="chn.io@demo.local", approved_by="chn.sup@demo.local",
        )
    )
    db.add(
        FinGrievance(
            case_id=cid, station_id=sid, account_identifier="ACCT-SYN-L2-9910",
            stage="ACCOUNT_HOLDER_REPRESENTATION",
            applicant_note="Synthetic representation disputing full debit freeze; requesting proportionality review.",
            court_direction_ref=None, restoration_amount="0.00", auto_allocated=False,
            updated_by="chn.io@demo.local",
        )
    )
    db.commit()


# ---------------------------------------------------------------------------
# Request Schemas
# ---------------------------------------------------------------------------

class AddTxReq(BaseModel):
    victim_ref: str = "VICTIM-01"
    layer_no: int = 1
    tx_timestamp: str = "2026-12-23T12:00:00+05:30"
    amount: str
    fee_amount: str = "0.00"
    channel: str = "UPI"
    bank_name: str = ""
    utr_rrn: str = ""
    source_identifier: str = Field(min_length=2, max_length=160)
    dest_identifier: str = Field(min_length=2, max_length=160)
    leg_status: str = "TRACED"
    is_reversal: bool = False
    evidence_source: str = Field(min_length=3, max_length=500)


class UpsertAcctStatusReq(BaseModel):
    identifier: str = Field(min_length=2, max_length=160)
    bank_name: str = ""
    status: str
    mule_indicator_note: str = "Indicator only — not a guilt conclusion."


class AddBankReq(BaseModel):
    institution_name: str = Field(min_length=2, max_length=160)
    statutory_basis: str = "Draft u/s 94/106 BNSS (pending legal review)"
    cfcfrms_ref: str | None = None
    ack_status: str = "DRAFT"


class AddGrievanceReq(BaseModel):
    account_identifier: str = Field(min_length=2, max_length=160)
    stage: str = "GRIEVANCE_FILED"
    applicant_note: str = Field(min_length=5, max_length=1000)
    court_direction_ref: str | None = None
    restoration_amount: str = "0.00"


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@router.get("/common-cases/{case_id}/financial")
def get_case_financials(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)

    txs = db.execute(select(FinTransaction).where(FinTransaction.case_id == case_id).order_by(FinTransaction.layer_no, FinTransaction.created_at)).scalars().all()
    accts = db.execute(select(FinAccountStatus).where(FinAccountStatus.case_id == case_id)).scalars().all()
    reqs = db.execute(select(FinBankRequest).where(FinBankRequest.case_id == case_id)).scalars().all()
    grvs = db.execute(select(FinGrievance).where(FinGrievance.case_id == case_id)).scalars().all()

    # Exact Decimal Reconciliation (FR-FIN-04) + Competing Claims (FR-FIN-11)
    # Layer-1 reported vs Layer-1 disposition (held + seized + l1_reversed + l1_untraced);
    # Layer-2+ downstream split/reversal hops tracked separately to avoid double-counting.
    l1_txs = [t for t in txs if t.layer_no == 1 and not t.is_reversal]
    l1_reported = sum((_dec(t.amount) for t in l1_txs), Decimal("0.00"))
    held = sum((_dec(t.amount) for t in l1_txs if t.leg_status == "HELD"), Decimal("0.00"))
    seized = sum((_dec(t.amount) for t in l1_txs if t.leg_status == "SEIZED"), Decimal("0.00"))
    l1_reversed = sum((_dec(t.amount) for t in l1_txs if t.leg_status in ("REVERSED", "REFUNDED")), Decimal("0.00"))
    l1_untraced = sum((_dec(t.amount) for t in l1_txs if t.leg_status == "UNTRACED"), Decimal("0.00"))
    downstream_reversed = sum((_dec(t.amount) for t in txs if t.layer_no > 1 and (t.is_reversal or t.leg_status in ("REVERSED", "REFUNDED"))), Decimal("0.00"))
    downstream_untraced = sum((_dec(t.amount) for t in txs if t.layer_no > 1 and not t.is_reversal and t.leg_status == "UNTRACED"), Decimal("0.00"))
    fees = sum((_dec(t.fee_amount) for t in txs), Decimal("0.00"))
    reversed_amt = l1_reversed + downstream_reversed
    untraced = downstream_untraced + l1_untraced
    unexplained = l1_reported - (held + seized + l1_reversed + l1_untraced)

    dest_victims: dict[str, set[str]] = {}
    for t in txs:
        if t.layer_no == 1 and not t.is_reversal:
            dest_victims.setdefault(t.dest_identifier, set()).add(t.victim_ref)
    competing = [
        {"account": acct, "victims": sorted(vs), "note": "Multiple victims claim held funds — ZERO auto-allocation (FR-FIN-11)."}
        for acct, vs in dest_victims.items()
        if len(vs) > 1
    ]

    gaps: list[str] = []
    if any(r.ack_status in ("DRAFT", "OVERDUE") for r in reqs):
        gaps.append("One or more bank/intermediary requests lack acknowledgement.")
    if any(a.status == "DISPUTED" for a in accts):
        gaps.append("Account hold status is disputed.")
    if competing:
        gaps.append("Competing multi-victim claims detected; requires judicial/proportionality order.")
    if unexplained != Decimal("0.00"):
        gaps.append(f"Unexplained delta of INR {unexplained} across layers.")

    return {
        "case_ref": c.case_ref,
        "station_id": c.station_id,
        "cfcfrms_api_status": "UNAVAILABLE (manual reference entry only — FR-FIN-07)",
        "reconciliation": {
            "layer1_reported": str(l1_reported),
            "held": str(held),
            "seized": str(seized),
            "reversed_or_refunded": str(reversed_amt),
            "untraced": str(untraced),
            "fees": str(fees),
            "unexplained_delta": str(unexplained),
            "balanced": unexplained == Decimal("0.00"),
        },
        "competing_claims": competing,
        "unresolved_gaps": gaps,
        "transactions": [
            {
                "tx_id": t.tx_id, "victim_ref": t.victim_ref, "layer_no": t.layer_no, "tx_timestamp": t.tx_timestamp,
                "amount": t.amount, "fee_amount": t.fee_amount, "currency": t.currency, "channel": t.channel,
                "bank_name": t.bank_name, "utr_rrn": t.utr_rrn, "source_identifier": t.source_identifier,
                "dest_identifier": t.dest_identifier, "leg_status": t.leg_status, "is_reversal": t.is_reversal,
                "evidence_source": t.evidence_source,
            }
            for t in txs
        ],
        "account_statuses": [
            {
                "acct_id": a.acct_id, "identifier": a.identifier, "bank_name": a.bank_name,
                "status": a.status, "mule_indicator_note": a.mule_indicator_note, "updated_by": a.updated_by,
            }
            for a in accts
        ],
        "bank_requests": [
            {
                "req_id": r.req_id, "institution_name": r.institution_name, "statutory_basis": r.statutory_basis,
                "cfcfrms_ref": r.cfcfrms_ref, "dispatch_channel": r.dispatch_channel, "ack_status": r.ack_status,
                "deadline_at": r.deadline_at, "issuing_officer": r.issuing_officer, "approved_by": r.approved_by,
            }
            for r in reqs
        ],
        "grievances": [
            {
                "grievance_id": g.grievance_id, "account_identifier": g.account_identifier, "stage": g.stage,
                "applicant_note": g.applicant_note, "court_direction_ref": g.court_direction_ref,
                "restoration_amount": g.restoration_amount, "auto_allocated": g.auto_allocated,
            }
            for g in grvs
        ],
    }


@router.post("/common-cases/{case_id}/financial/transactions")
def add_financial_tx(
    case_id: str,
    body: AddTxReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "PATROL_ANALYST", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    ch = body.channel.upper()
    if ch not in CHANNELS:
        raise HTTPException(status_code=400, detail="INVALID_CHANNEL")
    lst = body.leg_status.upper()
    if lst not in LEG_STATUSES:
        raise HTTPException(status_code=400, detail="INVALID_LEG_STATUS")
    tx = FinTransaction(
        case_id=c.case_id, case_ref=c.case_ref, station_id=c.station_id,
        victim_ref=body.victim_ref, layer_no=max(1, body.layer_no),
        tx_timestamp=body.tx_timestamp, amount=str(_dec(body.amount)), fee_amount=str(_dec(body.fee_amount)),
        channel=ch, bank_name=body.bank_name, utr_rrn=body.utr_rrn,
        source_identifier=body.source_identifier, dest_identifier=body.dest_identifier,
        leg_status=lst, is_reversal=body.is_reversal, evidence_source=body.evidence_source,
        created_by=user.username,
    )
    db.add(tx)
    db.commit()
    record_audit(db, module_name="CORE", action_type="FIN_TX_RECORDED", user_id=user.user_id, actor_role=user.role, case_ref=c.case_ref, details={"tx_id": tx.tx_id, "amount": tx.amount, "leg_status": lst})
    return {"tx_id": tx.tx_id}


@router.post("/common-cases/{case_id}/financial/account-status")
def set_account_status(
    case_id: str,
    body: UpsertAcctStatusReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    st = body.status.upper()
    if st not in ACCOUNT_STATUSES:
        raise HTTPException(status_code=400, detail=f"INVALID_ACCOUNT_STATUS: {ACCOUNT_STATUSES}")
    acct = db.execute(select(FinAccountStatus).where(FinAccountStatus.case_id == case_id, FinAccountStatus.identifier == body.identifier)).scalar_one_or_none()
    if acct:
        acct.status = st
        acct.mule_indicator_note = body.mule_indicator_note
        acct.updated_by = user.username
    else:
        acct = FinAccountStatus(
            case_id=c.case_id, station_id=c.station_id, identifier=body.identifier,
            bank_name=body.bank_name, status=st, mule_indicator_note=body.mule_indicator_note, updated_by=user.username,
        )
        db.add(acct)
    db.commit()
    record_audit(db, module_name="CORE", action_type="FIN_ACCOUNT_STATUS_UPDATED", user_id=user.user_id, actor_role=user.role, case_ref=c.case_ref, details={"identifier": body.identifier, "status": st})
    return {"acct_id": acct.acct_id, "status": st}


@router.post("/common-cases/{case_id}/financial/bank-requests")
def add_bank_request(
    case_id: str,
    body: AddBankReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    req = FinBankRequest(
        case_id=c.case_id, station_id=c.station_id, institution_name=body.institution_name,
        statutory_basis=body.statutory_basis, cfcfrms_ref=body.cfcfrms_ref,
        ack_status=body.ack_status.upper(), deadline_at=(_utcnow() + timedelta(days=3)).strftime("%Y-%m-%d"),
        issuing_officer=user.username,
    )
    db.add(req)
    db.commit()
    return {"req_id": req.req_id, "ack_status": req.ack_status}


@router.post("/common-cases/{case_id}/financial/grievances")
def add_grievance(
    case_id: str,
    body: AddGrievanceReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR", "LEGAL_CELL")),
    db: Session = Depends(get_db),
):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    stg = body.stage.upper()
    if stg not in GRIEVANCE_STAGES:
        raise HTTPException(status_code=400, detail=f"INVALID_GRIEVANCE_STAGE: {GRIEVANCE_STAGES}")
    g = FinGrievance(
        case_id=c.case_id, station_id=c.station_id, account_identifier=body.account_identifier,
        stage=stg, applicant_note=body.applicant_note, court_direction_ref=body.court_direction_ref,
        restoration_amount=str(_dec(body.restoration_amount)), auto_allocated=False, updated_by=user.username,
    )
    db.add(g)
    db.commit()
    record_audit(db, module_name="CORE", action_type="FIN_GRIEVANCE_RECORDED", user_id=user.user_id, actor_role=user.role, case_ref=c.case_ref, details={"stage": stg, "account": body.account_identifier})
    return {"grievance_id": g.grievance_id, "stage": stg, "auto_allocated": False}
