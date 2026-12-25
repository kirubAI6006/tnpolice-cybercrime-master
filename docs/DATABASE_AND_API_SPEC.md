# TN-CIIP — Database Schema & API Specification

**Document ID:** `TN-CIIP-DB-API-001`  
**Version:** 1.0  
**Canonical DB:** PostgreSQL 16 (`pgcrypto`, `pg_trgm`, `vector` / `pgvector`) — source baseline: [001_phase1_core_schema.sql](file:///Users/apple/projects/tnpolice-cybercrime-master/001_phase1_core_schema.sql).

## 1. Schemas & Core Tables

Production deploys separate DBs per trust zone. Schema names mirror the canonical migration:

### `core` (Shared Schema Pattern)
- `core.users` — UUID PK, username, full_name, badge_number, station_name, district, `password_hash` (bcrypt), `role` (`PATROL_ANALYST | INVESTIGATING_OFFICER | SUPERVISOR | LEGAL_CELL | ADMIN`), `preferred_lang` (`en | ta`), lockout counters.
- `core.user_sessions` — JWT `jti`, `client_surface` (`WEB | MOBILE_PWA | DESKTOP_OFFLINE`), `is_screen_locked`, `last_activity_at`, `expires_at`, `revoked_at`.
- `core.ai_model_registry` — model_name, model_version, license_name, `weights_sha256`, supported_langs.
- `core.audit_log` — **APPEND-ONLY** (`BEFORE UPDATE OR DELETE` trigger raises `42501 IMMUTABILITY_VIOLATION`), `prev_hash`, `entry_hash` (`sha256(prev_hash || canonical_json)`), `actor_type`, `user_id`, `module_name`, `action_type`, `case_ref`, `artifact_sha256`, `model_version_tag`, `details` JSONB.
- `core.indicator_index` — Cross-module normalized IOC index (`DOMAIN, URL, PHONE, EMAIL, UPI_ID, BANK_ACCOUNT, CRYPTO_WALLET, IP_ADDRESS, IMEI, SOCIAL_HANDLE, TELEGRAM_ID, WHATSAPP_ID`) with `pg_trgm` GIN index.
- `core.system_settings` — `inactivity_lock_minutes=30`, `ocr_confidence_threshold=0.75`, `offline_strict_mode=true`.

### `patrol` (Module 1 — Zone A)
- `ncrp_imports` (batch ID, filename, raw SHA-256, rows read/accepted/duplicate/rejected, warnings)
- `complaints` (ncrp_ref, crime_category, additional_info, suspect_details, source_row)
- `indicators` & `indicator_occurrences` (raw, normalized, type, span_start/end, extractor, confidence, correlation_status)
- `domains`, `domain_intelligence` (registrar, DNS, NS, MX, IP, ASN, TLS, source, timestamp, status)
- `evidence_captures` (url, final_url, redirect_chain, http_status, title, screenshot_path, screenshot_sha256, text_sha256, failure_code)
- `payment_findings` (mode, gateway, qr_decoded, upi_ids, 16 red flags JSON, payment_risk_pct)
- `risk_assessments` (flags_count, applicable_count, weighted_score, red_flag_pct, risk_level, config_version, breakdown JSON)
- `classifications` (suggested_type, confidence, rationale, `human_status`, reviewer_id, remarks, reviewed_at)
- `notices` (section_79_3_b template, docx_path, pdf_path, sha256, generated_by — FK requires `human_status=CONFIRMED`)
- `monitoring_targets`, `monitoring_alerts`

### `investigate` (Module 2 — Zone B Air-Gapped)
- `cases` (crime_no, incident_date, station, district, description, `folder_path` 1:1 unique, status, owner_id)
- `evidence_files` (rel_path, file_size, sha256_raw, detected_type, record_type_override, status: `READY | NEEDS_OCR | PARSED | UNSUPPORTED | ERROR`)
- `parse_rejects` (case_id, file_id, row_number, reason, raw_row_json)
- `cdr_records`, `ipdr_records`, `caf_records`, `bank_transactions` (every row carries `case_id`, `file_id`, `sheet_name`, `row_or_page_ref`, `raw_json`)
- `ocr_pages` (file_id, page_number, extracted_text, confidence, flagged_low_conf)
- `chat_messages` (strictly keyed by `case_id`, role, lang, content, citations_json, used_ocr, model_version_tag, refusal_flag)
- `cross_case_links` (case_a, case_b, entity_type, normalized_value, ref_a, ref_b)
- `document_templates`, `generated_documents` (versioned int, output_path outside evidence folder, sha256, doc_type `REPORT | LETTER | EMAIL_DRAFT`)

### `honeypot` (Module 3 — Zone C)
- `cases` (complaint_ref, sanction_ref, fraud_category, target_handle/url, objective, scope_json, status)
- `platform_connectors` & `connected_accounts` (platform enum, `integration_status`: `CONNECTED | RESTRICTED | PENDING_APPROVAL | ERROR | NOT_RUN_OFFLINE`, capabilities_json, encrypted `credential_ref`)
- `conversations` (case_id, platform, account_id, counterparty_id, status: `AWAITING_APPROVAL | ACTIVE | PAUSED | TAKEOVER | STOPPED | COMPLETED`, kill_switch_active)
- `raw_messages` — **APPEND-ONLY** (`BEFORE UPDATE OR DELETE` trigger), platform_msg_id, direction, body_text, attachments_json, raw_payload_json, sha256, sent_at
- `ai_annotations` & `extracted_indicators` (separate table from raw messages! `classification`: `OBSERVED | CLAIMED | INFERRED`, source_msg_id, confidence, review_status)
- `correlations` (indicator_a, indicator_b, `match_type`: `EXACT | FUZZY`, score, `human_status`)
- `suspect_profiles`, `profile_contradictions`, `policy_events`, `evidence_exports`

*(Dev preview note: if PostgreSQL 16 service is absent locally and `DEV_SQLITE_TEST_MODE=true` is explicitly approved, SQLAlchemy emulates tables + Python/SQLite `BEFORE UPDATE`/`DELETE` triggers raising `IMMUTABILITY_VIOLATION`. Canonical PG16 SQL + Alembic remains primary.)*

## 2. API Endpoint Inventory

### Shared Core (`/api/core/*`)
- `POST /api/core/auth/login` · `POST /api/core/auth/logout` · `POST /api/core/auth/unlock` · `GET /api/core/auth/me`
- `GET /api/core/health` (returns zone mode, DB dialect, Ollama reachability, connector summary, version)
- `GET /api/core/dashboard/summary` (role-scoped KPIs, alerts, pending approvals)
- `GET /api/core/indicators/search?q=&type=` (cross-module index respecting RBAC)
- `GET /api/core/audit` · `GET /api/core/audit/verify` (hash-chain verification) · `POST /api/core/audit/export` (Admin/Supervisor)
- `GET /api/core/users` · `POST /api/core/users` · `PATCH /api/core/users/{id}` (Admin)
- `GET /api/core/config/rules` · `GET /api/core/models`

### Module 1 — Patrol (`/api/a/*`)
- `POST /api/a/imports` (XLSX/CSV NCRP upload + summary) · `GET /api/a/imports`
- `GET /api/a/complaints` · `GET /api/a/complaints/{id}` · `POST /api/a/complaints/{id}/extract`
- `GET /api/a/indicators` · `GET /api/a/domains` · `GET /api/a/domains/{id}`
- `POST /api/a/domains/{id}/enrich` · `POST /api/a/domains/{id}/capture`
- `POST /api/a/snapshots/{id}/score` · `POST /api/a/snapshots/{id}/classify`
- `POST /api/a/classifications/{id}/verify` (HITL gate; rejects unverified mobile final-lock if policy enabled)
- `POST /api/a/notices/generate` (**HTTP 409 if `human_status != CONFIRMED`**) · `GET /api/a/notices` · `GET /api/a/notices/{id}/download`
- `GET /api/a/monitor/alerts` · `POST /api/a/monitor/run` · `GET /api/a/export?format=csv|xlsx`

### Module 2 — Investigate (`/api/b/*`) — **Loopback Guard + Admin 403**
- `POST /api/b/cases` · `GET /api/b/cases` · `GET /api/b/cases/{id}`
- `POST /api/b/cases/{id}/folder` · `POST /api/b/cases/{id}/scan` · `POST /api/b/cases/{id}/parse`
- `GET /api/b/cases/{id}/files` · `GET /api/b/cases/{id}/rejects` · `GET /api/b/cases/{id}/records?type=`
- `POST /api/b/cases/{id}/ocr`
- `POST /api/b/cases/{id}/chat` · `GET /api/b/cases/{id}/chat/history`
- `GET /api/b/cases/{id}/analysis/{type}` (profile, frequency, correlation, patterns)
- `POST /api/b/cases/{id}/guidance` · `POST /api/b/cases/{id}/legal` (explicit-only advisory gate)
- `POST /api/b/cases/{id}/docgen` · `GET /api/b/cases/{id}/docs` · `GET /api/b/cases/{id}/docs/{doc_id}/download`
- `GET /api/b/common-links`
- `POST /api/b/admin/anonymise` (Admin-only PII export; Admin blocked 403 from all case/chat/parse/ocr/docgen routes)

### Module 3 — Honeypot (`/api/c/*`)
- `POST /api/c/cases` (requires `sanction_ref`) · `GET /api/c/cases`
- `GET /api/c/connectors/status` (honest status matrix) · `POST /api/c/connectors/ecommerce/inspect` (mocksites A & B / authorised URL)
- `POST /api/c/conversations/start` (requires approval) · `GET /api/c/conversations` · `GET /api/c/conversations/{id}`
- `POST /api/c/conversations/{id}/message` (inbound simulation / manual investigator reply — Guard checked)
- `POST /api/c/conversations/{id}/pause` · `POST /api/c/conversations/{id}/resume` · `POST /api/c/conversations/{id}/takeover` · `POST /api/c/conversations/{id}/stop` · `POST /api/c/kill-switch`
- `GET /api/c/indicators` · `POST /api/c/indicators/{id}/review`
- `GET /api/c/correlations` · `POST /api/c/correlations/{id}/review` (`ACCEPT | REJECT`)
- `GET /api/c/profiles` · `GET /api/c/profiles/{handle}`
- `POST /api/c/policy/check` (dry-run Guard endpoint)
- `POST /api/c/cases/{id}/export` (SHA-256 PDF + CSV/XLSX evidence bundle)
- `WS /api/c/ws` (authenticated live conversation/alert/kill-switch broadcast)

---

## 3. Verified Schema & API Addendum (64 ORM Tables · 155 OpenAPI Paths · Alembic `0001_baseline_schema`)

### Additional Core & Financial Tables (Implemented)
- **Stations, Ops & Workbench:** `core_template_versions`, `core_stations`, `core_station_assignments`, `core_common_cases`, `core_case_workflow_events`, `core_cross_station_shares`, `core_station_tasks`, `core_station_notifications`, `core_case_form_instances`, `core_knowledge_refs`, `core_case_claims`, `core_case_missing_info`, `core_case_entities`, `core_case_relationships`, `core_cross_module_refs`, `core_feature_flags`, `core_directory_contacts`, `core_internal_messages`.
- **Governance & Public:** `core_consultations`, `core_report_validations`, `core_citizen_submissions`, `core_public_advisories`, `core_experts`, `ref_reporting_units`, `ref_ncrb_baseline`.
- **Financial Trail, Hold & Recovery:** `fin_transactions`, `fin_account_statuses`, `fin_bank_requests`, `fin_grievances`, `core_legal_hold_templates`, `core_hold_letter_drafts`, `core_victim_updates`, `core_records_requests`, `core_crypto_timeline`.
- **Custody, Legal Hold & Dated Notes:** `core_evidence_devices`, `core_custody_transfers` (**APPEND-ONLY DB trigger**), `core_case_legal_holds`, `core_case_dated_notes` (**APPEND-ONLY DB trigger**).

### Additional Verified REST Routes
- **Trail Layers & CSV Import:** `GET /api/core/common-cases/{id}/trail-layers`, `POST /api/core/common-cases/{id}/financial/transactions/import-csv`
- **Hold, Recovery & Grouping:** `GET /api/core/complaints/grouped`, `GET /api/core/common-cases/{id}/hold-candidates`, `GET /api/core/hold-templates`, `GET/POST /api/core/common-cases/{id}/hold-drafts`, `POST /api/core/hold-drafts/{id}/transition`, `GET /api/core/common-cases/{id}/recovery-ledger`, `GET/POST /api/core/common-cases/{id}/victim-updates`
- **Records, Crypto, Notes & Court Report:** `GET/POST /api/core/common-cases/{id}/records-requests`, `POST /api/core/records-requests/{id}/mark-reply`, `GET /api/core/common-cases/{id}/crypto-timeline`, `POST /api/core/common-cases/{id}/crypto-import`, `POST /api/core/common-cases/{id}/crypto-public-query` (`403` locked), `GET/POST /api/core/common-cases/{id}/dated-notes`, `GET /api/core/common-cases/{id}/court-report`, `GET /api/core/supervisor/overdue-queue`
- **Custody, Signed Packages, Metrics & Legal Hold:** `GET /api/core/common-cases/{id}/custody`, `POST /api/core/common-cases/{id}/custody/devices`, `POST /api/core/common-cases/{id}/custody/devices/{dev}/events`, `GET /api/core/common-cases/{id}/export-package`, `POST /api/core/common-cases/verify-package`, `GET /api/core/governance/retention-summary`, `POST /api/core/common-cases/{id}/legal-hold`, `GET /api/core/metrics` (Prometheus + `?format=json`)
