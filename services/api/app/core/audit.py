"""Append-only SHA-256 hash-chained audit service."""
from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.models import AuditLog

GENESIS_HASH = "0" * 64


def _canonical(payload: dict[str, Any]) -> str:
    return json.dumps(payload, sort_keys=True, separators=(",", ":"), default=str)


def _compute_hash(prev_hash: str, row_payload: dict[str, Any]) -> str:
    return hashlib.sha256((prev_hash + _canonical(row_payload)).encode("utf-8")).hexdigest()


def record_audit(
    db: Session,
    *,
    module_name: str,
    action_type: str,
    user_id: str | None = None,
    actor_type: str = "HUMAN",
    actor_role: str | None = None,
    workstation_name: str = "local",
    client_surface: str = "WEB",
    case_ref: str | None = None,
    source_file_ref: str | None = None,
    artifact_sha256: str | None = None,
    model_version_tag: str | None = None,
    details: dict[str, Any] | None = None,
) -> AuditLog:
    last = db.execute(select(AuditLog).order_by(AuditLog.log_id.desc()).limit(1)).scalar_one_or_none()
    prev_hash = last.entry_hash if last else GENESIS_HASH
    ts = datetime.now(timezone.utc).isoformat()
    det = details or {}
    payload = {
        "event_timestamp": ts,
        "user_id": user_id,
        "actor_type": actor_type,
        "actor_role": actor_role,
        "module_name": module_name,
        "action_type": action_type,
        "case_ref": case_ref,
        "artifact_sha256": artifact_sha256,
        "model_version_tag": model_version_tag,
        "details": det,
    }
    entry_hash = _compute_hash(prev_hash, payload)
    row = AuditLog(
        event_timestamp=ts,
        user_id=user_id,
        actor_type=actor_type,
        actor_role=actor_role,
        workstation_name=workstation_name,
        client_surface=client_surface,
        module_name=module_name,
        action_type=action_type,
        case_ref=case_ref,
        source_file_ref=source_file_ref,
        artifact_sha256=artifact_sha256,
        model_version_tag=model_version_tag,
        details_json=_canonical(det),
        prev_hash=prev_hash,
        entry_hash=entry_hash,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def verify_audit_chain(db: Session) -> dict[str, Any]:
    rows = db.execute(select(AuditLog).order_by(AuditLog.log_id.asc())).scalars().all()
    prev = GENESIS_HASH
    for r in rows:
        if r.prev_hash != prev:
            return {"valid": False, "checked": len(rows), "broken_log_id": r.log_id, "reason": "PREV_HASH_MISMATCH"}
        payload = {
            "event_timestamp": r.event_timestamp,
            "user_id": r.user_id,
            "actor_type": r.actor_type,
            "actor_role": r.actor_role,
            "module_name": r.module_name,
            "action_type": r.action_type,
            "case_ref": r.case_ref,
            "artifact_sha256": r.artifact_sha256,
            "model_version_tag": r.model_version_tag,
            "details": json.loads(r.details_json or "{}"),
        }
        expected = _compute_hash(prev, payload)
        if expected != r.entry_hash:
            return {"valid": False, "checked": len(rows), "broken_log_id": r.log_id, "reason": "ENTRY_HASH_MISMATCH"}
        prev = r.entry_hash
    return {"valid": True, "checked": len(rows), "head_hash": prev}
