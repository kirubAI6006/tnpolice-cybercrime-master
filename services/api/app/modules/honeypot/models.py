"""P3 Honeypot ORM models — immutable raw_messages separated from AI annotations & correlations."""
from __future__ import annotations

from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _uid() -> str:
    return str(uuid4())


class HoneypotConnector(Base):
    __tablename__ = "honeypot_connectors"

    platform: Mapped[str] = mapped_column(String(40), primary_key=True)
    status: Mapped[str] = mapped_column(String(32), default="PENDING_APPROVAL")
    can_send: Mapped[bool] = mapped_column(Boolean, default=False)
    status_reason: Mapped[str] = mapped_column(Text, default="Official API credentials / approval pending")
    integration_mode: Mapped[str] = mapped_column(String(40), default="OFFICIAL_API_ADAPTER")
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class HoneypotCase(Base):
    __tablename__ = "honeypot_cases"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    complaint_ref: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    sanction_ref: Mapped[str] = mapped_column(String(64))
    fraud_category: Mapped[str] = mapped_column(String(64))
    target_handle: Mapped[str] = mapped_column(String(150))
    platform: Mapped[str] = mapped_column(String(40))
    objective: Mapped[str] = mapped_column(Text)
    scope_notes: Mapped[str] = mapped_column(Text, default="Authorised test engagement only. No OTP/password/payment solicitation.")
    status: Mapped[str] = mapped_column(String(32), default="APPROVED")
    created_by: Mapped[str] = mapped_column(String(36))
    approved_by: Mapped[str | None] = mapped_column(String(36), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class HoneypotConversation(Base):
    __tablename__ = "honeypot_conversations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), ForeignKey("honeypot_cases.id", ondelete="CASCADE"), index=True)
    platform: Mapped[str] = mapped_column(String(40))
    counterparty_handle: Mapped[str] = mapped_column(String(150))
    status: Mapped[str] = mapped_column(String(32), default="ACTIVE")  # AWAITING_APPROVAL|ACTIVE|PAUSED|TAKEOVER|STOPPED
    kill_switch_active: Mapped[bool] = mapped_column(Boolean, default=False)
    turns_today: Mapped[int] = mapped_column(Integer, default=0)
    max_turns_per_day: Mapped[int] = mapped_column(Integer, default=20)
    first_message_approved: Mapped[bool] = mapped_column(Boolean, default=True)
    suggested_mo: Mapped[str] = mapped_column(String(64), default="OTHER")
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)


class HoneypotRawMessage(Base):
    """APPEND-ONLY immutable raw messages table (protected by DB trigger)."""
    __tablename__ = "honeypot_raw_messages"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    conversation_id: Mapped[str] = mapped_column(String(36), ForeignKey("honeypot_conversations.id", ondelete="CASCADE"), index=True)
    direction: Mapped[str] = mapped_column(String(16))  # INBOUND | OUTBOUND
    sender_type: Mapped[str] = mapped_column(String(16))  # COUNTERPARTY | AI_ASSISTANT | INVESTIGATOR
    platform_msg_id: Mapped[str] = mapped_column(String(128))
    body_text: Mapped[str] = mapped_column(Text)
    raw_payload_json: Mapped[str] = mapped_column(Text, default="{}")
    sha256: Mapped[str] = mapped_column(String(64))
    sent_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class HoneypotExtractedIndicator(Base):
    __tablename__ = "honeypot_extracted_indicators"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    conversation_id: Mapped[str] = mapped_column(String(36), ForeignKey("honeypot_conversations.id", ondelete="CASCADE"), index=True)
    source_msg_id: Mapped[str] = mapped_column(String(36), ForeignKey("honeypot_raw_messages.id"))
    indicator_type: Mapped[str] = mapped_column(String(32), index=True)
    value: Mapped[str] = mapped_column(Text, index=True)
    classification: Mapped[str] = mapped_column(String(24), default="OBSERVED")  # OBSERVED | CLAIMED | INFERRED
    confidence: Mapped[float] = mapped_column(Float, default=0.9)
    review_status: Mapped[str] = mapped_column(String(24), default="PENDING")  # PENDING | ACCEPTED | REJECTED
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class HoneypotCorrelation(Base):
    __tablename__ = "honeypot_correlations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    indicator_value: Mapped[str] = mapped_column(String(255))
    indicator_type: Mapped[str] = mapped_column(String(32))
    handle_a: Mapped[str] = mapped_column(String(150))
    platform_a: Mapped[str] = mapped_column(String(40))
    handle_b: Mapped[str] = mapped_column(String(150))
    platform_b: Mapped[str] = mapped_column(String(40))
    match_type: Mapped[str] = mapped_column(String(16), default="EXACT")  # EXACT | FUZZY
    score: Mapped[float] = mapped_column(Float, default=1.0)
    human_status: Mapped[str] = mapped_column(String(24), default="PENDING")  # PENDING | ACCEPTED | REJECTED
    reviewer_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class HoneypotPolicyEvent(Base):
    __tablename__ = "honeypot_policy_events"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    conversation_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    direction: Mapped[str] = mapped_column(String(16))
    rule_code: Mapped[str] = mapped_column(String(64))
    decision: Mapped[str] = mapped_column(String(16))  # ALLOW | BLOCK | QUARANTINE
    reason: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
