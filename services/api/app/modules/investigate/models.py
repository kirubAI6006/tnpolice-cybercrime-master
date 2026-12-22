"""P2 Investigate ORM models — strictly Zone B loopback-only."""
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


class InvCase(Base):
    __tablename__ = "inv_cases"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    crime_no: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    incident_date: Mapped[str] = mapped_column(String(32))
    station: Mapped[str] = mapped_column(String(128))
    district: Mapped[str] = mapped_column(String(100))
    description: Mapped[str] = mapped_column(Text, default="")
    folder_path: Mapped[str | None] = mapped_column(Text, nullable=True, unique=True)
    owner_id: Mapped[str] = mapped_column(String(36), index=True)
    status: Mapped[str] = mapped_column(String(32), default="OPEN")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class InvFile(Base):
    __tablename__ = "inv_evidence_files"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), ForeignKey("inv_cases.id", ondelete="CASCADE"), index=True)
    file_name: Mapped[str] = mapped_column(String(255))
    rel_path: Mapped[str] = mapped_column(Text)
    file_size: Mapped[int] = mapped_column(Integer, default=0)
    sha256_raw: Mapped[str] = mapped_column(String(64))
    detected_format: Mapped[str] = mapped_column(String(32))
    record_type: Mapped[str] = mapped_column(String(32), default="OTHER")  # CDR|IPDR|CAF|BANK|OTHER
    status: Mapped[str] = mapped_column(String(32), default="READY")  # READY|NEEDS_OCR|PARSED|UNSUPPORTED|ERROR
    rows_accepted: Mapped[int] = mapped_column(Integer, default=0)
    rows_rejected: Mapped[int] = mapped_column(Integer, default=0)
    ocr_confidence: Mapped[float | None] = mapped_column(Float, nullable=True)
    warnings: Mapped[str] = mapped_column(Text, default="")
    scanned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class InvRecord(Base):
    __tablename__ = "inv_parsed_records"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), ForeignKey("inv_cases.id", ondelete="CASCADE"), index=True)
    file_id: Mapped[str] = mapped_column(String(36), ForeignKey("inv_evidence_files.id", ondelete="CASCADE"), index=True)
    file_name: Mapped[str] = mapped_column(String(255))
    record_type: Mapped[str] = mapped_column(String(16), index=True)  # CDR|IPDR|CAF|BANK
    row_ref: Mapped[str] = mapped_column(String(64))
    primary_entity: Mapped[str | None] = mapped_column(String(128), nullable=True, index=True)
    secondary_entity: Mapped[str | None] = mapped_column(String(128), nullable=True, index=True)
    event_ts: Mapped[str | None] = mapped_column(String(64), nullable=True)
    amount: Mapped[float | None] = mapped_column(Float, nullable=True)
    duration_sec: Mapped[int | None] = mapped_column(Integer, nullable=True)
    parsed_json: Mapped[str] = mapped_column(Text, default="{}")


class InvParseReject(Base):
    __tablename__ = "inv_parse_rejects"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), ForeignKey("inv_cases.id", ondelete="CASCADE"), index=True)
    file_id: Mapped[str] = mapped_column(String(36), ForeignKey("inv_evidence_files.id", ondelete="CASCADE"))
    row_number: Mapped[int] = mapped_column(Integer)
    reason: Mapped[str] = mapped_column(String(255))
    raw_row_json: Mapped[str] = mapped_column(Text, default="{}")


class InvChatMessage(Base):
    __tablename__ = "inv_chat_messages"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), ForeignKey("inv_cases.id", ondelete="CASCADE"), index=True)
    role: Mapped[str] = mapped_column(String(16))  # user | assistant
    language: Mapped[str] = mapped_column(String(8), default="en")
    content: Mapped[str] = mapped_column(Text)
    citations_json: Mapped[str] = mapped_column(Text, default="[]")
    refusal: Mapped[bool] = mapped_column(Boolean, default=False)
    is_legal_advisory: Mapped[bool] = mapped_column(Boolean, default=False)
    used_ocr: Mapped[bool] = mapped_column(Boolean, default=False)
    model_version_tag: Mapped[str] = mapped_column(String(64), default="deterministic-sql/1.0")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class InvGeneratedDoc(Base):
    __tablename__ = "inv_generated_docs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    case_id: Mapped[str] = mapped_column(String(36), ForeignKey("inv_cases.id", ondelete="CASCADE"), index=True)
    doc_type: Mapped[str] = mapped_column(String(24))  # REPORT | LETTER | EMAIL_DRAFT
    title: Mapped[str] = mapped_column(String(255))
    version: Mapped[int] = mapped_column(Integer, default=1)
    file_path: Mapped[str] = mapped_column(Text)
    sha256: Mapped[str] = mapped_column(String(64))
    generated_by: Mapped[str] = mapped_column(String(36))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
