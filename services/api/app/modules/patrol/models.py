"""P1 Patrol ORM models — NCRP imports, complaints, indicators, domains, captures, risk, notices, alerts."""
from __future__ import annotations

from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _uid() -> str:
    return str(uuid4())


class PatrolImportBatch(Base):
    __tablename__ = "patrol_ncrp_imports"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    filename: Mapped[str] = mapped_column(String(255))
    raw_sha256: Mapped[str] = mapped_column(String(64))
    rows_read: Mapped[int] = mapped_column(Integer, default=0)
    rows_accepted: Mapped[int] = mapped_column(Integer, default=0)
    rows_duplicate: Mapped[int] = mapped_column(Integer, default=0)
    rows_rejected: Mapped[int] = mapped_column(Integer, default=0)
    warnings_json: Mapped[str] = mapped_column(Text, default="[]")
    uploaded_by: Mapped[str | None] = mapped_column(String(36), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class PatrolComplaint(Base):
    __tablename__ = "patrol_complaints"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    import_batch_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("patrol_ncrp_imports.id"), nullable=True)
    ncrp_ref: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    received_at: Mapped[str] = mapped_column(String(40))
    district: Mapped[str] = mapped_column(String(100), default="Chennai")
    reported_category: Mapped[str] = mapped_column(String(120), default="Online Financial Fraud")
    narrative: Mapped[str] = mapped_column(Text)
    suspect_details: Mapped[str] = mapped_column(Text, default="")
    source_row: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class PatrolIndicator(Base):
    __tablename__ = "patrol_indicators"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    complaint_id: Mapped[str] = mapped_column(String(36), ForeignKey("patrol_complaints.id", ondelete="CASCADE"), index=True)
    indicator_type: Mapped[str] = mapped_column(String(32), index=True)
    raw_value: Mapped[str] = mapped_column(Text)
    normalized_value: Mapped[str] = mapped_column(Text, index=True)
    span_start: Mapped[int] = mapped_column(Integer, default=0)
    span_end: Mapped[int] = mapped_column(Integer, default=0)
    extractor: Mapped[str] = mapped_column(String(64), default="rules-extractor/1.0")
    confidence: Mapped[float] = mapped_column(Float, default=0.9)
    correlation_status: Mapped[str] = mapped_column(String(40), default="NEW")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class PatrolDomain(Base):
    __tablename__ = "patrol_domains"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    fqdn: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    correlation_status: Mapped[str] = mapped_column(String(40), default="NEW")
    lookalike_of: Mapped[str | None] = mapped_column(String(255), nullable=True)
    registrar: Mapped[str] = mapped_column(String(128), default="UNKNOWN")
    domain_age_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    dns_ip: Mapped[str] = mapped_column(String(64), default="NOT_RUN_OFFLINE")
    asn_hosting: Mapped[str] = mapped_column(String(128), default="NOT_RUN_OFFLINE")
    ssl_status: Mapped[str] = mapped_column(String(128), default="NOT_RUN_OFFLINE")
    capture_status: Mapped[str] = mapped_column(String(64), default="NOT_RUN_OFFLINE")
    capture_final_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    capture_sha256: Mapped[str | None] = mapped_column(String(64), nullable=True)
    capture_http_status: Mapped[int | None] = mapped_column(Integer, nullable=True)
    payment_modes_json: Mapped[str] = mapped_column(Text, default="[]")
    payment_flags_json: Mapped[str] = mapped_column(Text, default="[]")
    payment_risk_pct: Mapped[float] = mapped_column(Float, default=0.0)
    website_flags_json: Mapped[str] = mapped_column(Text, default="[]")
    risk_pct: Mapped[float] = mapped_column(Float, default=0.0)
    risk_level: Mapped[str] = mapped_column(String(24), default="NOT_ASSESSED")
    scoring_version: Mapped[str] = mapped_column(String(64), default="website-1.0.0")
    ai_category: Mapped[str] = mapped_column(String(64), default="OTHER")
    ai_confidence: Mapped[float] = mapped_column(Float, default=0.0)
    ai_rationale: Mapped[str] = mapped_column(Text, default="")
    human_status: Mapped[str] = mapped_column(String(40), default="PENDING_VERIFICATION", index=True)
    human_category: Mapped[str | None] = mapped_column(String(64), nullable=True)
    flagged_for_web: Mapped[bool] = mapped_column(Integer, default=0)
    proposed_by: Mapped[str | None] = mapped_column(String(36), nullable=True)
    reviewer_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    reviewer_remarks: Mapped[str | None] = mapped_column(Text, nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    complaint_count: Mapped[int] = mapped_column(Integer, default=1)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)


class PatrolBlacklist(Base):
    __tablename__ = "patrol_blacklist"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    indicator_value: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    list_type: Mapped[str] = mapped_column(String(32), default="BLACKLISTED_CONFIRMED")
    source_name: Mapped[str] = mapped_column(String(120), default="TN-S4C Internal Feed")
    category: Mapped[str] = mapped_column(String(64), default="PHISHING")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class PatrolNotice(Base):
    __tablename__ = "patrol_notices"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    domain_id: Mapped[str] = mapped_column(String(36), ForeignKey("patrol_domains.id"))
    domain_fqdn: Mapped[str] = mapped_column(String(255))
    category: Mapped[str] = mapped_column(String(64))
    section_ref: Mapped[str] = mapped_column(String(64), default="Section 79(3)(b) IT Act, 2000")
    recipient: Mapped[str] = mapped_column(String(255), default="Intermediary / Registrar Abuse Desk")
    docx_path: Mapped[str] = mapped_column(Text)
    pdf_path: Mapped[str] = mapped_column(Text)
    sha256: Mapped[str] = mapped_column(String(64))
    generated_by: Mapped[str] = mapped_column(String(36))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class PatrolMonitorAlert(Base):
    __tablename__ = "patrol_monitor_alerts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    domain_id: Mapped[str] = mapped_column(String(36), ForeignKey("patrol_domains.id"))
    domain_fqdn: Mapped[str] = mapped_column(String(255))
    change_type: Mapped[str] = mapped_column(String(64))
    severity: Mapped[str] = mapped_column(String(24), default="HIGH")
    summary: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
