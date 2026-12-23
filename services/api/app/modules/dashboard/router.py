"""M4 Case Intelligence Dashboard API — S1–S9 (read-only; empty offence mapping; unset thresholds)."""
from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.auth import get_current_user, require_roles
from app.core.db import get_db
from app.core.flags import is_flag_enabled
from app.core.models import IndicatorIndex, User
from app.modules.dashboard.graph_engine import synthetic_demo_chain
from app.modules.patrol.models import PatrolComplaint, PatrolDomain
from app.modules.ref.router import NCRBReferenceBaseline, ReportingUnit

router = APIRouter(prefix="/api/m4", tags=["dashboard-m4"])

# National I4C systems — honest UNAVAILABLE status until written route confirmed (TN-D1)
def _national_interfaces(db: Session) -> list[dict]:
    items = [
        ("NCRP (cybercrime.gov.in)", "NATIONAL_I4C_NCRP_API", "Source of TN complaints — manual lawful import active"),
        ("Samanvaya", "NATIONAL_SAMANVAYA_API", "MIS & coordination — access route to be confirmed"),
        ("Suspect Registry", "NATIONAL_SUSPECT_REGISTRY_API", "Bank-shared mule/suspect leads — treat as lead only"),
        ("CFCFRMS", "NATIONAL_CFCFRMS_API", "Financial fraud complaints/freezes — access route to be confirmed"),
    ]
    return [
        {
            "system": name,
            "flag_key": key,
            "status": "AVAILABLE" if is_flag_enabled(db, key) else "UNAVAILABLE",
            "note": note,
        }
        for name, key, note in items
    ]


@router.get("/overview")
def m4_overview(_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    flow = synthetic_demo_chain()
    p1_complaints = db.scalar(select(func.count(PatrolComplaint.id))) or 0
    p1_domains = db.scalar(select(func.count(PatrolDomain.id))) or 0
    iocs = db.scalar(select(func.count(IndicatorIndex.index_id))) or 0
    units = db.scalar(select(func.count(ReportingUnit.unit_id)).where(ReportingUnit.state_code == "TN")) or 0
    return {
        "screen": "S1_OVERVIEW",
        "state_code": "TN",
        "operational_totals": {
            "m1_complaints": p1_complaints,
            "m1_domains": p1_domains,
            "shared_indicators": iocs,
            "tn_reporting_units_loaded": units,
        },
        "reconciliation_sample": {
            "complaint_id": flow["complaint_id"],
            "complaint_amount": flow["complaint_amount"],
            "traced_amount": flow["traced_amount"],
            "untraced_amount": flow["untraced_amount"],
            "in_transit_amount": flow["in_transit_amount"],
            "reconciled": flow["reconciled"],
        },
        "severity_thresholds": "unset - pending approval (TN-D7 / DEC-M4-01)",
        "offence_mapping_status": "Requires legal review (table ships EMPTY per R8)",
        "map_tiles_enabled": is_flag_enabled(db, "M4_MAP_TILES"),
        "geolocation_enabled": is_flag_enabled(db, "M4_GEOLOCATION"),
        "national_interfaces": _national_interfaces(db),
        "rule_notice": "Read-only intelligence view. M4 never sends, freezes, notifies, or labels any person as accused/offender.",
    }


@router.get("/money-trail")
def m4_money_trail(_user: User = Depends(get_current_user)):
    return {"screen": "S3_S4_MONEY_TRAIL_AND_LAYERS", "synthetic_demo": True, **synthetic_demo_chain()}


@router.get("/where")
def m4_where(_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    units = db.execute(select(ReportingUnit).where(ReportingUnit.state_code == "TN").order_by(ReportingUnit.unit_type.asc(), ReportingUnit.unit_name.asc())).scalars().all()
    return {
        "screen": "S2_WHERE",
        "map_tiles_enabled": is_flag_enabled(db, "M4_MAP_TILES"),
        "geolocation_confidence": "LOW (external geolocation flag OFF)",
        "units": [
            {
                "unit_id": u.unit_id,
                "unit_name": u.unit_name,
                "unit_type": u.unit_type,
                "jurisdiction_status": u.jurisdiction_status,
                "operational_cases": 0,  # Never fabricate or mix NCRB 2024 counts into operational totals
            }
            for u in units
        ],
        "note": "Coimbatore (Rural) and Coimbatore City are separate unit_ids. Avadi is separate. Never join by name alone.",
    }


@router.get("/offences")
def m4_offences(_user: User = Depends(get_current_user)):
    """R8: Offence mapping table ships EMPTY until Legal Cell sign-off (TN-D7)."""
    return {
        "screen": "S6_OFFENCES",
        "mappings": [],
        "status": "Requires legal review",
        "note": "Offence mapping table ships EMPTY. Every case displays 'Requires legal review'.",
    }


@router.get("/supervisor-s9")
def m4_supervisor_s9(
    _user: User = Depends(require_roles("SUPERVISOR", "ADMIN", "LEGAL_CELL", "AUDITOR", "ANALYST", "PATROL_ANALYST", "INVESTIGATING_OFFICER")),
    db: Session = Depends(get_db),
):
    ncrb = db.execute(select(NCRBReferenceBaseline).where(NCRBReferenceBaseline.baseline_id == "NCRB-2024-TN")).scalar_one_or_none()
    return {
        "screen": "S9_SUPERVISOR_PATTERN_VIEW",
        "state_code": "TN",
        "operational_note": "Operational M1/M2/M3 counts are strictly separated from reference baseline below.",
        "ncrb_reference_panel": {
            "label": "Registered cases, NCRB 2024",
            "total": ncrb.total_cases if ncrb else None,
            "it_act": ncrb.it_act_cases if ncrb else None,
            "ipc_bns": ncrb.ipc_bns_cases if ncrb else None,
            "sll": ncrb.sll_cases if ncrb else None,
            "units": ncrb.unit_count if ncrb else 0,
            "reconciled": ncrb.reconciled if ncrb else False,
            "warning": "Reference only — NEVER summed with operational TN totals (R12).",
        },
        "severity_thresholds": "unset - pending approval (TN-D7 / DEC-M4-01)",
    }
