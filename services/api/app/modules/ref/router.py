"""REF: Tamil Nadu Reporting-Unit Master (state_code='TN' ONLY) & NCRB 2024 Reference Panel."""
from __future__ import annotations

import csv
import io
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from sqlalchemy import Boolean, DateTime, Integer, String, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.core.audit import record_audit
from app.core.auth import get_current_user, require_roles
from app.core.db import Base, get_db
from app.core.models import User

router = APIRouter(prefix="/api/ref", tags=["reference-tn"])


def _now() -> datetime:
    return datetime.now(timezone.utc)


class ReportingUnit(Base):
    """50 TN reporting units; state_code kept for future expansion (ONLY 'TN' seeded)."""
    __tablename__ = "ref_reporting_units"

    unit_id: Mapped[str] = mapped_column(String(32), primary_key=True)
    state_code: Mapped[str] = mapped_column(String(8), index=True, default="TN")
    unit_name: Mapped[str] = mapped_column(String(120), index=True)
    unit_type: Mapped[str] = mapped_column(String(24))  # DISTRICT | COMMISSIONERATE | RAILWAY | OTHER
    jurisdiction_status: Mapped[str] = mapped_column(String(32), default="UNVERIFIED")
    ncrb_2024_total: Mapped[int | None] = mapped_column(Integer, nullable=True)  # NULL = pending official file
    verified_by: Mapped[str | None] = mapped_column(String(128), nullable=True)
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class NCRBReferenceBaseline(Base):
    """Labelled reference ONLY — NEVER summed with operational TN totals (R12)."""
    __tablename__ = "ref_ncrb_baseline"

    baseline_id: Mapped[str] = mapped_column(String(48), primary_key=True)
    state_code: Mapped[str] = mapped_column(String(8), default="TN")
    source_label: Mapped[str] = mapped_column(String(160))
    unit_count: Mapped[int] = mapped_column(Integer)
    total_cases: Mapped[int] = mapped_column(Integer)
    it_act_cases: Mapped[int] = mapped_column(Integer)
    ipc_bns_cases: Mapped[int] = mapped_column(Integer)
    sll_cases: Mapped[int] = mapped_column(Integer)
    reconciled: Mapped[bool] = mapped_column(Boolean, default=True)
    loaded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


# Official 50 Tamil Nadu Police units (districts, commissionerates, railway units) — ONLY state_code="TN".
# Numeric NCRB 2024 counts are set ONLY where explicitly stated in TN-Master-App-Plan-and-Antigravity-Prompt.md;
# all others remain None (UNVERIFIED_SOURCE_PENDING) until official NCRB CSV is imported (never fabricated — R12/R15).
TN_50_UNITS: list[tuple[str, str, str, int | None]] = [
    ("TN-COM-01", "Chennai", "COMMISSIONERATE", 1882),
    ("TN-COM-02", "Avadi", "COMMISSIONERATE", 668),
    ("TN-COM-03", "Tambaram", "COMMISSIONERATE", None),
    ("TN-COM-04", "Coimbatore City", "COMMISSIONERATE", 300),
    ("TN-COM-05", "Madurai City", "COMMISSIONERATE", None),
    ("TN-COM-06", "Salem City", "COMMISSIONERATE", None),
    ("TN-COM-07", "Tiruchirappalli City", "COMMISSIONERATE", None),
    ("TN-COM-08", "Tirunelveli City", "COMMISSIONERATE", None),
    ("TN-COM-09", "Tiruppur City", "COMMISSIONERATE", None),
    ("TN-DIS-01", "Ariyalur", "DISTRICT", None),
    ("TN-DIS-02", "Chengalpattu", "DISTRICT", None),
    ("TN-DIS-03", "Coimbatore", "DISTRICT", None),  # Distinct from Coimbatore City!
    ("TN-DIS-04", "Cuddalore", "DISTRICT", None),
    ("TN-DIS-05", "Dharmapuri", "DISTRICT", None),
    ("TN-DIS-06", "Dindigul", "DISTRICT", None),
    ("TN-DIS-07", "Erode", "DISTRICT", None),
    ("TN-DIS-08", "Kallakurichi", "DISTRICT", None),
    ("TN-DIS-09", "Kancheepuram", "DISTRICT", None),
    ("TN-DIS-10", "Kanniyakumari", "DISTRICT", None),
    ("TN-DIS-11", "Karur", "DISTRICT", None),
    ("TN-DIS-12", "Krishnagiri", "DISTRICT", None),
    ("TN-DIS-13", "Madurai", "DISTRICT", None),
    ("TN-DIS-14", "Mayiladuthurai", "DISTRICT", None),
    ("TN-DIS-15", "Nagapattinam", "DISTRICT", None),
    ("TN-DIS-16", "Namakkal", "DISTRICT", None),
    ("TN-DIS-17", "Nilgiris", "DISTRICT", None),
    ("TN-DIS-18", "Perambalur", "DISTRICT", None),
    ("TN-DIS-19", "Pudukkottai", "DISTRICT", None),
    ("TN-DIS-20", "Ramanathapuram", "DISTRICT", None),
    ("TN-DIS-21", "Ranipet", "DISTRICT", None),
    ("TN-DIS-22", "Salem", "DISTRICT", None),
    ("TN-DIS-23", "Sivagangai", "DISTRICT", None),
    ("TN-DIS-24", "Tenkasi", "DISTRICT", None),
    ("TN-DIS-25", "Thanjavur", "DISTRICT", None),
    ("TN-DIS-26", "Theni", "DISTRICT", None),
    ("TN-DIS-27", "Thoothukudi", "DISTRICT", None),
    ("TN-DIS-28", "Tiruchirappalli", "DISTRICT", None),
    ("TN-DIS-29", "Tirunelveli", "DISTRICT", None),
    ("TN-DIS-30", "Tirupathur", "DISTRICT", None),
    ("TN-DIS-31", "Tiruppur", "DISTRICT", None),
    ("TN-DIS-32", "Tiruvallur", "DISTRICT", None),
    ("TN-DIS-33", "Tiruvannamalai", "DISTRICT", None),
    ("TN-DIS-34", "Tiruvarur", "DISTRICT", None),
    ("TN-DIS-35", "Vellore", "DISTRICT", None),
    ("TN-DIS-36", "Viluppuram", "DISTRICT", None),
    ("TN-DIS-37", "Virudhunagar", "DISTRICT", None),
    ("TN-RLY-01", "Railway Chennai", "RAILWAY", 0),
    ("TN-RLY-02", "Railway Trichy", "RAILWAY", 0),
    ("TN-OTH-01", "Cyber Crime Wing HQ (TN-S4C)", "OTHER", None),
    ("TN-OTH-02", "CBCID Cyber Cell", "OTHER", None),
]


def reconcile_ncrb_totals(total: int, it_act: int, ipc_bns: int, sll: int) -> bool:
    return (it_act + ipc_bns + sll) == total


def seed_ref_data(db: Session) -> None:
    if not db.execute(select(ReportingUnit)).scalars().first():
        for uid, name, utype, cnt in TN_50_UNITS:
            db.add(ReportingUnit(unit_id=uid, state_code="TN", unit_name=name, unit_type=utype, jurisdiction_status="UNVERIFIED", ncrb_2024_total=cnt))
        db.commit()
    if not db.execute(select(NCRBReferenceBaseline)).scalars().first():
        ok = reconcile_ncrb_totals(5793, 2417, 3340, 36)
        db.add(
            NCRBReferenceBaseline(
                baseline_id="NCRB-2024-TN",
                state_code="TN",
                source_label="Registered cases, NCRB 2024 (Reference Only — Never summed with operational totals)",
                unit_count=50,
                total_cases=5793,
                it_act_cases=2417,
                ipc_bns_cases=3340,
                sll_cases=36,
                reconciled=ok,
            )
        )
        db.commit()


@router.get("/units")
def list_units(
    unit_type: str = Query(default=""),
    q: str = Query(default=""),
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(ReportingUnit).where(ReportingUnit.state_code == "TN").order_by(ReportingUnit.unit_type.asc(), ReportingUnit.unit_name.asc())
    if unit_type:
        stmt = stmt.where(ReportingUnit.unit_type == unit_type.upper())
    rows = db.execute(stmt).scalars().all()
    term = q.strip().lower()
    out = [
        {
            "unit_id": r.unit_id,
            "state_code": r.state_code,
            "unit_name": r.unit_name,
            "unit_type": r.unit_type,
            "jurisdiction_status": r.jurisdiction_status,
            "ncrb_2024_total": r.ncrb_2024_total,
            "ncrb_count_status": "DOCUMENTED" if r.ncrb_2024_total is not None else "UNVERIFIED_SOURCE_PENDING",
        }
        for r in rows
        if not term or term in r.unit_name.lower() or term in r.unit_id.lower()
    ]
    return {"state_code": "TN", "count": len(out), "units": out, "note": "Never join reporting units by name alone (e.g. Coimbatore vs Coimbatore City)."}


@router.get("/ncrb-2024")
def get_ncrb_baseline(_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    b = db.execute(select(NCRBReferenceBaseline).where(NCRBReferenceBaseline.baseline_id == "NCRB-2024-TN")).scalar_one_or_none()
    if not b:
        return {"available": False}
    return {
        "available": True,
        "state_code": b.state_code,
        "source_label": b.source_label,
        "unit_count": b.unit_count,
        "total_cases": b.total_cases,
        "it_act_cases": b.it_act_cases,
        "ipc_bns_cases": b.ipc_bns_cases,
        "sll_cases": b.sll_cases,
        "reconciled": b.reconciled,
        "formula_check": f"{b.it_act_cases} + {b.ipc_bns_cases} + {b.sll_cases} == {b.total_cases}",
        "warning": "REFERENCE ONLY — never summed with operational M1/M2/M3/M4 totals (R12).",
    }


@router.post("/ncrb-2024/import")
async def import_ncrb_csv(
    file: UploadFile = File(...),
    user: User = Depends(require_roles("ADMIN", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    """Import official NCRB 2024 CSV (TN block only); blocks import if reconciliation fails."""
    raw = await file.read()
    rows = list(csv.DictReader(io.StringIO(raw.decode("utf-8-sig", errors="replace"))))
    updated = 0
    for r in rows:
        if (r.get("state_code") or "TN").strip().upper() != "TN":
            continue  # Strictly ignore non-TN states
        name = (r.get("unit_name") or "").strip()
        try:
            it_c = int(r.get("it_act_cases") or 0)
            ipc_c = int(r.get("ipc_bns_cases") or 0)
            sll_c = int(r.get("sll_cases") or 0)
            tot = int(r.get("total_cases") or 0)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=f"INVALID_INTEGER_ROW: {name}") from exc
        if not reconcile_ncrb_totals(tot, it_c, ipc_c, sll_c):
            raise HTTPException(status_code=422, detail=f"RECONCILIATION_FAILED: {name} ({it_c}+{ipc_c}+{sll_c} != {tot})")
        unit = db.execute(select(ReportingUnit).where(ReportingUnit.unit_name == name, ReportingUnit.state_code == "TN")).scalar_one_or_none()
        if unit:
            unit.ncrb_2024_total = tot
            updated += 1
    db.commit()
    record_audit(db, module_name="REF", action_type="NCRB_CSV_IMPORTED", user_id=user.user_id, actor_role=user.role, details={"updated_units": updated})
    return {"state_code": "TN", "updated_units": updated, "reconciled": True}
