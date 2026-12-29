"""Sandboxed site captures and pattern features.

Revision ID: 0002_patrol_site_captures
Revises: 0001_baseline_schema
"""
from __future__ import annotations

from typing import Sequence, Union

from alembic import op

revision: str = "0002_patrol_site_captures"
down_revision: Union[str, None] = "0001_baseline_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _tables():
    from app.modules.patrol.models import PatrolCapture, PatrolSiteFeature
    return [PatrolCapture.__table__, PatrolSiteFeature.__table__]


def upgrade() -> None:
    # 0001 creates whatever the ORM defines today, so a fresh database already has these.
    for t in _tables():
        t.create(bind=op.get_bind(), checkfirst=True)


def downgrade() -> None:
    for t in reversed(_tables()):
        t.drop(bind=op.get_bind(), checkfirst=True)
