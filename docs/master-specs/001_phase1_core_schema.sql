-- =============================================================================
-- TN-S4C CyberShield AI — Phase 1 Core PostgreSQL 16 Migration
-- File: 001_phase1_core_schema.sql
-- Compliance:
--   * Section 63 Bharatiya Sakshya Adhiniyam (BSA), 2023 (SHA-256 provenance)
--   * Append-only immutability on core.audit_log (blocks UPDATE & DELETE even by ADMIN)
--   * Strict backend RBAC roles separating IO & ADMIN
-- =============================================================================

BEGIN;

-- 1. Required Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- UUID generation & cryptographic helpers
CREATE EXTENSION IF NOT EXISTS pg_trgm;    -- Fuzzy look-alike / typosquatting domain matching
CREATE EXTENSION IF NOT EXISTS vector;     -- pgvector for fraud narrative & MO similarity

-- 2. Modular Schemas (Clean separation for all 3 modules + shared core)
CREATE SCHEMA IF NOT EXISTS core;
CREATE SCHEMA IF NOT EXISTS patrol;
CREATE SCHEMA IF NOT EXISTS investigate;
CREATE SCHEMA IF NOT EXISTS honeypot;

-- 3. Reusable Append-Only Immutability Trigger Function
--    Used by core.audit_log (Phase 1) and honeypot.raw_messages (Phase 4)
CREATE OR REPLACE FUNCTION core.enforce_append_only()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'IMMUTABILITY_VIOLATION: Table %.% is append-only; % operations are prohibited.',
        TG_TABLE_SCHEMA, TG_TABLE_NAME, TG_OP
        USING ERRCODE = '42501';
END;
$$;

-- 4. Users & Backend-Enforced RBAC
CREATE TABLE IF NOT EXISTS core.users (
    user_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username           VARCHAR(64) NOT NULL UNIQUE,
    full_name          VARCHAR(150) NOT NULL,
    badge_number       VARCHAR(64),
    station_name       VARCHAR(150),
    district           VARCHAR(100),
    password_hash      TEXT NOT NULL, -- bcrypt hash only
    role               VARCHAR(32) NOT NULL CHECK (
                           role IN (
                               'PATROL_ANALYST',
                               'INVESTIGATING_OFFICER',
                               'SUPERVISOR',
                               'LEGAL_CELL',
                               'ADMIN'
                           )
                       ),
    preferred_lang     VARCHAR(8) NOT NULL DEFAULT 'en' CHECK (preferred_lang IN ('en', 'ta')),
    is_active          BOOLEAN NOT NULL DEFAULT TRUE,
    failed_attempts    INTEGER NOT NULL DEFAULT 0,
    locked_until       TIMESTAMPTZ,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_core_users_role ON core.users (role);

-- 5. Active Sessions & 30-Minute Inactivity Lock Tracking
CREATE TABLE IF NOT EXISTS core.user_sessions (
    session_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id            UUID NOT NULL REFERENCES core.users(user_id) ON DELETE CASCADE,
    token_jti          VARCHAR(128) NOT NULL UNIQUE,
    client_surface     VARCHAR(24) NOT NULL CHECK (client_surface IN ('WEB', 'MOBILE_ANDROID', 'MOBILE_IOS', 'DESKTOP_OFFLINE')),
    workstation_name   VARCHAR(128),
    is_screen_locked   BOOLEAN NOT NULL DEFAULT FALSE,
    last_activity_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at         TIMESTAMPTZ NOT NULL,
    revoked_at         TIMESTAMPTZ,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_core_sessions_user ON core.user_sessions (user_id, last_activity_at DESC);

-- 6. Registered Local AI Models (FR-15.9: Name, Version & SHA-256 Weight Hash)
CREATE TABLE IF NOT EXISTS core.ai_model_registry (
    model_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    model_name         VARCHAR(128) NOT NULL,
    model_version      VARCHAR(64) NOT NULL,
    license_name       VARCHAR(100) NOT NULL,
    weights_sha256     CHAR(64) NOT NULL,
    supported_langs    TEXT[] NOT NULL DEFAULT ARRAY['en', 'ta'],
    is_active          BOOLEAN NOT NULL DEFAULT TRUE,
    installed_by       UUID REFERENCES core.users(user_id),
    installed_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (model_name, model_version)
);

-- 7. Tamper-Proof Append-Only Audit Log (FR-13.1 to FR-13.3)
CREATE TABLE IF NOT EXISTS core.audit_log (
    log_id             BIGSERIAL PRIMARY KEY,
    event_timestamp    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    user_id            UUID REFERENCES core.users(user_id),
    actor_type         VARCHAR(16) NOT NULL DEFAULT 'HUMAN' CHECK (actor_type IN ('HUMAN', 'AI_AGENT', 'SYSTEM')),
    actor_role         VARCHAR(32),
    workstation_name   VARCHAR(128) NOT NULL,
    module_name        VARCHAR(24) NOT NULL CHECK (module_name IN ('CORE', 'PATROL', 'INVESTIGATE', 'HONEYPOT')),
    action_type        VARCHAR(64) NOT NULL,
    case_ref           VARCHAR(128),
    source_file_ref    TEXT,
    artifact_sha256    CHAR(64),
    model_id           UUID REFERENCES core.ai_model_registry(model_id),
    model_version_tag  VARCHAR(128),
    details            JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_audit_log_time ON core.audit_log (event_timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_module_case ON core.audit_log (module_name, case_ref);
CREATE INDEX IF NOT EXISTS idx_audit_log_user ON core.audit_log (user_id);

DROP TRIGGER IF EXISTS trg_audit_log_immutable ON core.audit_log;
CREATE TRIGGER trg_audit_log_immutable
    BEFORE UPDATE OR DELETE ON core.audit_log
    FOR EACH ROW
    EXECUTE FUNCTION core.enforce_append_only();

-- 8. Cross-Module Indicator Index (Links Phone, UPI, Domain, Bank A/C, IP across permitted modules)
CREATE TABLE IF NOT EXISTS core.indicator_index (
    index_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    indicator_type     VARCHAR(32) NOT NULL CHECK (
                           indicator_type IN (
                               'DOMAIN', 'URL', 'PHONE', 'EMAIL', 'UPI_ID',
                               'BANK_ACCOUNT', 'CRYPTO_WALLET', 'IP_ADDRESS',
                               'IMEI', 'SOCIAL_HANDLE', 'TELEGRAM_ID', 'WHATSAPP_ID'
                           )
                       ),
    normalized_value   TEXT NOT NULL,
    source_module      VARCHAR(24) NOT NULL CHECK (source_module IN ('PATROL', 'INVESTIGATE', 'HONEYPOT')),
    source_case_ref    VARCHAR(128) NOT NULL,
    source_record_id   UUID NOT NULL,
    source_citation    TEXT NOT NULL,
    first_seen_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (indicator_type, normalized_value, source_module, source_record_id)
);

CREATE INDEX IF NOT EXISTS idx_indicator_exact ON core.indicator_index (indicator_type, normalized_value);
CREATE INDEX IF NOT EXISTS idx_indicator_trgm ON core.indicator_index USING GIN (normalized_value gin_trgm_ops);

-- 9. System Configuration (Inactivity lock timeout, offline mode, configurable thresholds)
CREATE TABLE IF NOT EXISTS core.system_settings (
    setting_key        VARCHAR(64) PRIMARY KEY,
    setting_value      JSONB NOT NULL,
    updated_by         UUID REFERENCES core.users(user_id),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO core.system_settings (setting_key, setting_value)
VALUES
    ('inactivity_lock_minutes', '30'::jsonb),
    ('ocr_confidence_threshold', '0.75'::jsonb),
    ('offline_strict_mode', 'true'::jsonb)
ON CONFLICT (setting_key) DO NOTHING;

COMMIT;
