"""Baseline full TN-CIIP ORM schema snapshot (§03.2).

Revision ID: 0001_baseline_schema
Revises:
Create Date: 2026-12-24
"""
from __future__ import annotations

from typing import Sequence, Union

from alembic import op

revision: str = "0001_baseline_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    from app.core.db import Base
    bind = op.get_bind()
    Base.metadata.create_all(bind=bind)


def downgrade() -> None:
    from app.core.db import Base
    bind = op.get_bind()
    Base.metadata.drop_all(bind=bind)
