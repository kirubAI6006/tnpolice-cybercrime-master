"""Versioned YAML rule-pack loader & shared cross-module indicator index helper."""
from __future__ import annotations

from datetime import datetime, timezone
from functools import lru_cache
from typing import Any

import yaml
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import CONFIG_RULES_DIR
from app.core.models import IndicatorIndex


@lru_cache(maxsize=16)
def load_rule_yaml(filename: str) -> dict[str, Any]:
    path = CONFIG_RULES_DIR / filename
    if not path.exists():
        return {}
    return yaml.safe_load(path.read_text(encoding="utf-8")) or {}


def clear_rule_cache() -> None:
    load_rule_yaml.cache_clear()


def index_indicator(
    db: Session,
    *,
    indicator_type: str,
    normalized_value: str,
    source_module: str,
    source_case_ref: str,
    source_record_id: str,
    source_citation: str,
) -> None:
    if not normalized_value:
        return
    val = normalized_value.strip().lower()[:500]
    existing = db.execute(
        select(IndicatorIndex).where(
            IndicatorIndex.indicator_type == indicator_type,
            IndicatorIndex.normalized_value == val,
            IndicatorIndex.source_module == source_module,
            IndicatorIndex.source_record_id == source_record_id,
        )
    ).scalar_one_or_none()
    if existing:
        existing.last_seen_at = datetime.now(timezone.utc)
        existing.source_citation = source_citation
    else:
        db.add(
            IndicatorIndex(
                indicator_type=indicator_type,
                normalized_value=val,
                source_module=source_module,
                source_case_ref=source_case_ref,
                source_record_id=source_record_id,
                source_citation=source_citation,
            )
        )
    db.commit()
