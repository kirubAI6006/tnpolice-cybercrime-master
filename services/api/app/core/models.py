"""Shared Core ORM tables (PostgreSQL 16 canonical mirror)."""
from __future__ import annotations

from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def new_uuid() -> str:
    return str(uuid4())


class User(Base):
    __tablename__ = "core_users"

    user_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    username: Mapped[str] = mapped_column(String(128), unique=True, index=True)
    full_name: Mapped[str] = mapped_column(String(150))
    badge_number: Mapped[str | None] = mapped_column(String(64), nullable=True)
    station_name: Mapped[str | None] = mapped_column(String(150), nullable=True)
    district: Mapped[str | None] = mapped_column(String(100), nullable=True)
    password_hash: Mapped[str] = mapped_column(Text)
    role: Mapped[str] = mapped_column(String(32), index=True)
    preferred_lang: Mapped[str] = mapped_column(String(8), default="en")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    failed_attempts: Mapped[int] = mapped_column(Integer, default=0)
    locked_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class UserSession(Base):
    __tablename__ = "core_user_sessions"

    session_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("core_users.user_id", ondelete="CASCADE"), index=True)
    token_jti: Mapped[str] = mapped_column(String(128), unique=True, index=True)
    client_surface: Mapped[str] = mapped_column(String(24), default="WEB")
    workstation_name: Mapped[str] = mapped_column(String(128), default="local-workstation")
    is_screen_locked: Mapped[bool] = mapped_column(Boolean, default=False)
    last_activity_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class AIModelRegistry(Base):
    __tablename__ = "core_ai_model_registry"
    __table_args__ = (UniqueConstraint("model_name", "model_version", name="uq_model_name_ver"),)

    model_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    model_name: Mapped[str] = mapped_column(String(128))
    model_version: Mapped[str] = mapped_column(String(64))
    license_name: Mapped[str] = mapped_column(String(100))
    weights_sha256: Mapped[str] = mapped_column(String(64))
    supported_langs: Mapped[str] = mapped_column(String(64), default="en,ta")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    installed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class AuditLog(Base):
    """Append-only, SHA-256 hash-chained audit table. Protected by DB trigger."""
    __tablename__ = "core_audit_log"

    log_id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    event_timestamp: Mapped[str] = mapped_column(String(64), index=True)
    user_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("core_users.user_id"), nullable=True, index=True)
    actor_type: Mapped[str] = mapped_column(String(16), default="HUMAN")
    actor_role: Mapped[str | None] = mapped_column(String(32), nullable=True)
    workstation_name: Mapped[str] = mapped_column(String(128), default="local")
    client_surface: Mapped[str] = mapped_column(String(24), default="WEB")
    module_name: Mapped[str] = mapped_column(String(24), index=True)
    action_type: Mapped[str] = mapped_column(String(64), index=True)
    case_ref: Mapped[str | None] = mapped_column(String(128), nullable=True, index=True)
    source_file_ref: Mapped[str | None] = mapped_column(Text, nullable=True)
    artifact_sha256: Mapped[str | None] = mapped_column(String(64), nullable=True)
    model_version_tag: Mapped[str | None] = mapped_column(String(128), nullable=True)
    details_json: Mapped[str] = mapped_column(Text, default="{}")
    prev_hash: Mapped[str] = mapped_column(String(64))
    entry_hash: Mapped[str] = mapped_column(String(64), unique=True)


class IndicatorIndex(Base):
    __tablename__ = "core_indicator_index"
    __table_args__ = (
        UniqueConstraint("indicator_type", "normalized_value", "source_module", "source_record_id", name="uq_ioc_src"),
    )

    index_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    indicator_type: Mapped[str] = mapped_column(String(32), index=True)
    normalized_value: Mapped[str] = mapped_column(Text, index=True)
    source_module: Mapped[str] = mapped_column(String(24), index=True)
    source_case_ref: Mapped[str] = mapped_column(String(128))
    source_record_id: Mapped[str] = mapped_column(String(64))
    source_citation: Mapped[str] = mapped_column(Text)
    first_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class SystemSetting(Base):
    __tablename__ = "core_system_settings"

    setting_key: Mapped[str] = mapped_column(String(64), primary_key=True)
    setting_value_json: Mapped[str] = mapped_column(Text)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
