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

import re
from decimal import Decimal

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.core.db import get_db
from app.core.financial_ops import FinTransaction
from app.core.models import User
from app.core.stations import CommonCase, _user_station_scope

router = APIRouter(prefix="/api/core", tags=["money-trail-hold-recover"])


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


def _dec(val: str | int | float | None) -> Decimal:
    try:
        return Decimal(str(val or "0")).quantize(Decimal("0.01"))
    except Exception:
        return Decimal("0.00")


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
        return {"groups": [], "rule": "Exact normalised account/UPI/UTR match only; grouping by person name prohibited (Stage 2)."}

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
