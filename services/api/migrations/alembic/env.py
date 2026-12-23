"""Alembic environment wired to TN-CIIP SQLAlchemy Base.metadata (PG16 canonical + SQLite dev)."""
from __future__ import annotations

from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool

from app.core.config import DATABASE_URL
from app.core.db import Base

# Import all ORM model modules so Base.metadata registers every table
from app.core import models as _core_models  # noqa: F401
from app.core import comms as _core_comms  # noqa: F401
from app.core import flags as _core_flags  # noqa: F401
from app.core import stations as _core_stations  # noqa: F401
from app.core import station_ops as _core_station_ops  # noqa: F401
from app.core import workbench as _core_workbench  # noqa: F401
from app.core import governance as _core_governance  # noqa: F401
from app.core import financial_ops as _core_fin  # noqa: F401
from app.core import custody as _core_custody  # noqa: F401
from app.modules.ref import router as _ref_models  # noqa: F401
from app.modules.patrol import models as _patrol_models  # noqa: F401
from app.modules.investigate import models as _inv_models  # noqa: F401
from app.modules.honeypot import models as _hp_models  # noqa: F401

config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

config.set_main_option("sqlalchemy.url", DATABASE_URL)
target_metadata = Base.metadata


def run_migrations_offline() -> None:
    url = config.get_main_option("sqlalchemy.url")
    context.configure(url=url, target_metadata=target_metadata, literal_binds=True, dialect_opts={"paramstyle": "named"})
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
