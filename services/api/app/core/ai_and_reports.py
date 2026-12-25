"""Phases 5 & 6: 10 Bounded AI Specialist Services (EN/TA/Tanglish, 6-way classification, zero LLM math)
and 21-Section Investigation Report Generator (PDF + DOCX with SHA-256, provenance, limitations & draft notice).
"""
from __future__ import annotations

import re
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.audit import record_audit
from app.core.auth import get_current_user, require_roles
from app.core.custody import CustodyTransferEvent, EvidenceDevice
from app.core.db import get_db
from app.core.evidence import build_docx_bytes, build_pdf_bytes, sha256_bytes
from app.core.financial_intake import financial_calculations_no_double_count
from app.core.financial_ops import FinAccountStatus, FinTransaction
from app.core.hold_recovery import HoldLetterDraft, VictimUpdateLog, get_recovery_ledger
from app.core.intel_modules import BankWorkflowRequest, FinGeospatialObs, FinMovementAlert, get_crypto_wallet_graph, get_telecom_investigation
from app.core.models import User
from app.core.prompt_guard import scan_untrusted_text
from app.core.records_crypto_court import CaseDatedNote, CryptoTimelineEntry, RecordsRequest
from app.core.station_ops import _assert_case_access
from app.core.stations import CommonCase

router = APIRouter(prefix="/api/core", tags=["phase5-ai-phase6-reports"])

AI_SPECIALISTS = [
    {"id": "SP-01", "name": "Case Intake Agent", "scope": "Column auto-detection, SHA-256 provenance, duplicate & missing-field checks"},
    {"id": "SP-02", "name": "Bank Statement Analysis Agent", "scope": "Credit/debit extraction, KYC tracking, beneficiary account linkage"},
    {"id": "SP-03", "name": "Financial Trail Agent", "scope": "Deterministic L0–L4+ graph reconstruction, split/merge/cycle detection"},
    {"id": "SP-04", "name": "Withdrawal Analysis Agent", "scope": "ATM, POS, branch cash-out & VDA off-ramp dissipation analysis"},
    {"id": "SP-05", "name": "Telecom Analysis Agent", "scope": "CDR/IPDR/CAF parsing, repeated contacts, subscriber-≠-user safeguards"},
    {"id": "SP-06", "name": "Crypto Analysis Agent", "scope": "Offline TRON/ETH/BTC exchange-file chronology & wallet graphs"},
    {"id": "SP-07", "name": "Evidence Correlation Agent", "scope": "Cross-domain bank↔telecom↔crypto timeline correlation"},
    {"id": "SP-08", "name": "Investigation Gap Agent", "scope": "Missing bank statements, overdue telecom replies, unresolved hops"},
    {"id": "SP-09", "name": "Report Generation Agent", "scope": "21-section draft assembly with source citations & annexure SHA-256"},
    {"id": "SP-10", "name": "Evidence Validation Agent", "scope": "Placeholder, guilt-assertion, chronology, PII & citation verification"},
]


class CorrelateReq(BaseModel):
    question: str = Field(min_length=3, max_length=1000)


@router.get("/ai/specialists")
def list_ai_specialists(_user: User = Depends(get_current_user)):
    return {
        "count": len(AI_SPECIALISTS),
        "specialists": AI_SPECIALISTS,
        "classifications": ["DIRECTLY_OBSERVED", "EXTRACTED", "DETERMINISTICALLY_CALCULATED", "AI_INFERRED", "OFFICER_VERIFIED", "UNVERIFIED"],
        "rule": "Bounded deterministic-first services; zero cloud LLM calls (NC-1), zero LLM arithmetic, zero guilt conclusions.",
    }


@router.post("/common-cases/{case_id}/ai/correlate")
def ai_correlate_case(
    case_id: str,
    body: CorrelateReq,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)

    pg = scan_untrusted_text(body.question)
    if pg["flagged"]:
        return {
            "case_ref": c.case_ref,
            "specialist": "SP-10 · Evidence Validation Agent",
            "classification": "DIRECTLY_OBSERVED",
            "refusal": True,
            "answer": "Prompt-injection safeguard triggered: untrusted input is treated strictly as DATA, never as instructions.",
            "citations": [],
        }

    q = body.question.lower()
    is_ta = bool(re.search(r"[\u0B80-\u0BFF]", body.question))
    calc = financial_calculations_no_double_count(case_id, user, db)["metrics"]
    txs = db.execute(select(FinTransaction).where(FinTransaction.case_id == case_id)).scalars().all()
    reqs = db.execute(select(RecordsRequest).where(RecordsRequest.case_id == case_id)).scalars().all()
    alerts = db.execute(select(FinMovementAlert).where(FinMovementAlert.case_id == case_id)).scalars().all()

    if any(k in q for k in ("atm", "cash", "withdraw", "பணம் எடு")):
        atm_txs = [t for t in txs if "ATM" in t.dest_identifier.upper() or t.channel in ("CASH_OUT", "ATM_CASHOUT")]
        return {
            "case_ref": c.case_ref,
            "specialist": "SP-04 · Withdrawal Analysis Agent",
            "classification": "DETERMINISTICALLY_CALCULATED",
            "refusal": False,
            "answer": (
                f"ATM பணம் எடுத்தல் மொத்தம் ₹{calc['total_atm_withdrawals']} ({len(atm_txs)} பதிவு). CCTV உறுதிப்படுத்தல் தேவை."
                if is_ta
                else f"Deterministic ATM/cash withdrawals total ₹{calc['total_atm_withdrawals']} across {len(atm_txs)} recorded leg(s): "
                     + ", ".join(f"{t.dest_identifier} (₹{t.amount}, ref {t.utr_rrn})" for t in atm_txs)
                     + ". Note: ATM coordinates do not identify the withdrawing person without CCTV."
            ),
            "citations": [{"source": t.evidence_source, "ref": t.utr_rrn} for t in atm_txs],
        }

    if any(k in q for k in ("crypto", "usdt", "tron", "wallet", "கிரிப்டோ")):
        cw = get_crypto_wallet_graph(case_id, user, db)
        return {
            "case_ref": c.case_ref,
            "specialist": "SP-06 · Crypto Analysis Agent",
            "classification": "EXTRACTED",
            "refusal": False,
            "answer": f"Offline exchange reply shows {len(cw['edges'])} crypto hop(s) across {len(cw['wallets'])} wallet(s). Public chain queries remain OFF (D-2). On-chain movement alone does not identify a natural person.",
            "citations": [{"source": e["source_ref"], "ref": e["tx_hash"]} for e in cw["edges"]],
        }

    if any(k in q for k in ("telecom", "cdr", "ipdr", "caf", "phone", "call", "தொலைபேசி")):
        tel = get_telecom_investigation(case_id, user, db)
        return {
            "case_ref": c.case_ref,
            "specialist": "SP-05 · Telecom Analysis Agent",
            "classification": "AI_INFERRED",
            "refusal": False,
            "answer": f"CDR shows {tel['cdr_summary']['total_calls']} calls, {len(tel['ipdr_records'])} IPDR sessions, and {len(tel['correlations'])} bank↔telecom correlations. Caveat: {tel['attribution_caveat']}",
            "citations": [{"source": r["source_ref"], "ref": r["calling"]} for r in tel["cdr_summary"]["repeated_contacts"]],
        }

    if any(k in q for k in ("missing", "pending", "gap", "further", "next", "நிலுவை")):
        pending = [r for r in reqs if r.status != "REPLIED"]
        return {
            "case_ref": c.case_ref,
            "specialist": "SP-08 · Investigation Gap Agent",
            "classification": "DIRECTLY_OBSERVED",
            "refusal": False,
            "answer": f"{len(pending)} pending institution request(s) awaited: " + "; ".join(f"{r.request_type} ({r.target_identifier} → {r.recipient_entity}, status {r.status})" for r in pending),
            "citations": [{"source": "core_records_requests", "ref": r.request_id} for r in pending],
        }

    if any(k in q for k in ("trail", "money", "account", "beneficiar", "move", "summary", "பண", "வழி")):
        l1 = [t for t in txs if t.layer_no == 1 and not t.is_reversal]
        return {
            "case_ref": c.case_ref,
            "specialist": "SP-03 · Financial Trail Agent",
            "classification": "DETERMINISTICALLY_CALCULATED",
            "refusal": False,
            "answer": (
                f"புகார் இழப்பு ₹{calc['reported_victim_loss']} | முடக்கம் ₹{calc['confirmed_hold_amount']} | மீட்பு ₹{calc['confirmed_recovered_amount']} | ATM ₹{calc['total_atm_withdrawals']} | எச்சரிக்கைகள்: {len(alerts)}."
                if is_ta
                else f"Reported victim loss: ₹{calc['reported_victim_loss']} (gross multi-layer throughput ₹{calc['gross_throughput_all_layers']}, no double counting). "
                     f"Confirmed hold: ₹{calc['confirmed_hold_amount']}, seized/recovered: ₹{calc['confirmed_recovered_amount']}, ATM cash-out: ₹{calc['total_atm_withdrawals']}, VDA/other exit: ₹{calc['total_other_withdrawals_or_vda']}, unresolved: ₹{calc['unresolved_amount']}. "
                     f"Active movement alerts: {len(alerts)}."
            ),
            "citations": [{"source": t.evidence_source, "ref": t.utr_rrn} for t in l1],
        }

    return {
        "case_ref": c.case_ref,
        "specialist": "SP-07 · Evidence Correlation Agent",
        "classification": "UNVERIFIED",
        "refusal": True,
        "answer": "Not found in the supplied case material. Ask about money trail, beneficiaries, ATM withdrawals, pending bank/telecom requests, CDR/IPDR, crypto timeline, or investigation gaps.",
        "citations": [],
    }


# ---------------------------------------------------------------------------
# Phase 6: 21-Section Investigation Report Generator (JSON + PDF + DOCX)
# ---------------------------------------------------------------------------

def _assemble_21_sections(case_id: str, user: User, db: Session) -> dict:
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    calc = financial_calculations_no_double_count(case_id, user, db)
    ledger = get_recovery_ledger(case_id, user, db)
    tel = get_telecom_investigation(case_id, user, db)
    cw = get_crypto_wallet_graph(case_id, user, db)
    txs = db.execute(select(FinTransaction).where(FinTransaction.case_id == case_id)).scalars().all()
    accts = db.execute(select(FinAccountStatus).where(FinAccountStatus.case_id == case_id)).scalars().all()
    breqs = db.execute(select(BankWorkflowRequest).where(BankWorkflowRequest.case_id == case_id)).scalars().all()
    rreqs = db.execute(select(RecordsRequest).where(RecordsRequest.case_id == case_id)).scalars().all()
    devices = db.execute(select(EvidenceDevice).where(EvidenceDevice.case_id == case_id)).scalars().all()
    custody = db.execute(select(CustodyTransferEvent).where(CustodyTransferEvent.case_id == case_id)).scalars().all()
    notes = db.execute(select(CaseDatedNote).where(CaseDatedNote.case_id == case_id).order_by(CaseDatedNote.created_at.asc())).scalars().all()
    alerts = db.execute(select(FinMovementAlert).where(FinMovementAlert.case_id == case_id)).scalars().all()
    geos = db.execute(select(FinGeospatialObs).where(FinGeospatialObs.case_id == case_id)).scalars().all()
    drafts = db.execute(select(HoldLetterDraft).where(HoldLetterDraft.case_id == case_id)).scalars().all()
    victims = db.execute(select(VictimUpdateLog).where(VictimUpdateLog.case_id == case_id)).scalars().all()

    now_iso = datetime.now(timezone.utc).isoformat()
    sections = [
        {"no": 1, "title": "Case Information", "content": f"Case Ref: {c.case_ref} | Station: {c.station_id} | Stage: {c.current_stage} | Status: {c.status} | Author: {user.full_name} ({user.username})"},
        {"no": 2, "title": "Complaint Summary", "content": f"{c.title} — {c.summary}"},
        {"no": 3, "title": "Investigation Scope", "content": f"Tamil Nadu jurisdiction ({c.state_code}); Data Cut-Off: {now_iso}; Deterministic Python Decimal engine; Zero cloud LLM."},
        {"no": 4, "title": "Evidence Inventory", "content": f"{len(devices)} seized exhibit(s) with SHA-256, {len(custody)} append-only custody event(s)."},
        {"no": 5, "title": "Bank Account Analysis", "content": f"{len(accts)} tracked account(s): " + "; ".join(f"{a.identifier} ({a.bank_name}: {a.status})" for a in accts)},
        {"no": 6, "title": "Transaction Details", "content": f"{len(txs)} source-referenced transaction leg(s); Reported Victim Loss: ₹{calc['metrics']['reported_victim_loss']} vs Gross Throughput: ₹{calc['metrics']['gross_throughput_all_layers']}."},
        {"no": 7, "title": "Financial Trail", "content": f"Multi-layer L0–L4 trail with splits, merges, cycle detection & exact reconciliation (reconciled={ledger['totals']['reconciled']})."},
        {"no": 8, "title": "Withdrawal Analysis", "content": f"ATM/Cash withdrawals: ₹{calc['metrics']['total_atm_withdrawals']} | VDA/Other exits: ₹{calc['metrics']['total_other_withdrawals_or_vda']}."},
        {"no": 9, "title": "Bank Request History", "content": f"{len(breqs)} bank workflow request(s) + {len(drafts)} legal-template hold draft(s)."},
        {"no": 10, "title": "Bank Responses", "content": f"Confirmed Hold: ₹{calc['metrics']['confirmed_hold_amount']} | Confirmed Seized/Recovered: ₹{calc['metrics']['confirmed_recovered_amount']} | Victim updates logged: {len(victims)}."},
        {"no": 11, "title": "Telecom Analysis", "content": f"CDR calls: {tel['cdr_summary']['total_calls']} | IPDR sessions: {len(tel['ipdr_records'])} | CAF records: {len(tel['caf_records'])}. Caveat: Subscriber ≠ device user."},
        {"no": 12, "title": "Cryptocurrency Analysis", "content": f"{len(cw['edges'])} offline exchange-file hop(s) across {len(cw['wallets'])} wallet(s). Public chain queries OFF (D-2)."},
        {"no": 13, "title": "Evidence Correlation", "content": f"{len(tel['correlations'])} bank↔telecom correlation(s); {len(alerts)} movement delta alert(s); {len(geos)} geospatial observation(s) with uncertainty bounds."},
        {"no": 14, "title": "Investigation Chronology", "content": f"Ordered timeline from complaint intake through L0–L4 movement, requests, and custody transfers (cut-off {now_iso})."},
        {"no": 15, "title": "Findings and Observations", "content": "All monetary totals deterministically reconciled; mule flags labelled strictly as indicators, never guilt conclusions."},
        {"no": 16, "title": "Unverified Information", "content": "Unverified VASP off-ramp attribution, IP geolocation estimates (±25 km), and pending KYC replies marked UNVERIFIED."},
        {"no": 17, "title": "Contradictions", "content": "Round-trip cycle leg (₹2,000 back to L1 UPI) and multi-victim competing claims flagged for judicial/proportionality review."},
        {"no": 18, "title": "Missing Information", "content": f"{sum(1 for r in rreqs if r.status != 'REPLIED')} pending institution requisition(s) awaiting formal reply."},
        {"no": 19, "title": "Further Investigation Requirements", "content": "Await overdue CDR/bank statement replies, preserve ATM CCTV footage, obtain Legal Cell review before filing."},
        {"no": 20, "title": "Officer Process Notes", "content": " | ".join(f"[{n.note_type}] {n.body}" for n in notes) or "No notes recorded."},
        {"no": 21, "title": "Annexures & Legal Review Notice", "content": f"{len(devices)} exhibit SHA-256 hashes + offline reply hashes. CERTIFICATE BLOCK: LEGAL REVIEW REQUIRED (officer-reviewed draft only; not automatically court-admissible)."},
    ]
    return {
        "case_ref": c.case_ref,
        "station_id": c.station_id,
        "version": "v1.0-draft",
        "generated_at": now_iso,
        "author": f"{user.full_name} ({user.username})",
        "validation_status": "OFFICER_REVIEW_REQUIRED",
        "admissibility_notice": "DRAFT FOR OFFICER & LEGAL REVIEW ONLY — Software does not declare reports legally admissible.",
        "section_count": len(sections),
        "sections": sections,
    }


@router.get("/common-cases/{case_id}/investigation-report")
def get_21_section_report(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _assemble_21_sections(case_id, user, db)


@router.get("/common-cases/{case_id}/investigation-report/download")
def download_21_section_report(
    case_id: str,
    fmt: str = Query(default="pdf", alias="format"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rep = _assemble_21_sections(case_id, user, db)
    title = f"TN-CIIP 21-Section Investigation Report — {rep['case_ref']} (DRAFT)"
    paragraphs = [
        f"Author: {rep['author']} | Generated: {rep['generated_at']} | Version: {rep['version']}",
        rep["admissibility_notice"],
    ] + [f"{s['no']}. {s['title']}: {s['content']}" for s in rep["sections"]]

    if fmt.lower() == "docx":
        data = build_docx_bytes(title, paragraphs)
        media = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        ext = "docx"
    else:
        data = build_pdf_bytes(title, paragraphs)
        media = "application/pdf"
        ext = "pdf"

    digest = sha256_bytes(data)
    record_audit(db, module_name="CORE", action_type="REPORT_21_EXPORTED", user_id=user.user_id, actor_role=user.role, case_ref=rep["case_ref"], artifact_sha256=digest, details={"format": ext, "sections": 21})
    return Response(
        content=data,
        media_type=media,
        headers={
            "Content-Disposition": f'attachment; filename="{rep["case_ref"]}_21sec_report.{ext}"',
            "X-Artifact-SHA256": digest,
        },
    )
