"""Database engine & append-only immutability triggers (PG16 canonical + explicit SQLite dev mode)."""
from __future__ import annotations

from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import DATABASE_URL, DEV_SQLITE_TEST_MODE

is_sqlite = DATABASE_URL.startswith("sqlite")
if is_sqlite and not DEV_SQLITE_TEST_MODE:
    raise RuntimeError(
        "DATABASE_URL points to SQLite while DEV_SQLITE_TEST_MODE=false. "
        "Configure PostgreSQL 16 (see migrations/sql/001_phase1_core_schema.sql) "
        "or explicitly set DEV_SQLITE_TEST_MODE=true for dev/test."
    )

_connect_args = {"check_same_thread": False} if is_sqlite else {}
engine = create_engine(DATABASE_URL, connect_args=_connect_args, future=True)

if is_sqlite:
    @event.listens_for(engine, "connect")
    def _sqlite_pragmas(dbapi_conn, _conn_rec):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON;")
        cur.execute("PRAGMA journal_mode=WAL;")
        cur.close()

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db():
    db: Session = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def install_immutability_triggers() -> None:
    """Install DB-level append-only triggers blocking UPDATE & DELETE on audit & raw_messages."""
    with engine.begin() as conn:
        if is_sqlite:
            for tbl in ("core_audit_log", "honeypot_raw_messages", "core_custody_transfers", "core_case_dated_notes"):
                exists = conn.execute(
                    text("SELECT 1 FROM sqlite_master WHERE type='table' AND name=:t"), {"t": tbl}
                ).scalar()
                if not exists:
                    continue
                for op in ("UPDATE", "DELETE"):
                    conn.execute(
                        text(
                            f"""
                            CREATE TRIGGER IF NOT EXISTS trg_{tbl}_no_{op.lower()}
                            BEFORE {op} ON {tbl}
                            BEGIN
                                SELECT RAISE(ABORT, 'IMMUTABILITY_VIOLATION: {tbl} is append-only; {op} prohibited');
                            END;
                            """
                        )
                    )
        else:
            conn.execute(
                text(
                    """
                    CREATE OR REPLACE FUNCTION enforce_append_only()
                    RETURNS TRIGGER LANGUAGE plpgsql AS $$
                    BEGIN
                        RAISE EXCEPTION 'IMMUTABILITY_VIOLATION: Table % is append-only; % prohibited.',
                            TG_TABLE_NAME, TG_OP USING ERRCODE = '42501';
                    END;
                    $$;
                    """
                )
            )
            for tbl in ("core_audit_log", "honeypot_raw_messages", "core_custody_transfers", "core_case_dated_notes"):
                conn.execute(text(f"DROP TRIGGER IF EXISTS trg_{tbl}_immutable ON {tbl};"))
                conn.execute(
                    text(
                        f"CREATE TRIGGER trg_{tbl}_immutable BEFORE UPDATE OR DELETE ON {tbl} "
                        "FOR EACH ROW EXECUTE FUNCTION enforce_append_only();"
                    )
                )


def init_db() -> None:
    # Ensure all module ORM models are registered before create_all
    from app.core import models as _core_models  # noqa: F401
    from app.core import comms as _core_comms  # noqa: F401
    from app.core import flags as _core_flags  # noqa: F401
    from app.core import stations as _core_stations  # noqa: F401
    from app.core import station_ops as _core_station_ops  # noqa: F401
    from app.core import workbench as _core_workbench  # noqa: F401
    from app.core import governance as _core_governance  # noqa: F401
    from app.core import financial_ops as _core_fin  # noqa: F401
    from app.core import custody as _core_custody  # noqa: F401
    from app.core import hold_recovery as _core_hold_recovery  # noqa: F401
    from app.core import records_crypto_court as _core_rcc  # noqa: F401
    from app.core import financial_intake as _core_fin_intake  # noqa: F401
    from app.core import intel_modules as _core_intel  # noqa: F401
    from app.core import help_centre as _core_help  # noqa: F401
    from app.modules.ref import router as _ref_models  # noqa: F401
    from app.modules.patrol import models as _patrol_models  # noqa: F401
    from app.modules.investigate import models as _inv_models  # noqa: F401
    from app.modules.honeypot import models as _hp_models  # noqa: F401

    Base.metadata.create_all(bind=engine)
    if is_sqlite:
        with engine.begin() as conn:
            cols = {
                row[1]
                for row in conn.execute(text("PRAGMA table_info(patrol_domains)")).fetchall()
            }
            if cols and "proposed_by" not in cols:
                conn.execute(text("ALTER TABLE patrol_domains ADD COLUMN proposed_by VARCHAR(36)"))
            cc_cols = {
                row[1]
                for row in conn.execute(text("PRAGMA table_info(core_common_cases)")).fetchall()
            }
            if cc_cols and "record_type" not in cc_cols:
                conn.execute(text("ALTER TABLE core_common_cases ADD COLUMN record_type VARCHAR(24) DEFAULT 'COMPLAINT'"))
            if cc_cols and "secondary_jurisdictions_json" not in cc_cols:
                conn.execute(text("ALTER TABLE core_common_cases ADD COLUMN secondary_jurisdictions_json TEXT DEFAULT '[]'"))
    install_immutability_triggers()
