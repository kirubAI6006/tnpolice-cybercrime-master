"""Stages 5, 6, 8, 9: Records Requests & Gaps, Offline Crypto Timeline Import, Immutable Dated Notes, Court Report & Supervisor Overdue Queue."""
from __future__ import annotations

import csv
import io
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import DateTime, Integer, String, Text, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.core.audit import record_audit
from app.core.auth import get_current_user, require_roles
from app.core.custody import CustodyTransferEvent, EvidenceDevice
from app.core.db import Base, get_db
from app.core.evidence import sha256_text
from app.core.hold_recovery import HoldLetterDraft, VictimUpdateLog, get_recovery_ledger
from app.core.models import User
from app.core.station_ops import _assert_case_access
from app.core.stations import CommonCase, _user_station_scope

router = APIRouter(prefix="/api/core", tags=["records-crypto-court"])

REQ_TYPES = ("TELECOM_CDR", "TELECOM_CAF", "BANK_STATEMENT", "BANK_KYC", "CRYPTO_EXCHANGE")


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _uid() -> str:
    return str(uuid.uuid4())


def _is_overdue(due_iso: str) -> bool:
    if not due_iso:
        return False
    try:
        dt = datetime.fromisoformat(due_iso.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt < _utcnow()
    except Exception:
        return False


# ---------------------------------------------------------------------------
# ORM Models
# ---------------------------------------------------------------------------

class RecordsRequest(Base):
    __tablename__ = "core_records_requests"
    request_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), index=True)
    case_ref: Mapped[str] = mapped_column(String(64), index=True)
    station_id: Mapped[str] = mapped_column(String(32), index=True)
    request_type: Mapped[str] = mapped_column(String(32))
    target_identifier: Mapped[str] = mapped_column(String(120))
    recipient_entity: Mapped[str] = mapped_column(String(160))
    period_from: Mapped[str] = mapped_column(String(32), default="")
    period_to: Mapped[str] = mapped_column(String(32), default="")
    status: Mapped[str] = mapped_column(String(24), default="DRAFTED")  # DRAFTED|SENT_BY_OFFICER|REPLIED
    due_at: Mapped[str] = mapped_column(String(40), default="")
    reply_file_name: Mapped[str] = mapped_column(String(160), default="")
    reply_file_sha256: Mapped[str] = mapped_column(String(64), default="")
    created_by: Mapped[str] = mapped_column(String(80))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class CryptoTimelineEntry(Base):
    __tablename__ = "core_crypto_timeline"
    entry_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), index=True)
    case_ref: Mapped[str] = mapped_column(String(64), index=True)
    station_id: Mapped[str] = mapped_column(String(32), index=True)
    tx_timestamp: Mapped[str] = mapped_column(String(40), index=True)
    tx_hash: Mapped[str] = mapped_column(String(128))
    from_wallet: Mapped[str] = mapped_column(String(128))
    to_wallet: Mapped[str] = mapped_column(String(128))
    asset: Mapped[str] = mapped_column(String(24), default="USDT-TRC20")
    amount: Mapped[str] = mapped_column(String(32))
    source_file: Mapped[str] = mapped_column(String(160))
    source_row: Mapped[int] = mapped_column(Integer, default=2)
    source_sha256: Mapped[str] = mapped_column(String(64), default="")
    label: Mapped[str] = mapped_column(String(24), default="REPORTED")
    imported_by: Mapped[str] = mapped_column(String(80))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class CaseDatedNote(Base):
    """Append-only dated investigator notes (DB trigger blocks UPDATE/DELETE — Stage 8, R-13)."""
    __tablename__ = "core_case_dated_notes"
    note_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), index=True)
    case_ref: Mapped[str] = mapped_column(String(64), index=True)
    station_id: Mapped[str] = mapped_column(String(32), index=True)
    note_type: Mapped[str] = mapped_column(String(32), default="PROCESS_NOTE")  # PROCESS_NOTE|CORRECTION|SUPERVISOR_NOTE
    body: Mapped[str] = mapped_column(Text)
    supersedes_note_id: Mapped[str] = mapped_column(String(36), default="")
    author_username: Mapped[str] = mapped_column(String(80))
    content_sha256: Mapped[str] = mapped_column(String(64), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


def seed_records_crypto_court(db: Session) -> None:
    chn = db.execute(select(CommonCase).where(CommonCase.case_ref == "TN-SYN-CHN-2026-0001")).scalar_one_or_none()
    if chn:
        if not db.execute(select(RecordsRequest).where(RecordsRequest.case_id == chn.case_id)).first():
            db.add_all([
                RecordsRequest(
                    case_id=chn.case_id, case_ref=chn.case_ref, station_id=chn.station_id,
                    request_type="TELECOM_CDR", target_identifier="+919840123456",
                    recipient_entity="DemoTel TN Circle Nodal Desk",
                    period_from="2026-12-01", period_to="2026-12-20",
                    status="SENT_BY_OFFICER",
                    due_at=(_utcnow() - timedelta(hours=18)).isoformat(),
                    created_by="chn.io@demo.local",
                ),
                RecordsRequest(
                    case_id=chn.case_id, case_ref=chn.case_ref, station_id=chn.station_id,
                    request_type="BANK_KYC", target_identifier="sbi.verify@okhdfcbank",
                    recipient_entity="DemoBank Nodal KYC Desk (Synthetic)",
                    period_from="2026-12-01", period_to="2026-12-21",
                    status="REPLIED",
                    due_at=(_utcnow() + timedelta(hours=24)).isoformat(),
                    reply_file_name="demobank_kyc_reply_01.pdf",
                    reply_file_sha256=sha256_text("SYNTHETIC_BANK_KYC_REPLY_01"),
                    created_by="chn.io@demo.local",
                ),
                RecordsRequest(
                    case_id=chn.case_id, case_ref=chn.case_ref, station_id=chn.station_id,
                    request_type="BANK_STATEMENT", target_identifier="ACCT-SYN-L3-7721",
                    recipient_entity="DemoBank D Nodal Desk (Synthetic)",
                    period_from="2026-12-15", period_to="2026-12-22",
                    status="SENT_BY_OFFICER",
                    due_at=(_utcnow() + timedelta(hours=30)).isoformat(),
                    created_by="chn.io@demo.local",
                ),
                RecordsRequest(
                    case_id=chn.case_id, case_ref=chn.case_ref, station_id=chn.station_id,
                    request_type="CRYPTO_EXCHANGE", target_identifier="CRYPTO-TRC20-OFFRAMP",
                    recipient_entity="DemoVASP Compliance Desk (Offline Reply)",
                    period_from="2026-12-18", period_to="2026-12-22",
                    status="DRAFTED",
                    due_at=(_utcnow() + timedelta(hours=48)).isoformat(),
                    created_by="chn.io@demo.local",
                ),
            ])
        if not db.execute(select(CryptoTimelineEntry).where(CryptoTimelineEntry.case_id == chn.case_id)).first():
            src_sha = sha256_text("SYNTHETIC_EXCHANGE_REPLY_CSV|TN-SYN-CHN-2026-0001")
            db.add_all([
                CryptoTimelineEntry(
                    case_id=chn.case_id, case_ref=chn.case_ref, station_id=chn.station_id,
                    tx_timestamp="2026-12-20T16:05:00Z", tx_hash="SYN-TRC20-HASH-001",
                    from_wallet="ACCT-SYN-L3-7721-FIAT-ONRAMP", to_wallet="TW-SYN-HOTWALLET-01",
                    asset="USDT-TRC20", amount="105.00", source_file="demo_exchange_reply.csv",
                    source_row=2, source_sha256=src_sha, label="TRACED", imported_by="chn.io@demo.local",
                ),
                CryptoTimelineEntry(
                    case_id=chn.case_id, case_ref=chn.case_ref, station_id=chn.station_id,
                    tx_timestamp="2026-12-20T16:18:00Z", tx_hash="SYN-TRC20-HASH-002",
                    from_wallet="TW-SYN-HOTWALLET-01", to_wallet="TW-SYN-BRIDGE-02",
                    asset="USDT-TRC20", amount="104.50", source_file="demo_exchange_reply.csv",
                    source_row=3, source_sha256=src_sha, label="TRACED", imported_by="chn.io@demo.local",
                ),
                CryptoTimelineEntry(
                    case_id=chn.case_id, case_ref=chn.case_ref, station_id=chn.station_id,
                    tx_timestamp="2026-12-20T16:42:00Z", tx_hash="SYN-TRC20-HASH-003",
                    from_wallet="TW-SYN-BRIDGE-02", to_wallet="CRYPTO-TRC20-OFFRAMP",
                    asset="USDT-TRC20", amount="103.80", source_file="demo_exchange_reply.csv",
                    source_row=4, source_sha256=src_sha, label="REPORTED", imported_by="chn.io@demo.local",
                ),
            ])
        if not db.execute(select(CaseDatedNote).where(CaseDatedNote.case_id == chn.case_id)).first():
            t1 = "Initial Layer-1 to Layer-4 money trail reconciled; DemoPay escrow hold draft prepared for supervisor sign-off."
            n1 = CaseDatedNote(
                case_id=chn.case_id, case_ref=chn.case_ref, station_id=chn.station_id,
                note_type="PROCESS_NOTE", body=t1, author_username="chn.io@demo.local",
                content_sha256=sha256_text(t1),
            )
            db.add(n1)
            db.flush()
            t2 = "Range supervisor reviewed Layer-1 competing claims; directed zero auto-allocation pending judicial order."
            t3 = "Correction addendum: ATM cash-out terminal code confirmed as ATM-CASHOUT-MDU-09 per bank switch reply."
            db.add_all([
                CaseDatedNote(
                    case_id=chn.case_id, case_ref=chn.case_ref, station_id=chn.station_id,
                    note_type="SUPERVISOR_NOTE", body=t2, author_username="chn.sup@demo.local",
                    content_sha256=sha256_text(t2),
                ),
                CaseDatedNote(
                    case_id=chn.case_id, case_ref=chn.case_ref, station_id=chn.station_id,
                    note_type="CORRECTION", body=t3, supersedes_note_id=n1.note_id,
                    author_username="chn.io@demo.local", content_sha256=sha256_text(t3),
                ),
            ])
    mdu = db.execute(select(CommonCase).where(CommonCase.case_ref == "TN-SYN-MDU-2026-0001")).scalar_one_or_none()
    if mdu:
        if not db.execute(select(RecordsRequest).where(RecordsRequest.case_id == mdu.case_id)).first():
            db.add(RecordsRequest(
                case_id=mdu.case_id, case_ref=mdu.case_ref, station_id=mdu.station_id,
                request_type="TELECOM_CAF", target_identifier="+919840778899",
                recipient_entity="DemoTel Madurai Circle (Synthetic)",
                period_from="2026-12-10", period_to="2026-12-22",
                status="SENT_BY_OFFICER", due_at=(_utcnow() - timedelta(hours=5)).isoformat(),
                created_by="mdu.io@demo.local",
            ))
        if not db.execute(select(CaseDatedNote).where(CaseDatedNote.case_id == mdu.case_id)).first():
            tm = "Madurai station intake complete; CAF requisition issued for linked mobile identifier (SYNTHETIC_DEMO)."
            db.add(CaseDatedNote(
                case_id=mdu.case_id, case_ref=mdu.case_ref, station_id=mdu.station_id,
                note_type="PROCESS_NOTE", body=tm, author_username="mdu.io@demo.local",
                content_sha256=sha256_text(tm),
            ))
    db.commit()


# ---------------------------------------------------------------------------
# Stage 5: Records Requests & Gap List (PP-7, PP-8)
# ---------------------------------------------------------------------------

class CreateRecordsReq(BaseModel):
    request_type: str
    target_identifier: str = Field(min_length=2, max_length=120)
    recipient_entity: str = Field(min_length=2, max_length=160)
    period_from: str = ""
    period_to: str = ""
    due_hours: int = 48


class MarkReplyReq(BaseModel):
    reply_file_name: str = Field(min_length=2, max_length=160)
    reply_file_sha256: str = ""


@router.get("/common-cases/{case_id}/records-requests")
def list_records_requests(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    rows = db.execute(
        select(RecordsRequest).where(RecordsRequest.case_id == case_id).order_by(RecordsRequest.created_at.desc())
    ).scalars().all()
    items = []
    awaited_gaps = []
    for r in rows:
        overdue = r.status != "REPLIED" and _is_overdue(r.due_at)
        item = {
            "request_id": r.request_id,
            "request_type": r.request_type,
            "target_identifier": r.target_identifier,
            "recipient_entity": r.recipient_entity,
            "period_from": r.period_from,
            "period_to": r.period_to,
            "status": r.status,
            "overdue": overdue,
            "due_at": r.due_at,
            "reply_file_name": r.reply_file_name,
            "reply_file_sha256": r.reply_file_sha256,
            "created_by": r.created_by,
        }
        items.append(item)
        if r.status != "REPLIED":
            awaited_gaps.append({
                "request_type": r.request_type,
                "target_identifier": r.target_identifier,
                "recipient_entity": r.recipient_entity,
                "overdue": overdue,
                "due_at": r.due_at,
            })
    return {"case_ref": c.case_ref, "requests": items, "awaited_gaps": awaited_gaps}


@router.post("/common-cases/{case_id}/records-requests")
def create_records_request(
    case_id: str,
    body: CreateRecordsReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    rtype = body.request_type.upper().strip()
    if rtype not in REQ_TYPES:
        raise HTTPException(status_code=400, detail=f"INVALID_REQUEST_TYPE: {REQ_TYPES}")
    r = RecordsRequest(
        case_id=c.case_id, case_ref=c.case_ref, station_id=c.station_id,
        request_type=rtype, target_identifier=body.target_identifier.strip(),
        recipient_entity=body.recipient_entity.strip(),
        period_from=body.period_from.strip(), period_to=body.period_to.strip(),
        status="DRAFTED", due_at=(_utcnow() + timedelta(hours=max(1, body.due_hours))).isoformat(),
        created_by=user.username,
    )
    db.add(r)
    db.commit()
    record_audit(db, module_name="CORE", action_type="RECORDS_REQUEST_DRAFTED", user_id=user.user_id, actor_role=user.role, case_ref=c.case_ref, details={"request_id": r.request_id, "type": rtype, "target": r.target_identifier})
    return {"request_id": r.request_id, "status": r.status, "due_at": r.due_at}


@router.post("/records-requests/{request_id}/mark-reply")
def mark_records_reply(
    request_id: str,
    body: MarkReplyReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    r = db.execute(select(RecordsRequest).where(RecordsRequest.request_id == request_id)).scalar_one_or_none()
    if not r:
        raise HTTPException(status_code=404, detail="REQUEST_NOT_FOUND")
    c = db.execute(select(CommonCase).where(CommonCase.case_id == r.case_id)).scalar_one_or_none()
    if c:
        _assert_case_access(db, user, c)
    r.status = "REPLIED"
    r.reply_file_name = body.reply_file_name.strip()
    r.reply_file_sha256 = body.reply_file_sha256.strip() or sha256_text(f"{r.request_id}|{r.reply_file_name}")
    db.commit()
    record_audit(db, module_name="CORE", action_type="RECORDS_REPLY_IMPORTED", user_id=user.user_id, actor_role=user.role, case_ref=r.case_ref, artifact_sha256=r.reply_file_sha256, details={"request_id": r.request_id, "file": r.reply_file_name})
    return {"request_id": r.request_id, "status": r.status, "reply_file_sha256": r.reply_file_sha256}


# ---------------------------------------------------------------------------
# Stage 6: Offline Crypto Timeline Import (PP-9, H10 — Public Chain BLOCKED)
# ---------------------------------------------------------------------------

class CryptoImportReq(BaseModel):
    csv_text: str = Field(min_length=5, max_length=250_000)
    source_file: str = "exchange_reply.csv"


@router.get("/common-cases/{case_id}/crypto-timeline")
def get_crypto_timeline(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    rows = db.execute(
        select(CryptoTimelineEntry).where(CryptoTimelineEntry.case_id == case_id).order_by(CryptoTimelineEntry.tx_timestamp.asc())
    ).scalars().all()
    return {
        "case_ref": c.case_ref,
        "public_chain_query_status": "NOT_BUILT_BLOCKED (flag CRYPTO_PUBLIC_CHAIN OFF — D-2/H10)",
        "entries": [
            {
                "entry_id": e.entry_id,
                "tx_timestamp": e.tx_timestamp,
                "tx_hash": e.tx_hash,
                "from_wallet": e.from_wallet,
                "to_wallet": e.to_wallet,
                "asset": e.asset,
                "amount": e.amount,
                "source_file": e.source_file,
                "source_row": e.source_row,
                "source_sha256": e.source_sha256,
                "label": e.label,
            }
            for e in rows
        ],
    }


@router.post("/common-cases/{case_id}/crypto-import")
def import_crypto_csv(
    case_id: str,
    body: CryptoImportReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    file_sha = sha256_text(body.csv_text)
    reader = csv.DictReader(io.StringIO(body.csv_text.strip()))
    accepted = 0
    rejected_rows = []
    for idx, raw in enumerate(reader, start=2):
        row = {(k or "").strip().lower(): (v or "").strip() for k, v in raw.items()}
        ts = row.get("tx_timestamp") or row.get("timestamp") or ""
        txh = row.get("tx_hash") or row.get("hash") or ""
        fw = row.get("from_wallet") or row.get("from") or ""
        tw = row.get("to_wallet") or row.get("to") or ""
        raw_amt = (row.get("amount") or "").replace(",", "").strip()
        if not ts or not fw or not tw:
            rejected_rows.append({"row": idx, "reason": "MISSING_TIMESTAMP_OR_WALLET"})
            continue
        try:
            amt = Decimal(raw_amt)
            if amt <= 0:
                raise ValueError("non-positive")
        except Exception:
            rejected_rows.append({"row": idx, "reason": "INVALID_AMOUNT"})
            continue
        db.add(CryptoTimelineEntry(
            case_id=c.case_id, case_ref=c.case_ref, station_id=c.station_id,
            tx_timestamp=ts, tx_hash=txh or f"NO-HASH-ROW-{idx}",
            from_wallet=fw, to_wallet=tw,
            asset=(row.get("asset") or "USDT-TRC20").upper(),
            amount=str(amt.quantize(Decimal("0.01"))),
            source_file=body.source_file.strip(), source_row=idx,
            source_sha256=file_sha, label="TRACED", imported_by=user.username,
        ))
        accepted += 1
    db.commit()
    record_audit(db, module_name="CORE", action_type="CRYPTO_EXCHANGE_FILE_IMPORTED", user_id=user.user_id, actor_role=user.role, case_ref=c.case_ref, artifact_sha256=file_sha, details={"accepted": accepted, "rejected": len(rejected_rows)})
    return {"accepted_count": accepted, "rejected_count": len(rejected_rows), "rejected_rows": rejected_rows, "source_sha256": file_sha}


@router.post("/common-cases/{case_id}/crypto-public-query")
def blocked_public_chain_query(case_id: str, _user: User = Depends(get_current_user)):
    """H10 / D-2: Public blockchain tracing is NOT built and permanently blocked while CRYPTO_PUBLIC_CHAIN is OFF."""
    raise HTTPException(
        status_code=403,
        detail="CRYPTO_PUBLIC_CHAIN_BLOCKED: Public blockchain queries are disabled pending department decision D-2 (H10). Import exchange reply files offline.",
    )


# ---------------------------------------------------------------------------
# Stage 8: Immutable Dated Case Notes & Versioned Court Report (PP-12, R-13)
# ---------------------------------------------------------------------------

class AddDatedNoteReq(BaseModel):
    body: str = Field(min_length=5, max_length=4000)
    note_type: str = "PROCESS_NOTE"
    supersedes_note_id: str = ""


@router.get("/common-cases/{case_id}/dated-notes")
def list_dated_notes(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    notes = db.execute(
        select(CaseDatedNote).where(CaseDatedNote.case_id == case_id).order_by(CaseDatedNote.created_at.asc())
    ).scalars().all()
    return {
        "case_ref": c.case_ref,
        "notes": [
            {
                "note_id": n.note_id,
                "note_type": n.note_type,
                "body": n.body,
                "supersedes_note_id": n.supersedes_note_id,
                "author_username": n.author_username,
                "content_sha256": n.content_sha256,
                "created_at": n.created_at.isoformat(),
            }
            for n in notes
        ],
        "rule": "Append-only dated notes: edits/deletes blocked at DB trigger level; corrections are appended as new notes (Stage 8 / R-13).",
    }


@router.post("/common-cases/{case_id}/dated-notes")
def add_dated_note(
    case_id: str,
    body: AddDatedNoteReq,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR", "LEGAL_CELL")),
    db: Session = Depends(get_db),
):
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    ntype = body.note_type.upper().strip()
    if ntype not in ("PROCESS_NOTE", "CORRECTION", "SUPERVISOR_NOTE"):
        raise HTTPException(status_code=400, detail="INVALID_NOTE_TYPE")
    digest = sha256_text(body.body.strip())
    n = CaseDatedNote(
        case_id=c.case_id, case_ref=c.case_ref, station_id=c.station_id,
        note_type=ntype, body=body.body.strip(),
        supersedes_note_id=body.supersedes_note_id.strip(),
        author_username=user.username, content_sha256=digest,
    )
    db.add(n)
    db.commit()
    record_audit(db, module_name="CORE", action_type="DATED_NOTE_APPENDED", user_id=user.user_id, actor_role=user.role, case_ref=c.case_ref, artifact_sha256=digest, details={"note_id": n.note_id, "note_type": ntype})
    return {"note_id": n.note_id, "content_sha256": digest}


@router.get("/common-cases/{case_id}/court-report")
def build_court_report(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Stage 8 (PP-12, H3): Linked court report with annexure SHA-256 list, process notes & unfilled certificate placeholder."""
    c = db.execute(select(CommonCase).where(CommonCase.case_id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    _assert_case_access(db, user, c)
    ledger = get_recovery_ledger(case_id, user, db)
    devices = db.execute(select(EvidenceDevice).where(EvidenceDevice.case_id == case_id)).scalars().all()
    custody = db.execute(select(CustodyTransferEvent).where(CustodyTransferEvent.case_id == case_id)).scalars().all()
    crypto = db.execute(select(CryptoTimelineEntry).where(CryptoTimelineEntry.case_id == case_id).order_by(CryptoTimelineEntry.tx_timestamp.asc())).scalars().all()
    notes = db.execute(select(CaseDatedNote).where(CaseDatedNote.case_id == case_id).order_by(CaseDatedNote.created_at.asc())).scalars().all()
    reqs = db.execute(select(RecordsRequest).where(RecordsRequest.case_id == case_id)).scalars().all()

    annexures = []
    for d in devices:
        annexures.append({"annexure_type": "SEIZED_EXHIBIT", "ref": d.label, "sha256": d.image_sha256, "status": d.integrity_status})
    seen_crypto = set()
    for ce in crypto:
        if ce.source_sha256 and ce.source_sha256 not in seen_crypto:
            seen_crypto.add(ce.source_sha256)
            annexures.append({"annexure_type": "CRYPTO_EXCHANGE_REPLY", "ref": ce.source_file, "sha256": ce.source_sha256, "status": "IMPORTED_OFFLINE"})
    for rq in reqs:
        if rq.reply_file_sha256:
            annexures.append({"annexure_type": f"REPLY_{rq.request_type}", "ref": rq.reply_file_name, "sha256": rq.reply_file_sha256, "status": "REPLIED"})

    return {
        "case_ref": c.case_ref,
        "station_id": c.station_id,
        "title": c.title,
        "report_version": "v1.0-draft",
        "generated_at": _utcnow().isoformat(),
        "generated_by": user.username,
        "recovery_summary": ledger["totals"],
        "annexures": annexures,
        "custody_event_count": len(custody),
        "process_notes": [
            {"note_id": n.note_id, "note_type": n.note_type, "body": n.body, "author": n.author_username, "created_at": n.created_at.isoformat(), "sha256": n.content_sha256}
            for n in notes
        ],
        "certificate_block": {
            "status": "LEGAL REVIEW REQUIRED",
            "filled": False,
            "placeholder_text": "LEGAL REVIEW REQUIRED — Electronic record certificate block intentionally unfilled until Legal Cell approves official wording & officer signs (H3 / Stage 8).",
        },
    }


# ---------------------------------------------------------------------------
# Stage 9: Station-Scoped Supervisor Overdue Queue (PP-13, R-14)
# ---------------------------------------------------------------------------

@router.get("/supervisor/overdue-queue")
def supervisor_overdue_queue(
    user: User = Depends(require_roles("SUPERVISOR", "INVESTIGATING_OFFICER", "LEGAL_CELL", "AUDITOR")),
    db: Session = Depends(get_db),
):
    """Stage 9 (PP-13, R-14): Overdue hold drafts, records requests, and victim updates scoped to user's station(s)."""
    station_ids, is_statewide = _user_station_scope(db, user)

    h_stmt = select(HoldLetterDraft).where(HoldLetterDraft.status.in_(["DRAFTED", "APPROVED", "SENT_BY_OFFICER"]))
    r_stmt = select(RecordsRequest).where(RecordsRequest.status != "REPLIED")
    v_stmt = select(VictimUpdateLog)
    if not is_statewide:
        slist = list(station_ids)
        h_stmt = h_stmt.where(HoldLetterDraft.station_id.in_(slist))
        r_stmt = r_stmt.where(RecordsRequest.station_id.in_(slist))
        v_stmt = v_stmt.where(VictimUpdateLog.station_id.in_(slist))

    overdue_items = []
    for h in db.execute(h_stmt).scalars().all():
        if _is_overdue(h.due_at):
            overdue_items.append({
                "kind": "HOLD_DRAFT",
                "id": h.draft_id,
                "case_ref": h.case_ref,
                "station_id": h.station_id,
                "owner": h.drafted_by,
                "target": f"{h.account_identifier} ({h.bank_name})",
                "status": h.status,
                "due_at": h.due_at,
            })
    for r in db.execute(r_stmt).scalars().all():
        if _is_overdue(r.due_at):
            overdue_items.append({
                "kind": "RECORDS_REQUEST",
                "id": r.request_id,
                "case_ref": r.case_ref,
                "station_id": r.station_id,
                "owner": r.created_by,
                "target": f"{r.request_type}: {r.target_identifier}",
                "status": r.status,
                "due_at": r.due_at,
            })
    for v in db.execute(v_stmt).scalars().all():
        if _is_overdue(v.next_due_at):
            overdue_items.append({
                "kind": "VICTIM_UPDATE",
                "id": v.update_id,
                "case_ref": v.case_ref,
                "station_id": v.station_id,
                "owner": v.officer_username,
                "target": f"{v.victim_ref} ({v.contact_masked})",
                "status": "UPDATE_DUE",
                "due_at": v.next_due_at,
            })
    overdue_items.sort(key=lambda x: x["due_at"])
    return {
        "station_scope": "STATE_WIDE" if is_statewide else sorted(station_ids),
        "overdue_count": len(overdue_items),
        "items": overdue_items,
    }
