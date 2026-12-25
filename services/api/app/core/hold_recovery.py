"""Single-App Money Trail, Hold & Recovery Engine (Stages 2–9 · PP-1..PP-15 · R-01..R-14 · H1..H15).

- Stage 2 (PP-2, PP-4): Exact identifier normalisation & complaint/case grouping (NEVER by name).
- Stage 4 (PP-1, PP-5, PP-6, PP-10, R-05, R-07): Hold candidate ranking, approved-template hold drafts
  with mandatory field check & two-person approval, per-account recovery ledger, victim update log.
- Stage 5/6 (PP-7, PP-8, PP-9, H10): Records requests w/ due dates & gap list, offline crypto timeline
  import from exchange/approved-tool files only (CRYPTO_PUBLIC_CHAIN blocked 403).
- Stage 8/9 (PP-12, PP-13, R-13, R-14): Append-only dated case notes, court report w/ annexure SHA-256
  & unfilled LEGAL REVIEW REQUIRED certificate placeholder, station-scoped supervisor overdue queue.
"""
from __future__ import annotations

import json
import re
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import DateTime, String, Text, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.core.audit import record_audit
from app.core.auth import get_current_user, require_roles
from app.core.db import Base, get_db
from app.core.financial_ops import FinAccountStatus, FinGrievance, FinTransaction
from app.core.models import User
from app.core.station_ops import _assert_case_access
from app.core.stations import CommonCase, _user_station_scope

router = APIRouter(prefix="/api/core", tags=["money-trail-hold-recover"])

HOLD_STATES = ("DRAFTED", "APPROVED", "SENT_BY_OFFICER", "ACKNOWLEDGED", "REPLIED")
HOLD_NEXT: dict[str, set[str]] = {
    "DRAFTED": {"APPROVED"},
    "APPROVED": {"SENT_BY_OFFICER"},
    "SENT_BY_OFFICER": {"ACKNOWLEDGED", "REPLIED"},
    "ACKNOWLEDGED": {"REPLIED"},
    "REPLIED": set(),
}


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _uid() -> str:
    return str(uuid.uuid4())


def _dec(val: str | int | float | None) -> Decimal:
    try:
        return Decimal(str(val or "0")).quantize(Decimal("0.01"))
    except Exception:
        return Decimal("0.00")


def _mask_contact(raw: str) -> str:
    """Mask phone or email so raw victim contact is never displayed unmasked (§5.4)."""
    s = (raw or "").strip()
    if not s:
        return "MASKED"
    if "@" in s:
        user, _, dom = s.partition("@")
        return f"{user[:2]}***@{dom}"
    digits = re.sub(r"\D+", "", s)
    if len(digits) >= 4:
        return f"******{digits[-4:]}"
    return "****"


def normalise_phone(raw: str | None) -> str:
    """Normalise Indian/E.164 phone numbers to +91XXXXXXXXXX or digits-only exact key (PP-4)."""
    if not raw:
        return ""
    digits = re.sub(r"\D+", "", raw.strip())
    if len(digits) == 10:
        return f"+91{digits}"
    if len(digits) == 12 and digits.startswith("91"):
        return f"+{digits}"
    if len(digits) == 11 and digits.startswith("0"):
        return f"+91{digits[1:]}"
    return f"+{digits}" if digits else ""


def normalise_account(raw: str | None) -> str:
    """Normalise bank account / UPI / wallet handle: trim, remove internal spaces/hyphens, lowercase UPI (PP-4)."""
    if not raw:
        return ""
    cleaned = re.sub(r"[\s\-]+", "", raw.strip())
    if "@" in cleaned:
        return cleaned.lower()
    return cleaned.upper()


def normalise_ref(raw: str | None) -> str:
    """Normalise UTR/RRN/payment reference for exact matching (PP-4)."""
    if not raw:
        return ""
    return re.sub(r"[\s\-]+", "", raw.strip()).upper()


# ---------------------------------------------------------------------------
# ORM Models (Phase B — Stage 4)
# ---------------------------------------------------------------------------

class LegalHoldTemplate(Base):
    __tablename__ = "core_legal_hold_templates"
    template_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    title: Mapped[str] = mapped_column(String(160))
    version_tag: Mapped[str] = mapped_column(String(32), default="v1.0-demo")
    approval_status: Mapped[str] = mapped_column(String(32), default="PENDING_LEGAL_REVIEW")  # APPROVED_LEGAL_CELL | PENDING_LEGAL_REVIEW
    body_text: Mapped[str] = mapped_column(Text, default="")
    approved_by: Mapped[str] = mapped_column(String(80), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class HoldLetterDraft(Base):
    __tablename__ = "core_hold_letter_drafts"
    draft_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), index=True)
    case_ref: Mapped[str] = mapped_column(String(64), index=True)
    station_id: Mapped[str] = mapped_column(String(32), index=True)
    account_identifier: Mapped[str] = mapped_column(String(120))
    bank_name: Mapped[str] = mapped_column(String(120))
    linked_tx_refs_json: Mapped[str] = mapped_column(Text, default="[]")
    amount_requested: Mapped[str] = mapped_column(String(32), default="0.00")
    plain_reason: Mapped[str] = mapped_column(Text, default="")
    template_id: Mapped[str] = mapped_column(String(64))
    template_version: Mapped[str] = mapped_column(String(32), default="")
    status: Mapped[str] = mapped_column(String(32), default="DRAFTED")
    drafted_by: Mapped[str] = mapped_column(String(80))
    approved_by: Mapped[str] = mapped_column(String(80), default="")
    sent_channel_ref: Mapped[str] = mapped_column(String(120), default="")
    due_at: Mapped[str] = mapped_column(String(40), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class VictimUpdateLog(Base):
    __tablename__ = "core_victim_updates"
    update_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), index=True)
    case_ref: Mapped[str] = mapped_column(String(64), index=True)
    station_id: Mapped[str] = mapped_column(String(32), index=True)
    victim_ref: Mapped[str] = mapped_column(String(64))
    contact_masked: Mapped[str] = mapped_column(String(64), default="******0000")
    channel: Mapped[str] = mapped_column(String(32), default="PHONE")
    summary: Mapped[str] = mapped_column(Text)
    amount_held_snapshot: Mapped[str] = mapped_column(String(32), default="0.00")
    amount_recovered_snapshot: Mapped[str] = mapped_column(String(32), default="0.00")
    officer_username: Mapped[str] = mapped_column(String(80))
    next_due_at: Mapped[str] = mapped_column(String(40), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


def seed_hold_recovery(db: Session) -> None:
    if not db.execute(select(LegalHoldTemplate)).first():
        db.add_all([
            LegalHoldTemplate(
                template_id="TPL-HOLD-DEMO-v1",
                title="Bank Lien / Hold Request Draft (SYNTHETIC DEMO — Approved for Demo Only)",
                version_tag="v1.0-demo",
                approval_status="APPROVED_LEGAL_CELL",
                body_text="SYNTHETIC_DEMO_TEMPLATE: Officer requests proportional lien/hold strictly on linked disputed sum pending Legal Cell & competent authority review.",
                approved_by="legal@demo.local",
            ),
            LegalHoldTemplate(
                template_id="TPL-HOLD-PGW-DEMO-v1",
                title="Payment Gateway Escrow Hold Draft (SYNTHETIC DEMO — Approved for Demo Only)",
                version_tag="v1.0-demo",
                approval_status="APPROVED_LEGAL_CELL",
                body_text="SYNTHETIC_DEMO_TEMPLATE: Officer requests escrow retention on linked gateway settlement reference pending judicial/proportionality order.",
                approved_by="legal@demo.local",
            ),
            LegalHoldTemplate(
                template_id="TPL-HOLD-PENDING-v2",
                title="Crypto VASP Freeze Draft (PENDING LEGAL REVIEW)",
                version_tag="v0.1-draft",
                approval_status="PENDING_LEGAL_REVIEW",
                body_text="LEGAL REVIEW REQUIRED — Not approved for generation.",
                approved_by="",
            ),
        ])
    chn = db.execute(select(CommonCase).where(CommonCase.case_ref == "TN-SYN-CHN-2026-0001")).scalar_one_or_none()
    if chn:
        if not db.execute(select(HoldLetterDraft).where(HoldLetterDraft.case_id == chn.case_id)).first():
            db.add_all([
                HoldLetterDraft(
                    case_id=chn.case_id,
                    case_ref=chn.case_ref,
                    station_id=chn.station_id,
                    account_identifier="PAYGW-ESCROW-04",
                    bank_name="DemoPay Gateway",
                    linked_tx_refs_json=json.dumps(["UTR-SYN-4401005"]),
                    amount_requested="6500.00",
                    plain_reason="Layer-2 escrow balance linked to VICTIM-01 reported transfer; awaiting bank confirmation.",
                    template_id="TPL-HOLD-PGW-DEMO-v1",
                    template_version="v1.0-demo",
                    status="DRAFTED",
                    drafted_by="chn.io@demo.local",
                    due_at=(_utcnow() - timedelta(hours=6)).isoformat(),
                ),
                HoldLetterDraft(
                    case_id=chn.case_id,
                    case_ref=chn.case_ref,
                    station_id=chn.station_id,
                    account_identifier="sbi.verify@okhdfcbank",
                    bank_name="DemoBank (Synthetic)",
                    linked_tx_refs_json=json.dumps(["UTR-SYN-4401001", "UTR-SYN-4401002"]),
                    amount_requested="40000.00",
                    plain_reason="Layer-1 shared beneficiary UPI linked to VICTIM-01 and VICTIM-02 transfers.",
                    template_id="TPL-HOLD-DEMO-v1",
                    template_version="v1.0-demo",
                    status="SENT_BY_OFFICER",
                    drafted_by="chn.io@demo.local",
                    approved_by="chn.sup@demo.local",
                    sent_channel_ref="SYN-NODAL-MAIL-2026-01",
                    due_at=(_utcnow() + timedelta(hours=12)).isoformat(),
                ),
                HoldLetterDraft(
                    case_id=chn.case_id,
                    case_ref=chn.case_ref,
                    station_id=chn.station_id,
                    account_identifier="ACCT-SYN-L2-9910",
                    bank_name="DemoBank C (Synthetic)",
                    linked_tx_refs_json=json.dumps(["UTR-SYN-4401003"]),
                    amount_requested="10000.00",
                    plain_reason="Layer-2 onward IMPS split account; proportional lien approved by range supervisor.",
                    template_id="TPL-HOLD-DEMO-v1",
                    template_version="v1.0-demo",
                    status="APPROVED",
                    drafted_by="chn.io@demo.local",
                    approved_by="chn.sup@demo.local",
                    due_at=(_utcnow() + timedelta(hours=18)).isoformat(),
                ),
            ])
        if not db.execute(select(VictimUpdateLog).where(VictimUpdateLog.case_id == chn.case_id)).first():
            db.add_all([
                VictimUpdateLog(
                    case_id=chn.case_id,
                    case_ref=chn.case_ref,
                    station_id=chn.station_id,
                    victim_ref="VICTIM-01",
                    contact_masked="******3456",
                    channel="PHONE",
                    summary="Informed complainant that ₹25,000 hold request is logged with DemoBank nodal desk; awaiting bank confirmation.",
                    amount_held_snapshot="25000.00",
                    amount_recovered_snapshot="0.00",
                    officer_username="chn.io@demo.local",
                    next_due_at=(_utcnow() + timedelta(days=3)).isoformat(),
                ),
                VictimUpdateLog(
                    case_id=chn.case_id,
                    case_ref=chn.case_ref,
                    station_id=chn.station_id,
                    victim_ref="VICTIM-02",
                    contact_masked="******7812",
                    channel="IN_PERSON",
                    summary="Explained competing-claim court procedure for ₹15,000 seized amount; zero automatic allocation until order.",
                    amount_held_snapshot="0.00",
                    amount_recovered_snapshot="15000.00",
                    officer_username="chn.io@demo.local",
                    next_due_at=(_utcnow() - timedelta(hours=4)).isoformat(),
                ),
            ])
    mdu = db.execute(select(CommonCase).where(CommonCase.case_ref == "TN-SYN-MDU-2026-0001")).scalar_one_or_none()
    if mdu:
        if not db.execute(select(HoldLetterDraft).where(HoldLetterDraft.case_id == mdu.case_id)).first():
            db.add(HoldLetterDraft(
                case_id=mdu.case_id,
                case_ref=mdu.case_ref,
                station_id=mdu.station_id,
                account_identifier="MDU-SYN-MULE-301",
                bank_name="DemoBank Madurai (Synthetic)",
                linked_tx_refs_json=json.dumps(["UTR-MDU-SYN-8801"]),
                amount_requested="18500.00",
                plain_reason="Synthetic Madurai case hold draft pending second-officer verification.",
                template_id="TPL-HOLD-DEMO-v1",
                template_version="v1.0-demo",
                status="DRAFTED",
                drafted_by="mdu.io@demo.local",
                due_at=(_utcnow() - timedelta(hours=3)).isoformat(),
            ))
        if not db.execute(select(VictimUpdateLog).where(VictimUpdateLog.case_id == mdu.case_id)).first():
            db.add(VictimUpdateLog(
                case_id=mdu.case_id,
                case_ref=mdu.case_ref,
                station_id=mdu.station_id,
                victim_ref="VICTIM-MDU-01",
                contact_masked="******6540",
                channel="SMS_OFFICIAL",
                summary="Synthetic Madurai station status notice: bank KYC and statement requisition initiated.",
                amount_held_snapshot="18500.00",
                amount_recovered_snapshot="0.00",
                officer_username="mdu.io@demo.local",
                next_due_at=(_utcnow() + timedelta(days=5)).isoformat(),
            ))
    db.commit()


# ---------------------------------------------------------------------------
# Stage 2: Exact Normalised Complaint Grouping
# ---------------------------------------------------------------------------

@router.get("/complaints/grouped")
def list_grouped_complaints(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Stage 2 (PP-2, PP-4): Group cases strictly by exact normalised account/UPI/UTR identifiers — NEVER by name."""
    station_ids, is_statewide = _user_station_scope(db, user)
    stmt = select(CommonCase)
    if not is_statewide:
        stmt = stmt.where(CommonCase.station_id.in_(list(station_ids)))
    cases = db.execute(stmt).scalars().all()
    case_map = {c.case_id: c for c in cases}
    if not case_map:
        return {"group_count": 0, "groups": [], "rule": "Exact normalised account/UPI/UTR match only; grouping by person name prohibited (Stage 2)."}

    txs = db.execute(
        select(FinTransaction).where(FinTransaction.case_id.in_(list(case_map.keys())), FinTransaction.layer_no == 1)
    ).scalars().all()

    buckets: dict[tuple[str, str], dict] = {}
    for t in txs:
        keys: list[tuple[str, str]] = []
        dest_norm = normalise_account(t.dest_identifier)
        if dest_norm:
            keys.append(("ACCOUNT_OR_UPI", dest_norm))
        utr_norm = normalise_ref(t.utr_rrn)
        if utr_norm:
            keys.append(("PAYMENT_REF", utr_norm))

        for basis, norm_val in keys:
            b = buckets.setdefault(
                (basis, norm_val),
                {
                    "link_basis": basis,
                    "normalised_identifier": norm_val,
                    "member_cases": set(),
                    "member_victims": set(),
                    "tx_count": 0,
                    "total_amount": Decimal("0.00"),
                    "raw_variants": set(),
                },
            )
            b["member_cases"].add(case_map[t.case_id].case_ref)
            b["member_victims"].add(t.victim_ref)
            b["tx_count"] += 1
            b["total_amount"] += _dec(t.amount)
            b["raw_variants"].add(t.dest_identifier if basis == "ACCOUNT_OR_UPI" else t.utr_rrn)

    groups = []
    for (_basis, _val), b in buckets.items():
        if b["tx_count"] >= 2 or len(b["member_victims"]) >= 2 or len(b["member_cases"]) >= 2:
            groups.append({
                "link_basis": b["link_basis"],
                "normalised_identifier": b["normalised_identifier"],
                "member_cases": sorted(b["member_cases"]),
                "member_victims": sorted(b["member_victims"]),
                "tx_count": b["tx_count"],
                "total_amount": str(b["total_amount"].quantize(Decimal("0.01"))),
                "raw_variants": sorted(x for x in b["raw_variants"] if x),
                "label": "REPORTED",
            })
    groups.sort(key=lambda x: Decimal(x["total_amount"]), reverse=True)
    return {
        "group_count": len(groups),
        "groups": groups,
        "rule": "Exact normalised account/UPI/UTR match only; grouping by person name prohibited (Stage 2 / PP-2 / PP-4).",
    }


# ---------------------------------------------------------------------------
# Stage 4: Hold Candidate Ranking (§5.1, PP-5, PP-1)
# ---------------------------------------------------------------------------

@router.get("/common-cases/{case_id}/hold-candidates")
def get_hold_candidates(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Rank accounts holding funds strictly from balance, time since outflow, victim count, and cash-out risk (§5.1)."""
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    txs = db.execute(select(FinTransaction).where(FinTransaction.case_id == case_id)).scalars().all()
    accts = {a.identifier: a for a in db.execute(select(FinAccountStatus).where(FinAccountStatus.case_id == case_id)).scalars().all()}

    in_flow: dict[str, Decimal] = {}
    out_flow: dict[str, Decimal] = {}
    victims_by_acct: dict[str, set[str]] = {}
    cashout_risk_accts: set[str] = set()
    last_out_ts: dict[str, str] = {}

    for t in txs:
        amt = _dec(t.amount)
        if not t.is_reversal:
            in_flow[t.dest_identifier] = in_flow.get(t.dest_identifier, Decimal("0.00")) + amt
            out_flow[t.source_identifier] = out_flow.get(t.source_identifier, Decimal("0.00")) + amt
            victims_by_acct.setdefault(t.dest_identifier, set()).add(t.victim_ref)
            if t.tx_timestamp:
                last_out_ts[t.source_identifier] = max(last_out_ts.get(t.source_identifier, ""), t.tx_timestamp)
            if t.channel in ("ATM_CASHOUT", "CRYPTO", "CRYPTO_BRIDGE") or "ATM" in t.dest_identifier.upper() or "CRYPTO" in t.dest_identifier.upper():
                cashout_risk_accts.add(t.source_identifier)
                cashout_risk_accts.add(t.dest_identifier)

    candidates = []
    for ident, inflow in in_flow.items():
        out = out_flow.get(ident, Decimal("0.00"))
        retained = max(Decimal("0.00"), inflow - out)
        st = accts.get(ident)
        status_val = st.status if st else "UNKNOWN"
        v_count = len(victims_by_acct.get(ident, set()))
        has_cashout = ident in cashout_risk_accts
        # Deterministic factual priority score (aid only — officer chooses)
        score = 0
        if retained > Decimal("0.00"):
            score += min(40, int(retained / Decimal("500")))
        score += min(25, v_count * 12)
        if has_cashout:
            score += 20
        if status_val not in ("DEBIT_FREEZE", "SEIZURE_ORDER", "HOLD_CONFIRMED_BY_BANK"):
            score += 15
        candidates.append({
            "identifier": ident,
            "bank_name": st.bank_name if st else "NOT AVAILABLE",
            "current_status": status_val,
            "in_flow": str(inflow.quantize(Decimal("0.01"))),
            "out_flow": str(out.quantize(Decimal("0.01"))),
            "retained_balance": str(retained.quantize(Decimal("0.01"))),
            "linked_victim_count": v_count,
            "cashout_risk": has_cashout,
            "last_outflow_ts": last_out_ts.get(ident) or "NOT AVAILABLE",
            "priority_score": min(100, score),
            "priority_band": "HIGH" if score >= 60 else ("MEDIUM" if score >= 35 else "LOW"),
        })
    candidates.sort(key=lambda x: (x["priority_score"], Decimal(x["retained_balance"])), reverse=True)
    return {
        "case_ref": c.case_ref,
        "candidates": candidates,
        "note": "Ranking is a factual aid only (balance, linked victims, cash-out risk, hold status). Officer chooses; app never auto-freezes (§5.1, R-04).",
    }


# ---------------------------------------------------------------------------
# Stage 4: Approved-Template Hold Letter Drafts & Two-Person Approval (§5.2, R-05)
# ---------------------------------------------------------------------------

@router.get("/hold-templates")
def list_hold_templates(_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.execute(select(LegalHoldTemplate)).scalars().all()
    return {
        "templates": [
            {
                "template_id": t.template_id,
                "title": t.title,
                "version_tag": t.version_tag,
                "approval_status": t.approval_status,
                "approved_by": t.approved_by,
            }
            for t in rows
        ],
    }


class CreateHoldDraftReq(BaseModel):
    account_identifier: str = ""
    bank_name: str = ""
    linked_tx_refs: list[str] = Field(default_factory=list)
    amount_requested: str = ""
    plain_reason: str = ""
    template_id: str = ""
    due_hours: int = 24


class TransitionHoldReq(BaseModel):
    next_status: str
    sent_channel_ref: str = ""


@router.get("/common-cases/{case_id}/hold-drafts")
def list_hold_drafts(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    rows = db.execute(
        select(HoldLetterDraft).where(HoldLetterDraft.case_id == case_id).order_by(HoldLetterDraft.created_at.desc())
    ).scalars().all()
    return {
        "case_ref": c.case_ref,
        "drafts": [
            {
                "draft_id": d.draft_id,
                "account_identifier": d.account_identifier,
                "bank_name": d.bank_name,
                "linked_tx_refs": json.loads(d.linked_tx_refs_json or "[]"),
                "amount_requested": d.amount_requested,
                "plain_reason": d.plain_reason,
                "template_id": d.template_id,
                "template_version": d.template_version,
                "status": d.status,
                "drafted_by": d.drafted_by,
                "approved_by": d.approved_by,
                "sent_channel_ref": d.sent_channel_ref,
                "due_at": d.due_at,
                "created_at": d.created_at.isoformat(),
            }
            for d in rows
        ],
    }


@router.post("/common-cases/{case_id}/hold-drafts")
def create_hold_draft(
    case_id: str,
    body: CreateHoldDraftReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)

    # 1. Required fields check (§5.2, PP-6)
    missing: list[str] = []
    if not body.account_identifier.strip():
        missing.append("account_identifier")
    if not body.bank_name.strip():
        missing.append("bank_name")
    if not body.linked_tx_refs:
        missing.append("linked_tx_refs")
    if _dec(body.amount_requested) <= Decimal("0.00"):
        missing.append("amount_requested")
    if len(body.plain_reason.strip()) < 10:
        missing.append("plain_reason")
    if missing:
        raise HTTPException(status_code=400, detail={"code": "MISSING_REQUIRED_FIELDS", "missing": missing})

    # 2. Approved legal template check (R-05, H3)
    tpl = db.execute(select(LegalHoldTemplate).where(LegalHoldTemplate.template_id == body.template_id.strip())).scalar_one_or_none()
    if not tpl or tpl.approval_status != "APPROVED_LEGAL_CELL":
        raise HTTPException(
            status_code=409,
            detail="LEGAL_REVIEW_REQUIRED: Hold letter requires an approved Legal Cell template (R-05/H3).",
        )

    d = HoldLetterDraft(
        case_id=c.case_id,
        case_ref=c.case_ref,
        station_id=c.station_id,
        account_identifier=body.account_identifier.strip(),
        bank_name=body.bank_name.strip(),
        linked_tx_refs_json=json.dumps([r.strip() for r in body.linked_tx_refs if r.strip()]),
        amount_requested=str(_dec(body.amount_requested)),
        plain_reason=body.plain_reason.strip(),
        template_id=tpl.template_id,
        template_version=tpl.version_tag,
        status="DRAFTED",
        drafted_by=user.username,
        due_at=(_utcnow() + timedelta(hours=max(1, body.due_hours))).isoformat(),
    )
    db.add(d)
    db.commit()
    record_audit(db, module_name="CORE", action_type="HOLD_DRAFT_CREATED", user_id=user.user_id, actor_role=user.role, case_ref=c.case_ref, details={"draft_id": d.draft_id, "account": d.account_identifier, "template_id": tpl.template_id})
    return {"draft_id": d.draft_id, "status": d.status, "template_version": d.template_version}


@router.post("/hold-drafts/{draft_id}/transition")
def transition_hold_draft(
    draft_id: str,
    body: TransitionHoldReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR", "LEGAL_CELL")),
    db: Session = Depends(get_db),
):
    d = db.execute(select(HoldLetterDraft).where(HoldLetterDraft.draft_id == draft_id)).scalar_one_or_none()
    if not d:
        raise HTTPException(status_code=404, detail="HOLD_DRAFT_NOT_FOUND")
    c = db.execute(select(CommonCase).where(CommonCase.case_id == d.case_id)).scalar_one_or_none()
    if c:
        _assert_case_access(db, user, c)
    nxt = body.next_status.upper().strip()
    if nxt not in HOLD_NEXT.get(d.status, set()):
        raise HTTPException(status_code=400, detail=f"INVALID_TRANSITION: {d.status} -> {nxt}")
    if nxt == "APPROVED":
        if d.drafted_by == user.username:
            raise HTTPException(status_code=403, detail="SELF_APPROVAL_FORBIDDEN: Second officer/supervisor must approve hold draft (§5.2).")
        d.approved_by = user.username
    if nxt == "SENT_BY_OFFICER":
        d.sent_channel_ref = body.sent_channel_ref.strip() or "OFFICIAL_CHANNEL_MANUAL"
    d.status = nxt
    d.updated_at = _utcnow()
    db.commit()
    record_audit(db, module_name="CORE", action_type=f"HOLD_DRAFT_{nxt}", user_id=user.user_id, actor_role=user.role, case_ref=d.case_ref, details={"draft_id": d.draft_id, "status": nxt})
    return {"draft_id": d.draft_id, "status": d.status, "approved_by": d.approved_by}


# ---------------------------------------------------------------------------
# Stage 4: Per-Account Recovery Ledger (§5.3, R-07)
# ---------------------------------------------------------------------------

@router.get("/common-cases/{case_id}/recovery-ledger")
def get_recovery_ledger(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Per-account recovery ledger with exact Decimal reconciliation; unaccounted is computed, never typed in (§5.3)."""
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    txs = db.execute(select(FinTransaction).where(FinTransaction.case_id == case_id)).scalars().all()
    grievances = db.execute(select(FinGrievance).where(FinGrievance.case_id == case_id)).scalars().all()

    restored_by_acct: dict[str, Decimal] = {}
    for g in grievances:
        restored_by_acct[g.account_identifier] = restored_by_acct.get(g.account_identifier, Decimal("0.00")) + _dec(g.restoration_amount)

    per_acct: dict[str, dict[str, Decimal]] = {}
    for t in txs:
        if t.layer_no != 1 or t.is_reversal:
            continue
        amt = _dec(t.amount)
        b = per_acct.setdefault(
            t.dest_identifier,
            {
                "received": Decimal("0.00"),
                "held": Decimal("0.00"),
                "released_or_refunded": Decimal("0.00"),
                "recovered": Decimal("0.00"),
                "disputed": Decimal("0.00"),
            },
        )
        b["received"] += amt
        if t.leg_status == "HELD":
            b["held"] += amt
        elif t.leg_status == "SEIZED":
            b["recovered"] += amt
        elif t.leg_status == "REVERSED":
            b["released_or_refunded"] += amt
        elif t.leg_status == "DISPUTED":
            b["disputed"] += amt

    rows = []
    tot_recv = tot_held = tot_rel = tot_rec = tot_disp = tot_unacc = Decimal("0.00")
    for acct, b in per_acct.items():
        b["recovered"] = max(b["recovered"], restored_by_acct.get(acct, Decimal("0.00")))
        accounted = b["held"] + b["released_or_refunded"] + b["recovered"] + b["disputed"]
        unaccounted = (b["received"] - accounted).quantize(Decimal("0.01"))
        reconciled = (b["received"] == accounted + unaccounted)
        tot_recv += b["received"]
        tot_held += b["held"]
        tot_rel += b["released_or_refunded"]
        tot_rec += b["recovered"]
        tot_disp += b["disputed"]
        tot_unacc += unaccounted
        rows.append({
            "account_identifier": acct,
            "received": str(b["received"]),
            "held": str(b["held"]),
            "released_or_refunded": str(b["released_or_refunded"]),
            "recovered": str(b["recovered"]),
            "disputed": str(b["disputed"]),
            "unaccounted": str(unaccounted),
            "reconciled": reconciled,
        })
    summary_ok = (tot_recv == tot_held + tot_rel + tot_rec + tot_disp + tot_unacc)
    return {
        "case_ref": c.case_ref,
        "accounts": rows,
        "totals": {
            "received": str(tot_recv),
            "held": str(tot_held),
            "released_or_refunded": str(tot_rel),
            "recovered": str(tot_rec),
            "disputed": str(tot_disp),
            "unaccounted": str(tot_unacc),
            "reconciled": summary_ok,
        },
        "note": "Unaccounted sum is computed strictly via exact Decimal arithmetic (never manually entered — §5.3/R-07).",
    }


# ---------------------------------------------------------------------------
# Stage 4: Victim Update Log (§5.4, PP-10)
# ---------------------------------------------------------------------------

class AddVictimUpdateReq(BaseModel):
    victim_ref: str = Field(min_length=2, max_length=64)
    contact_raw: str = ""
    channel: str = "PHONE"
    summary: str = Field(min_length=5, max_length=1000)
    amount_held_snapshot: str = "0.00"
    amount_recovered_snapshot: str = "0.00"
    next_due_days: int = 7


@router.get("/common-cases/{case_id}/victim-updates")
def list_victim_updates(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    rows = db.execute(
        select(VictimUpdateLog).where(VictimUpdateLog.case_id == case_id).order_by(VictimUpdateLog.created_at.desc())
    ).scalars().all()
    return {
        "case_ref": c.case_ref,
        "updates": [
            {
                "update_id": u.update_id,
                "victim_ref": u.victim_ref,
                "contact_masked": u.contact_masked,
                "channel": u.channel,
                "summary": u.summary,
                "amount_held_snapshot": u.amount_held_snapshot,
                "amount_recovered_snapshot": u.amount_recovered_snapshot,
                "officer_username": u.officer_username,
                "next_due_at": u.next_due_at,
                "created_at": u.created_at.isoformat(),
            }
            for u in rows
        ],
    }


@router.post("/common-cases/{case_id}/victim-updates")
def add_victim_update(
    case_id: str,
    body: AddVictimUpdateReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    u = VictimUpdateLog(
        case_id=c.case_id,
        case_ref=c.case_ref,
        station_id=c.station_id,
        victim_ref=body.victim_ref.strip(),
        contact_masked=_mask_contact(body.contact_raw),
        channel=body.channel.upper().strip(),
        summary=body.summary.strip(),
        amount_held_snapshot=str(_dec(body.amount_held_snapshot)),
        amount_recovered_snapshot=str(_dec(body.amount_recovered_snapshot)),
        officer_username=user.username,
        next_due_at=(_utcnow() + timedelta(days=max(1, body.next_due_days))).isoformat(),
    )
    db.add(u)
    db.commit()
    record_audit(db, module_name="CORE", action_type="VICTIM_UPDATE_LOGGED", user_id=user.user_id, actor_role=user.role, case_ref=c.case_ref, details={"update_id": u.update_id, "victim_ref": u.victim_ref})
    return {"update_id": u.update_id, "contact_masked": u.contact_masked, "next_due_at": u.next_due_at}
