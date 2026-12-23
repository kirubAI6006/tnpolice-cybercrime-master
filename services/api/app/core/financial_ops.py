"""FR-FIN-01..12 Financial Investigation, Fund-Flow, Hold/Freeze/Seizure, Bank Requests & Grievance/Restoration.

Strictly enforces:
- Exact Decimal arithmetic reconciliation (zero floats!)
- Multi-victim competing claims flagged honestly (ZERO auto-allocation)
- Money-mule patterns labelled as indicators only (never guilt conclusions)
- Manual CFCFRMS/NCRP references unless approved live API exists
- Station-isolated RBAC reusing _assert_case_access
"""
from __future__ import annotations

import csv
import io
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
        FinTransaction(
            case_id=cid, case_ref=cref, station_id=sid, victim_ref="VICTIM-01",
            layer_no=2, tx_timestamp="2026-12-19T12:22:00+05:30", amount="6500.00", fee_amount="25.00",
            channel="GATEWAY", bank_name="DemoPay Escrow", utr_rrn="UTR-SYN-4401005",
            source_identifier="sbi.verify@okhdfcbank", dest_identifier="PAYGW-ESCROW-04",
            leg_status="HELD", evidence_source="Synthetic gateway hold log", created_by="chn.io@demo.local",
        ),
        FinTransaction(
            case_id=cid, case_ref=cref, station_id=sid, victim_ref="VICTIM-01",
            layer_no=3, tx_timestamp="2026-12-19T13:05:00+05:30", amount="10000.00", fee_amount="10.00",
            channel="IMPS", bank_name="DemoBank D", utr_rrn="UTR-SYN-4401006",
            source_identifier="ACCT-SYN-L2-9910", dest_identifier="ACCT-SYN-L3-7721",
            leg_status="TRACED", evidence_source="Synthetic layer-3 aggregation statement", created_by="chn.io@demo.local",
        ),
        FinTransaction(
            case_id=cid, case_ref=cref, station_id=sid, victim_ref="VICTIM-01",
            layer_no=3, tx_timestamp="2026-12-19T13:18:00+05:30", amount="6500.00", fee_amount="0.00",
            channel="NEFT", bank_name="DemoBank D", utr_rrn="UTR-SYN-4401007",
            source_identifier="PAYGW-ESCROW-04", dest_identifier="ACCT-SYN-L3-7721",
            leg_status="TRACED", evidence_source="Synthetic settlement merge row", created_by="chn.io@demo.local",
        ),
        FinTransaction(
            case_id=cid, case_ref=cref, station_id=sid, victim_ref="VICTIM-01",
            layer_no=4, tx_timestamp="2026-12-19T14:40:00+05:30", amount="9000.00", fee_amount="120.00",
            channel="CRYPTO", bank_name="Offshore VASP (Synthetic)", utr_rrn="TXH-SYN-TRC20-88A",
            source_identifier="ACCT-SYN-L3-7721", dest_identifier="CRYPTO-TRC20-OFFRAMP",
            leg_status="UNTRACED", evidence_source="Synthetic P2P crypto off-ramp indicator", created_by="chn.io@demo.local",
        ),
        FinTransaction(
            case_id=cid, case_ref=cref, station_id=sid, victim_ref="VICTIM-01",
            layer_no=4, tx_timestamp="2026-12-19T15:10:00+05:30", amount="5500.00", fee_amount="0.00",
            channel="CASH_OUT", bank_name="ATM Switch (Synthetic)", utr_rrn="ATM-MDU-0912",
            source_identifier="ACCT-SYN-L3-7721", dest_identifier="ATM-CASHOUT-MDU-09",
            leg_status="UNTRACED", evidence_source="Synthetic ATM withdrawal alert", created_by="chn.io@demo.local",
        ),
        FinTransaction(
            case_id=cid, case_ref=cref, station_id=sid, victim_ref="VICTIM-01",
            layer_no=4, tx_timestamp="2026-12-19T15:45:00+05:30", amount="2000.00", fee_amount="0.00",
            channel="UPI", bank_name="DemoBank A", utr_rrn="UTR-SYN-4401009",
            source_identifier="ACCT-SYN-L3-7721", dest_identifier="sbi.verify@okhdfcbank",
            leg_status="DISPUTED", evidence_source="Synthetic round-trip cycle indicator", created_by="chn.io@demo.local",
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
        FinAccountStatus(
            case_id=cid, station_id=sid, identifier="PAYGW-ESCROW-04", bank_name="DemoPay Gateway",
            status="HOLD_REQUESTED", mule_indicator_note="Settlement escrow hold requested — awaiting nodal confirmation.",
            updated_by="chn.io@demo.local",
        ),
        FinAccountStatus(
            case_id=cid, station_id=sid, identifier="CRYPTO-TRC20-OFFRAMP", bank_name="Unverified VASP",
            status="UNKNOWN", mule_indicator_note="Potential crypto exit rail — FIU/VASP requisition required.",
            updated_by="chn.io@demo.local",
        ),
        FinAccountStatus(
            case_id=cid, station_id=sid, identifier="ATM-CASHOUT-MDU-09", bank_name="ATM Switch (Synthetic)",
            status="REPORTED", mule_indicator_note="Cash-out location flagged — CCTV preservation requisition drafted.",
            updated_by="chn.io@demo.local",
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


class ImportCsvReq(BaseModel):
    csv_text: str = Field(min_length=5, max_length=250_000)
    evidence_source: str = "BANK_STATEMENT_CSV"
    default_layer_no: int = 2


@router.post("/common-cases/{case_id}/financial/transactions/import-csv")
def import_financial_csv(
    case_id: str,
    body: ImportCsvReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "PATROL_ANALYST", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    """Import bank/UPI CSV statement into trail legs with exact Decimal validation & zero silent row drops."""
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    reader = csv.DictReader(io.StringIO(body.csv_text.strip()))
    accepted: list[str] = []
    rejected_rows: list[dict] = []
    for idx, raw in enumerate(reader, start=2):
        row = {(k or "").strip().lower(): (v or "").strip() for k, v in raw.items()}
        src = row.get("source_identifier") or row.get("source") or row.get("from_account") or row.get("from") or ""
        dst = row.get("dest_identifier") or row.get("dest") or row.get("to_account") or row.get("to") or ""
        raw_amt = (row.get("amount") or "").replace(",", "").replace("₹", "").strip()
        if not src or not dst:
            rejected_rows.append({"row": idx, "reason": "MISSING_SOURCE_OR_DEST", "preview": f"{src}->{dst}"})
            continue
        try:
            amt = Decimal(raw_amt)
            if amt <= 0:
                raise ValueError("non-positive")
        except Exception:
            rejected_rows.append({"row": idx, "reason": "INVALID_AMOUNT", "preview": raw_amt[:40]})
            continue
        ch = (row.get("channel") or "IMPS").upper()
        if ch not in CHANNELS:
            ch = "OTHER"
        lst = (row.get("leg_status") or "UNTRACED").upper()
        if lst not in LEG_STATUSES:
            lst = "UNTRACED"
        try:
            lno = max(1, int(row.get("layer_no") or body.default_layer_no))
        except ValueError:
            lno = max(1, body.default_layer_no)
        fee_raw = (row.get("fee_amount") or "0").replace(",", "").strip() or "0"
        try:
            fee_amt = Decimal(fee_raw)
        except Exception:
            fee_amt = Decimal("0.00")
        tx = FinTransaction(
            case_id=c.case_id,
            case_ref=c.case_ref,
            station_id=c.station_id,
            victim_ref=row.get("victim_ref") or "VICTIM-CSV",
            layer_no=lno,
            tx_timestamp=row.get("tx_timestamp") or row.get("timestamp") or _utcnow().isoformat(),
            amount=str(amt.quantize(Decimal("0.01"))),
            fee_amount=str(fee_amt.quantize(Decimal("0.01"))),
            channel=ch,
            bank_name=row.get("bank_name") or "",
            utr_rrn=row.get("utr_rrn") or row.get("utr") or "",
            source_identifier=src,
            dest_identifier=dst,
            leg_status=lst,
            is_reversal=(row.get("is_reversal", "").lower() in ("true", "1", "yes")),
            evidence_source=body.evidence_source,
            created_by=user.username,
        )
        db.add(tx)
        db.flush()
        accepted.append(tx.tx_id)
    db.commit()
    record_audit(
        db, module_name="CORE", action_type="FIN_CSV_IMPORTED",
        user_id=user.user_id, actor_role=user.role, case_ref=c.case_ref,
        details={"accepted": len(accepted), "rejected": len(rejected_rows), "source": body.evidence_source},
    )
    return {"accepted_count": len(accepted), "accepted_tx_ids": accepted, "rejected_count": len(rejected_rows), "rejected_rows": rejected_rows}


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


# ---------------------------------------------------------------------------
# End-to-End Multi-Layer Crime Origin -> Destination Trail Graph
# ---------------------------------------------------------------------------

def _classify_node_kind(ident: str, layer: int, channels_in: set[str], is_rev_dest: bool) -> str:
    low = ident.lower()
    if layer == 0:
        return "VICTIM_ORIGIN"
    if is_rev_dest:
        return "REFUND_REVERSAL"
    if "crypto" in low or "trc20" in low or "CRYPTO" in channels_in:
        return "CRYPTO_BRIDGE"
    if "atm" in low or "cash" in low or "CASH_OUT" in channels_in:
        return "ATM_CASHOUT"
    if "paygw" in low or "escrow" in low or "GATEWAY" in channels_in:
        return "GATEWAY_ESCROW"
    if "@" in low:
        return "UPI_MULE"
    return "BANK_ACCOUNT"


@router.get("/common-cases/{case_id}/trail-layers")
def get_case_trail_layers(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Deterministic BFS layer graph showing where every crime started (L0) -> splits/merges/cycles -> current endpoint."""
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)

    txs = db.execute(
        select(FinTransaction).where(FinTransaction.case_id == case_id).order_by(FinTransaction.layer_no, FinTransaction.tx_timestamp, FinTransaction.created_at)
    ).scalars().all()
    acct_map = {
        a.identifier: {
            "status": a.status,
            "bank_name": a.bank_name,
            "mule_indicator_note": a.mule_indicator_note,
        }
        for a in db.execute(select(FinAccountStatus).where(FinAccountStatus.case_id == case_id)).scalars().all()
    }

    # Build adjacency & node accounting using exact Decimal
    node_layer: dict[str, int] = {}
    in_deg: dict[str, int] = {}
    out_deg: dict[str, int] = {}
    in_flow: dict[str, Decimal] = {}
    out_flow: dict[str, Decimal] = {}
    adj: dict[str, list[FinTransaction]] = {}
    rev_adj: dict[str, list[FinTransaction]] = {}
    channels_in: dict[str, set[str]] = {}
    victims_at: dict[str, set[str]] = {}
    rev_dests: set[str] = set()

    for t in txs:
        src, dst = t.source_identifier, t.dest_identifier
        amt = _dec(t.amount)
        # Assign minimum known layer; reversals keep source->victim edge labeled as cycle/reversal
        if t.layer_no == 1 and not t.is_reversal:
            node_layer[src] = 0
        else:
            node_layer.setdefault(src, max(0, t.layer_no - 1))
        if not t.is_reversal:
            prev_dst_layer = node_layer.get(dst)
            cand_layer = t.layer_no
            if prev_dst_layer is None:
                node_layer[dst] = cand_layer
        else:
            rev_dests.add(dst)

        in_deg[dst] = in_deg.get(dst, 0) + 1
        out_deg[src] = out_deg.get(src, 0) + 1
        in_flow[dst] = in_flow.get(dst, Decimal("0.00")) + amt
        out_flow[src] = out_flow.get(src, Decimal("0.00")) + amt
        adj.setdefault(src, []).append(t)
        rev_adj.setdefault(dst, []).append(t)
        channels_in.setdefault(dst, set()).add(t.channel)
        if t.layer_no == 1 and not t.is_reversal:
            victims_at.setdefault(dst, set()).add(t.victim_ref)

    all_ids = sorted(set(node_layer.keys()) | set(in_deg.keys()) | set(out_deg.keys()), key=lambda x: (node_layer.get(x, 0), x))
    max_layer = max((node_layer.get(x, 0) for x in all_ids), default=0)

    # Detect cycles (back-edge: dst layer <= src layer & not origin)
    edges_out = []
    cycles = []
    for t in txs:
        sl = node_layer.get(t.source_identifier, 0)
        dl = node_layer.get(t.dest_identifier, sl + 1)
        is_cycle = (dl <= sl) and not t.is_reversal
        e = {
            "edge_id": t.tx_id,
            "source": t.source_identifier,
            "target": t.dest_identifier,
            "layer": t.layer_no,
            "amount": t.amount,
            "fee_amount": t.fee_amount,
            "channel": t.channel,
            "utr_rrn": t.utr_rrn,
            "tx_timestamp": t.tx_timestamp,
            "leg_status": t.leg_status,
            "is_reversal": t.is_reversal,
            "is_cycle": is_cycle,
            "victim_ref": t.victim_ref,
            "evidence_source": t.evidence_source,
        }
        edges_out.append(e)
        if is_cycle:
            cycles.append({"edge_id": t.tx_id, "from": t.source_identifier, "to": t.dest_identifier, "amount": t.amount})

    nodes_out = []
    origin_ids = []
    terminal_ids = []
    for nid in all_ids:
        lyr = node_layer.get(nid, 0)
        inf = in_flow.get(nid, Decimal("0.00"))
        outf = out_flow.get(nid, Decimal("0.00"))
        non_rev_out = [e for e in edges_out if e["source"] == nid and not e["is_cycle"] and not e["is_reversal"]]
        is_origin = lyr == 0
        is_terminal = len(non_rev_out) == 0 and not is_origin
        if is_origin:
            origin_ids.append(nid)
        if is_terminal:
            terminal_ids.append(nid)
        ameta = acct_map.get(nid, {"status": "VICTIM_SOURCE" if is_origin else "UNKNOWN", "bank_name": "", "mule_indicator_note": "Indicator only — not a guilt conclusion."})
        nkind = _classify_node_kind(nid, lyr, channels_in.get(nid, set()), nid in rev_dests and not is_origin)
        nodes_out.append({
            "id": nid,
            "label": nid,
            "layer": lyr,
            "node_kind": nkind,
            "hold_status": ameta["status"],
            "bank_name": ameta["bank_name"],
            "mule_indicator_note": ameta["mule_indicator_note"],
            "in_flow": str(inf),
            "out_flow": str(outf),
            "retained": str(inf - outf if inf >= outf else Decimal("0.00")),
            "is_origin": is_origin,
            "is_split": out_deg.get(nid, 0) > 1,
            "is_merge": in_deg.get(nid, 0) > 1,
            "is_exit_terminal": is_terminal,
            "competing_victims": sorted(victims_at.get(nid, set())),
        })

    # Enumerate Origin -> Terminal linear paths (depth bounded <= 8, cycle-safe)
    paths_out = []
    def _dfs(curr: str, visited: list[str], hops: list[dict]):
        if len(paths_out) >= 30:
            return
        outs = [t for t in adj.get(curr, []) if t.dest_identifier not in visited and not t.is_reversal]
        if not outs or len(visited) >= 8:
            if len(hops) > 0:
                last_node = curr
                last_status = acct_map.get(last_node, {}).get("status", "UNKNOWN")
                last_edge = hops[-1]
                if last_edge["leg_status"] in ("SEIZED",) or last_status in ("SEIZURE_ORDER", "DEBIT_FREEZE"):
                    heading = "STOPPED_FROZEN_OR_SEIZED"
                elif last_edge["leg_status"] in ("HELD",) or "HOLD" in last_status:
                    heading = "HELD_AWAITING_CONFIRMATION"
                elif "CRYPTO" in last_node.upper():
                    heading = "EXIT_CRYPTO_OFFRAMP_RISK"
                elif "ATM" in last_node.upper() or "CASH" in last_node.upper():
                    heading = "EXIT_ATM_CASHOUT_RISK"
                else:
                    heading = "STILL_MOVING_UNTRACED"
                paths_out.append({
                    "path_id": f"P{len(paths_out)+1}",
                    "origin": visited[0],
                    "destination": last_node,
                    "hop_count": len(hops),
                    "terminal_amount": last_edge["amount"],
                    "heading_status": heading,
                    "node_sequence": list(visited),
                    "hops": list(hops),
                })
            return
        for t in outs:
            _dfs(
                t.dest_identifier,
                visited + [t.dest_identifier],
                hops + [{
                    "from": t.source_identifier,
                    "to": t.dest_identifier,
                    "amount": t.amount,
                    "channel": t.channel,
                    "utr_rrn": t.utr_rrn,
                    "leg_status": t.leg_status,
                    "layer": t.layer_no,
                }],
            )

    for oid in origin_ids:
        _dfs(oid, [oid], [])

    # Heading Summary Counts
    heading_summary = {
        "stopped_frozen_or_seized": sum(1 for p in paths_out if p["heading_status"] == "STOPPED_FROZEN_OR_SEIZED"),
        "held_awaiting_confirmation": sum(1 for p in paths_out if p["heading_status"] == "HELD_AWAITING_CONFIRMATION"),
        "crypto_offramp_risk": sum(1 for p in paths_out if p["heading_status"] == "EXIT_CRYPTO_OFFRAMP_RISK"),
        "atm_cashout_risk": sum(1 for p in paths_out if p["heading_status"] == "EXIT_ATM_CASHOUT_RISK"),
        "still_moving_untraced": sum(1 for p in paths_out if p["heading_status"] == "STILL_MOVING_UNTRACED"),
        "cycles_detected": len(cycles),
        "splits_detected": sum(1 for n in nodes_out if n["is_split"]),
        "merges_detected": sum(1 for n in nodes_out if n["is_merge"]),
    }

    return {
        "case_ref": c.case_ref,
        "station_id": c.station_id,
        "max_layer": max_layer,
        "layers": list(range(0, max_layer + 1)),
        "origin_ids": origin_ids,
        "terminal_ids": terminal_ids,
        "nodes": nodes_out,
        "edges": edges_out,
        "cycles": cycles,
        "paths": paths_out,
        "heading_summary": heading_summary,
        "note": "Deterministic BFS trail derived strictly from recorded evidence rows. Mule/exit labels are indicators only — not guilt conclusions (§33.5.12).",
    }
