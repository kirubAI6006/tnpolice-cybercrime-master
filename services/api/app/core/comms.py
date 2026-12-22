"""Core Contact Directory + Internal Officer Messaging & Notification Center."""
from __future__ import annotations

from datetime import datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field
from sqlalchemy import Boolean, DateTime, ForeignKey, String, Text, select, func
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.core.audit import record_audit
from app.core.auth import get_current_user, require_roles
from app.core.db import Base, get_db
from app.core.models import User

router = APIRouter(prefix="/api/core", tags=["directory-messaging"])


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _uid() -> str:
    return str(uuid4())


class DirectoryContact(Base):
    __tablename__ = "core_directory_contacts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    name: Mapped[str] = mapped_column(String(150))
    role_title: Mapped[str] = mapped_column(String(120))
    organization: Mapped[str] = mapped_column(String(150))
    category: Mapped[str] = mapped_column(String(40), index=True)
    district: Mapped[str] = mapped_column(String(100), default="Statewide")
    phone: Mapped[str] = mapped_column(String(64), default="")
    email: Mapped[str] = mapped_column(String(160), default="")
    notes: Mapped[str] = mapped_column(Text, default="")
    is_synthetic_placeholder: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class InternalMessage(Base):
    __tablename__ = "core_internal_messages"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    channel: Mapped[str] = mapped_column(String(64), index=True)  # patrol-triage | supervisor-escalations | legal-review | dm:<uid>
    sender_id: Mapped[str] = mapped_column(String(36), ForeignKey("core_users.user_id"))
    sender_name: Mapped[str] = mapped_column(String(150))
    sender_role: Mapped[str] = mapped_column(String(32))
    recipient_id: Mapped[str | None] = mapped_column(String(36), nullable=True, index=True)
    case_ref: Mapped[str | None] = mapped_column(String(128), nullable=True)
    priority: Mapped[str] = mapped_column(String(16), default="NORMAL")  # NORMAL | HIGH | URGENT
    body: Mapped[str] = mapped_column(Text)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class CoreWSManager:
    def __init__(self) -> None:
        self.clients: list[WebSocket] = []

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        self.clients.append(ws)

    def disconnect(self, ws: WebSocket) -> None:
        if ws in self.clients:
            self.clients.remove(ws)

    async def broadcast(self, event: dict) -> None:
        dead = []
        for ws in self.clients:
            try:
                await ws.send_json(event)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)


core_ws = CoreWSManager()


class ContactCreateReq(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    role_title: str = Field(min_length=2, max_length=120)
    organization: str = Field(min_length=2, max_length=150)
    category: str
    district: str = "Statewide"
    phone: str = ""
    email: str = ""
    notes: str = ""


class MessageCreateReq(BaseModel):
    channel: str = Field(min_length=2, max_length=64)
    recipient_id: str | None = None
    case_ref: str | None = None
    priority: str = "NORMAL"
    body: str = Field(min_length=1, max_length=2000)


VALID_CATEGORIES = {
    "POLICE_STATION",
    "SUPERVISOR_NODAL",
    "TELECOM_NODAL",
    "BANK_NODAL",
    "INTERMEDIARY_ABUSE",
    "LEGAL_CELL",
    "PLATFORM_LIAISON",
}


def seed_directory_and_messages(db: Session) -> None:
    if not db.execute(select(DirectoryContact)).scalars().first():
        # Placeholder .example contacts (rule 9 — replace with official TN Police nodal sheet before prod)
        samples = [
            ("TN-S4C Cyber Crime HQ Desk", "Nodal Officer", "Tamil Nadu Police Cyber Crime Wing", "POLICE_STATION", "Chennai", "000-000-0101", "ccw-hq.demo@tnpolice.example", "Placeholder directory entry; replace with official nodal contact."),
            ("Chennai Cyber Crime PS", "Station House Officer", "Greater Chennai Police", "POLICE_STATION", "Chennai", "000-000-0102", "ccps-chennai.demo@tnpolice.example", "Placeholder contact."),
            ("Coimbatore CCW South", "Inspector of Police", "Coimbatore City Police", "POLICE_STATION", "Coimbatore", "000-000-0103", "ccps-cbe.demo@tnpolice.example", "Placeholder contact."),
            ("Madurai Cyber Crime PS", "Sub-Inspector", "Madurai City Police", "POLICE_STATION", "Madurai", "000-000-0104", "ccps-mdu.demo@tnpolice.example", "Placeholder contact."),
            ("Legal Cell Advisory Desk", "Senior Legal Adviser", "TN Police Legal Cell HQ", "LEGAL_CELL", "Chennai", "000-000-0201", "legal-cell.demo@tnpolice.example", "Reviews Sec 79(3)(b) templates & P3 engagement sanctions."),
            ("Intermediary Abuse Desk (Sample)", "Grievance Officer", "Domain Registrar / Hosting", "INTERMEDIARY_ABUSE", "Statewide", "", "abuse-desk.demo@registrar.example", "Used for draft Sec 79(3)(b) notices."),
            ("Telecom Nodal Officer (Demo)", "LEA Nodal Desk", "Telecom Service Provider", "TELECOM_NODAL", "TN Circle", "000-000-0301", "lea-nodal.demo@telecom.example", "CDR / IPDR / CAF requisition desk."),
            ("Bank Nodal Desk (Demo)", "Fraud Nodal Officer", "Scheduled Commercial Bank", "BANK_NODAL", "Statewide", "000-000-0401", "nodal-fraud.demo@bank.example", "Beneficiary KYC & freeze requisitions."),
            ("Telegram Law Enforcement Desk", "Platform Liaison", "Official API / LEA Channel", "PLATFORM_LIAISON", "Statewide", "", "lea-liaison.demo@platform.example", "Placeholder until official channel verified."),
        ]
        for nm, rt, org, cat, dist, ph, em, nt in samples:
            db.add(DirectoryContact(name=nm, role_title=rt, organization=org, category=cat, district=dist, phone=ph, email=em, notes=nt, is_synthetic_placeholder=True))
        db.commit()

    if not db.execute(select(InternalMessage)).scalars().first():
        sup = db.execute(select(User).where(User.username == "supervisor@demo.local")).scalar_one_or_none()
        pat = db.execute(select(User).where(User.username == "patrol@demo.local")).scalar_one_or_none()
        if sup:
            db.add(InternalMessage(
                channel="supervisor-escalations",
                sender_id=sup.user_id, sender_name=sup.full_name, sender_role=sup.role,
                case_ref="NCRP-2026-TN-9001", priority="HIGH",
                body="Please verify look-alike domain sbi-kyc-update-alert.xyz on desktop before drafting Sec 79(3)(b) notice.",
                is_read=False,
            ))
        if pat:
            db.add(InternalMessage(
                channel="patrol-triage",
                sender_id=pat.user_id, sender_name=pat.full_name, sender_role=pat.role,
                case_ref="NCRP-2026-TN-9002", priority="NORMAL",
                body="UPI flashdeal.pay@okaxis appeared in both P1 NCRP-2026-TN-9002 and P3 @flashdeal_seller. Cross-module link flagged.",
                is_read=False,
            ))
        db.commit()


@router.websocket("/ws")
async def core_ws_endpoint(ws: WebSocket):
    await core_ws.connect(ws)
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        core_ws.disconnect(ws)


@router.get("/directory")
def list_directory(
    category: str = Query(default=""),
    q: str = Query(default=""),
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(DirectoryContact).order_by(DirectoryContact.category.asc(), DirectoryContact.name.asc())
    if category:
        stmt = stmt.where(DirectoryContact.category == category.upper())
    rows = db.execute(stmt).scalars().all()
    term = q.strip().lower()
    out = []
    for c in rows:
        hay = f"{c.name} {c.role_title} {c.organization} {c.district} {c.email} {c.phone}".lower()
        if term and term not in hay:
            continue
        out.append({
            "id": c.id, "name": c.name, "role_title": c.role_title, "organization": c.organization,
            "category": c.category, "district": c.district, "phone": c.phone, "email": c.email,
            "notes": c.notes, "is_synthetic_placeholder": c.is_synthetic_placeholder,
        })
    return {"count": len(out), "contacts": out}


@router.post("/directory")
def create_contact(
    body: ContactCreateReq,
    user: User = Depends(require_roles("ADMIN", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    cat = body.category.upper()
    if cat not in VALID_CATEGORIES:
        raise HTTPException(status_code=400, detail="INVALID_CATEGORY")
    c = DirectoryContact(
        name=body.name.strip(), role_title=body.role_title.strip(),
        organization=body.organization.strip(), category=cat,
        district=body.district.strip(), phone=body.phone.strip(),
        email=body.email.strip(), notes=body.notes.strip(),
        is_synthetic_placeholder=False,
    )
    db.add(c)
    db.commit()
    db.refresh(c)
    record_audit(db, module_name="CORE", action_type="DIRECTORY_CONTACT_ADDED", user_id=user.user_id, actor_role=user.role, details={"name": c.name, "category": cat})
    return {"id": c.id, "name": c.name, "category": c.category}


@router.delete("/directory/{contact_id}")
def delete_contact(
    contact_id: str,
    user: User = Depends(require_roles("ADMIN", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    c = db.execute(select(DirectoryContact).where(DirectoryContact.id == contact_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CONTACT_NOT_FOUND")
    db.delete(c)
    db.commit()
    record_audit(db, module_name="CORE", action_type="DIRECTORY_CONTACT_DELETED", user_id=user.user_id, actor_role=user.role, details={"id": contact_id, "name": c.name})
    return {"deleted": True}


@router.get("/directory/officers")
def list_officer_roster(_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.execute(select(User).where(User.is_active == True).order_by(User.role.asc(), User.full_name.asc())).scalars().all()  # noqa: E712
    return {
        "officers": [
            {
                "user_id": u.user_id, "full_name": u.full_name, "username": u.username,
                "role": u.role, "badge_number": u.badge_number,
                "station_name": u.station_name, "district": u.district,
            }
            for u in rows
        ]
    }


@router.get("/messages")
def list_messages(
    channel: str = Query(default=""),
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(InternalMessage).order_by(InternalMessage.created_at.asc()).limit(200)
    if channel:
        stmt = stmt.where(InternalMessage.channel == channel)
    rows = db.execute(stmt).scalars().all()
    unread = db.scalar(select(func.count(InternalMessage.id)).where(InternalMessage.is_read == False)) or 0  # noqa: E712
    return {
        "unread_count": unread,
        "messages": [
            {
                "id": m.id, "channel": m.channel, "sender_id": m.sender_id,
                "sender_name": m.sender_name, "sender_role": m.sender_role,
                "recipient_id": m.recipient_id, "case_ref": m.case_ref,
                "priority": m.priority, "body": m.body, "is_read": m.is_read,
                "created_at": m.created_at.isoformat() if m.created_at else "",
            }
            for m in rows
        ],
    }


@router.get("/messages/unread")
def unread_count(_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    cnt = db.scalar(select(func.count(InternalMessage.id)).where(InternalMessage.is_read == False)) or 0  # noqa: E712
    return {"unread_count": cnt}


@router.post("/messages")
async def send_message(
    body: MessageCreateReq,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prio = body.priority.upper()
    if prio not in ("NORMAL", "HIGH", "URGENT"):
        prio = "NORMAL"
    m = InternalMessage(
        channel=body.channel.strip(),
        sender_id=user.user_id,
        sender_name=user.full_name,
        sender_role=user.role,
        recipient_id=body.recipient_id,
        case_ref=body.case_ref.strip() if body.case_ref else None,
        priority=prio,
        body=body.body.strip(),
        is_read=False,
    )
    db.add(m)
    db.commit()
    db.refresh(m)
    record_audit(
        db, module_name="CORE", action_type="INTERNAL_MESSAGE_SENT",
        user_id=user.user_id, actor_role=user.role, case_ref=m.case_ref,
        details={"channel": m.channel, "priority": m.priority, "msg_id": m.id},
    )
    await core_ws.broadcast({"event": "internal_message", "channel": m.channel, "msg_id": m.id, "priority": m.priority})
    return {"id": m.id, "channel": m.channel, "created_at": m.created_at.isoformat()}


@router.post("/messages/{channel}/read")
def mark_channel_read(channel: str, _user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.execute(select(InternalMessage).where(InternalMessage.channel == channel, InternalMessage.is_read == False)).scalars().all()  # noqa: E712
    for r in rows:
        r.is_read = True
    db.commit()
    return {"marked_read": len(rows)}
