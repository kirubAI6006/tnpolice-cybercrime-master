# TN-CIIP — Requirements Traceability Matrix

**Document ID:** `TN-CIIP-RTM-001`  
**Version:** 1.0  
**Status Legend:** `PLANNED` | `REUSED_READY` (working logic exists in sibling P1/P2/P3 repo) | `IN_PROGRESS` | `TESTED` | `ACCEPTED` | `BLOCKED`

## 1. Cross-Cutting Non-Negotiable Constraints (`NC-1` – `NC-18`)

| ID | Constraint | Enforcement Layer | Target Test ID | Status |
|---|---|---|---|---|
| NC-1 | Zero external cloud AI/LLM APIs | `llm_gateway.py` + static import test | `T-SEC-01` | PLANNED |
| NC-2 | Zero SaaS deps / telemetry / CDN fonts | `package.json` audit + local `Noto Sans Tamil` | `T-SEC-02` | PLANNED |
| NC-3 | Data residency & P2 air-gap | Loopback middleware + Zone separation | `T-P2-AIRGAP` | PLANNED |
| NC-4 | Passive analysis only in P1 | SSRF guard + sandboxed capture flags | `T-P1-SSRF` | REUSED_READY |
| NC-5 | Human-in-the-loop hard gates | Backend HTTP 409 / state machine | `T-P1-HITL`, `T-P3-APPROVAL` | REUSED_READY |
| NC-6 | Evidence integrity (SHA-256 + append-only) | DB triggers + hash-chain verify | `T-CORE-AUDIT` | REUSED_READY |
| NC-7 | Explainability & citations | Score breakdown + P2 CitationChip | `T-P1-SCORE`, `T-P2-CITE` | REUSED_READY |
| NC-8 | Zero fabrication / refusal | Numeric/citation validators + refusal test | `T-P2-REFUSAL` | REUSED_READY |
| NC-9 | Config-driven YAML rules | `config/rules/*.yaml` loader + versioning | `T-CORE-RULES` | REUSED_READY |
| NC-10 | P3 25 forbidden acts blocked | `governance/guard.py` pre-dispatch | `T-P3-GUARD-25` | REUSED_READY |
| NC-11 | Authorised connectors only | `BasePlatformConnector` protocol | `T-P3-CONN` | REUSED_READY |
| NC-12 | Truthful integration status | `IntegrationStatus` enum | `T-P3-STATUS` | REUSED_READY |
| NC-13 | Backend RBAC separation | Middleware + Admin 403 on P2 ops | `T-CORE-RBAC` | REUSED_READY |
| NC-14 | Raw messages immutable & separate | `honeypot.raw_messages` trigger | `T-P3-RAW` | REUSED_READY |
| NC-15 | AI decision-support disclaimers | Shared `disclaimers.json` UI + exports | `T-UI-DISC` | PLANNED |
| NC-16 | No auto-training on case data | Admin anonymiser export only | `T-P2-ANON` | REUSED_READY |
| NC-17 | Thin mobile client, no direct LLM | Mobile PWA calls `/api/*` only | `T-MOB-THIN` | PLANNED |
| NC-18 | Encryption, bcrypt, secret hygiene | Auth deps + vault ref + `.env.example` | `T-SEC-03` | PLANNED |

## 2. Module 1 — Cyber Patrolling (`FR-A-1` – `FR-A-16`)

| ID | Requirement | Sibling Source (`tnpolice-01`) | TN-CIIP Module | Test ID | Status |
|---|---|---|---|---|---|
| FR-A-1 | NCRP XLSX/CSV ingest + import summary | `ingestion/importer.py` | `modules/patrol/importer.py` | `T-P1-01` | REUSED_READY |
| FR-A-2 | 3-layer IOC extraction + source spans | `extraction/{rules,context,llm,pipeline}.py` | `modules/patrol/extraction.py` | `T-P1-02` | REUSED_READY |
| FR-A-3 | Local correlation + status labels | `correlation/matcher.py` | `modules/patrol/correlation.py` | `T-P1-03` | REUSED_READY |
| FR-A-4 | Passive website capture + SHA-256 + failure codes | `capture/ssrf.py`, `workers/capture_worker.py` | `modules/patrol/capture.py` | `T-P1-04` | REUSED_READY |
| FR-A-5 | Domain intelligence (WHOIS/DNS/SSL/ASN) | `enrichment/adapter.py` | `modules/patrol/enrichment.py` | `T-P1-05` | REUSED_READY |
| FR-A-6 | Blacklist / threat feed check | `correlation/matcher.py` | `modules/patrol/correlation.py` | `T-P1-06` | REUSED_READY |
| FR-A-7 | Payment mode extraction + 16 red flags | `payment/extractor.py`, `payment_v1.yaml` | `modules/patrol/payment.py` | `T-P1-07` | REUSED_READY |
| FR-A-8 | Payment Risk Score (0–100%) | `scoring/engine.py` | `modules/patrol/scoring.py` | `T-P1-08` | REUSED_READY |
| FR-A-9 | Website Risk Profile (4 categories) | `scoring/evaluator.py`, `website_v1.yaml` | `modules/patrol/scoring.py` | `T-P1-09` | REUSED_READY |
| FR-A-10 | 21-category hybrid classification | `classification/rules.py` | `modules/patrol/classification.py` | `T-P1-10` | REUSED_READY |
| FR-A-11 | Mandatory HITL verification UI | `pages/Verification.tsx` | `apps/web/src/modules/patrol` | `T-P1-11` | PLANNED |
| FR-A-12 | Infrastructure correlation view | `OpsScreens.tsx` | `apps/web/src/modules/patrol` | `T-P1-12` | PLANNED |
| FR-A-13 | Evidence capture manifest + hashes | `services/audit.py` | `core/evidence.py` | `T-P1-13` | PLANNED |
| FR-A-14 | Sec 79(3)(b) DOCX/PDF (verified-only gate) | `notices/docx_builder.py`, `generator.py` | `modules/patrol/notices.py` | `T-P1-14` | REUSED_READY |
| FR-A-15 | Periodic monitoring + change alerts + export | `monitoring/*`, `reporting/export.py` | `modules/patrol/monitoring.py` | `T-P1-15` | REUSED_READY |
| FR-A-16 | Consolidated record export (CSV/XLSX) | `reporting/export.py` | `modules/patrol/export.py` | `T-P1-16` | REUSED_READY |

## 3. Module 2 — Investigation CoWork (`FR-B-1` – `FR-B-16`)

| ID | Requirement | Sibling Source (`tnpolice-02`) | TN-CIIP Module | Test ID | Status |
|---|---|---|---|---|---|
| FR-B-1 | Auth + 30m lock + strict Admin 403 | `auth/security.py` | `core/auth.py` + `investigate` guard | `T-P2-01` | REUSED_READY |
| FR-B-2 | Case CRUD + 1:1 folder bind + cross-case links | `services/crosscase.py` | `modules/investigate/cases.py` | `T-P2-02` | REUSED_READY |
| FR-B-3 | Folder scan + inventory + IO confirm | `services/intake.py` | `modules/investigate/intake.py` | `T-P2-03` | REUSED_READY |
| FR-B-4 | Read-only SHA-256 + versioned output | `services/intake.py`, `docgen.py` | `modules/investigate/evidence.py` | `T-P2-04` | REUSED_READY |
| FR-B-5 | CDR/IPDR/CAF/Bank parsers + reject table | `services/parsers.py` | `modules/investigate/parsers.py` | `T-P2-05` | REUSED_READY |
| FR-B-6 | Optional IO-initiated local OCR + conf | `services/ocr_service.py` | `modules/investigate/ocr.py` | `T-P2-06` | REUSED_READY |
| FR-B-7 | Tamil/English/mixed grounded chat + citations | `services/chat_engine.py`, `validator.py` | `modules/investigate/chat.py` | `T-P2-07` | REUSED_READY |
| FR-B-8 | Deterministic SQL analytics + correlations | `services/query_library.py` | `modules/investigate/analytics.py` | `T-P2-08` | REUSED_READY |
| FR-B-9 | "What next?" cited guidance + summary | `services/chat_engine.py` | `modules/investigate/chat.py` | `T-P2-09` | REUSED_READY |
| FR-B-10 | Explicit-only advisory legal guidance | `services/chat_engine.py` | `modules/investigate/chat.py` | `T-P2-10` | REUSED_READY |
| FR-B-11 | Case-isolated chat memory | `models/tables.py` | `modules/investigate/models.py` | `T-P2-11` | REUSED_READY |
| FR-B-12 | Template DOCX/PDF/TXT docgen (no placeholders) | `services/docgen.py` | `modules/investigate/docgen.py` | `T-P2-12` | REUSED_READY |
| FR-B-13 | Append-only audit log + admin export | `services/audit.py` | `core/audit.py` | `T-P2-13` | REUSED_READY |
| FR-B-14 | Local AI model card, hash, refusal eval | `tools/*` | `core/llm_gateway.py` | `T-P2-14` | REUSED_READY |
| FR-B-15 | Offline / loopback air-gap verification | `desktop/*` | `apps/p2-desktop`, loopback guard | `T-P2-15` | PLANNED |
| FR-B-16 | Approved cross-module IOC link | — | `core/indicator_index.py` | `T-P2-16` | PLANNED |

## 4. Module 3 — Interactive Honeypots (`FR-C-1` – `FR-C-17`)

| ID | Requirement | Sibling Source (`tnpolice-03`) | TN-CIIP Module | Test ID | Status |
|---|---|---|---|---|---|
| FR-C-1..2 | Pluggable connector protocol + honest status | `connectors/{base,platforms,registry}.py` | `modules/honeypot/connectors.py` | `T-P3-01` | REUSED_READY |
| FR-C-3 | Adaptive e-commerce DOM agent (sites A & B) | `ecommerce/agent.py`, `mocksites/` | `modules/honeypot/ecommerce.py` | `T-P3-02` | REUSED_READY |
| FR-C-4 | Case + sanction_ref + pre-start approval | `app/main.py` | `modules/honeypot/router.py` | `T-P3-03` | REUSED_READY |
| FR-C-5..6 | 4-agent adaptive workflow | `agents/workflow.py` | `modules/honeypot/agents.py` | `T-P3-04` | REUSED_READY |
| FR-C-7 | Extraction (`OBSERVED`/`CLAIMED`/`INFERRED`) | `intelligence/extraction.py` | `modules/honeypot/extraction.py` | `T-P3-05` | REUSED_READY |
| FR-C-8 | Cross-platform correlation (exact vs fuzzy) | `intelligence/correlation.py` | `modules/honeypot/correlation.py` | `T-P3-06` | REUSED_READY |
| FR-C-9 | MO / behaviour analysis w/ evidence | `intelligence/profiling.py` | `modules/honeypot/profiling.py` | `T-P3-07` | REUSED_READY |
| FR-C-10..11 | Command inbox + pause/takeover/stop/kill-switch | `frontend/src/App.tsx`, `dispatch.py` | `apps/web/src/modules/honeypot` | `T-P3-08` | PLANNED |
| FR-C-12 | Evidence-linked suspect profiles | `intelligence/profiling.py` | `modules/honeypot/profiling.py` | `T-P3-09` | REUSED_READY |
| FR-C-13..14 | Immutable evidence + PDF/CSV/XLSX export | `services/evidence.py` | `modules/honeypot/evidence.py` | `T-P3-10` | REUSED_READY |
| FR-C-15 | 25-rule deterministic Policy Guard | `governance/guard.py` | `modules/honeypot/guard.py` | `T-P3-11` | REUSED_READY |
| FR-C-16..17 | Truthful connector matrix + cred vault ref | `connectors/registry.py`, `governance/` | `modules/honeypot/connectors.py` | `T-P3-12` | REUSED_READY |

## 5. Web & Mobile PWA Requirements (§21)

| ID | Requirement | Target | Test ID | Status |
|---|---|---|---|---|
| WM-01 | Responsive Web (`1440`, `1024`, `768`, `390`, `320`) | `apps/web` | `T-UI-RESP` | TESTED_CODE *(browser screenshot QA pending Chrome remote debugging)* |
| WM-02 | Installable Mobile PWA (`manifest.webmanifest`, safe `sw.js`) | `apps/web/public` | `T-UI-PWA` | TESTED_CODE |
| WM-03 | Zero sensitive API caching in SW / `localStorage` | `sw.js` + code review | `T-SEC-SW` | TESTED_CODE |
| WM-04 | Remote/Mobile blocked from P2 raw evidence & chat | API + UI route guard | `T-P2-REMOTE-BLK` | TESTED |
| WM-05 | Mobile P3 instant pause/kill-switch/takeover w/ server Guard | `modules/honeypot` mobile UI | `T-MOB-KILL` | TESTED |
| WM-06 | TN Police official palette + WCAG AA/AAA + `en`/`ta` i18n | `index.css`, `i18n/` | `T-UI-A11Y` | TESTED_CODE |

## 6. Master App Enterprise Architecture (`SH`, `REF`, `M1`–`M4`, `MB`, `ADR-001..006`)

| ID | Requirement | Implementation | Test ID | Status |
|---|---|---|---|---|
| S0 / ADR-001 | Fail-closed deployment profiles (`CENTRAL`, `STATION_OFFLINE`, `MOBILE`, `UNIFIED_LOCAL`) | `services/api/app/core/profiles.py`, `main.py` (`build_app`) | `T0-1`, `T0-2`, `T0-3`, `T0-5` | TESTED |
| S0 / ADR-002 | 14 approval-gated feature flags (default OFF, `EXTERNAL_CLOUD_LLM` locked 403) | `services/api/app/core/flags.py`, `AdminAuditPage.tsx` Flags tab | `T0-4` | TESTED |
| S1 | Contact Directory, Officer Roster, Internal Messaging & WS | `services/api/app/core/comms.py` | `test_directory_and_internal_messaging` | TESTED |
| S2 / ADR-005 | TN-only scope (`state_code="TN"`, 50 `UNVERIFIED` units) & isolated NCRB 2024 baseline (`5793 = 2417 + 3340 + 36`) | `services/api/app/modules/ref/router.py` | `T0-6` | TESTED |
| S8 / ADR-006 | M1 two-person verification (`403 SELF_VERIFICATION_FORBIDDEN`) & zero auto-push M1 → M3 (`R5`) | `services/api/app/modules/patrol/{models,router}.py` | `test_m1_two_person_verification_and_no_auto_push_to_m3` | TESTED |
| S9 / ADR-004 | M4 Case Intelligence Dashboard (S1–S9), deterministic BFS/Decimal flow graph (1–6 layers, split/merge/cycle), empty offence mapping, honest `UNAVAILABLE` I4C connectors | `services/api/app/modules/dashboard/`, `apps/web/src/modules/dashboard/M4DashboardPage.tsx` | `test_m4_graph_layers_1_to_6_exact_reconciliation`, `test_m4_synthetic_split_merge_cycle_and_empty_offence` | TESTED |
| S15 / R9 | Mobile IDs-only alerts (`{id, module, type, severity}`) & emergency stop `< 5s` | `services/api/app/modules/mobile/router.py` | `test_mb_ids_only_alerts_and_kill_switch_under_5s` | TESTED |
| S17 | `STATION_OFFLINE` installer image & packet-capture verification | Pending target workstation image | `T17` | BLOCKED |

## 7. Standardised TN Police Station Operating Model (§32 & §33.1–33.7)

| ID | Requirement | Role / UI / API / Data | Security Control | Test ID | Status |
|---|---|---|---|---|---|
| ST-01 | Two+ TN stations share one codebase & common template (`TPL-TN-CCPS`) | `StationsPage.tsx`, `/api/core/stations`, `core_stations` | `data_origin="SYNTHETIC_DEMO"`, `verification_status="UNVERIFIED"` | `test_st_1_2_3_...` | TESTED |
| ST-02 | Standard 15-module workspace provisioned for every station | `STANDARD_MODULES_15`, `core_template_versions` | Role/authority/deployment gating | `test_st_1_2_3_...` | TESTED |
| ST-03 | Immutable `station_id` reference; display name separate | `core_stations.station_id` PK | `PATCH` never alters PK; increments `config_version` | `test_st_1_2_3_...`, `test_st_6_7_8_9_...` | TESTED |
| ST-04 | Backend station & case isolation (TN-only `state_code="TN"`) | `/api/core/common-cases`, `core_common_cases` | `403 STATION_ACCESS_DENIED` + audit deny; `400 TN_ONLY_VERSION_1` | `test_st_4_5_...`, `test_st_6_7_8_9_...` | TESTED |
| ST-05 | Scoped supervisor sees authorised stations only; ADMIN metadata only | `core_station_assignments` (`SUPERVISOR_SCOPE`) | Backend filter + `403 ADMIN_NO_CASE_CONTENT` | `test_st_4_5_...` | TESTED |
| ST-06 | Central template publish without rewriting historical cases | `POST /api/core/templates/publish` | Cases & workflow events pin `template_version` | `test_st_6_7_8_9_...` | TESTED |
| ST-07 | Add 3rd station by configuration only (no code fork) | `POST /api/core/stations` (ADMIN) | Audited `STATION_PROVISIONED` | `test_st_6_7_8_9_...` | TESTED |
| ST-08 | Time-bounded cross-station share, revoke & full audit trail | `/api/core/common-cases/{id}/share` + `/revoke` | `reason` + `expires_at` + `is_revoked` + immutable audit | `test_st_10_...` | TESTED |

## 8. Phase 2 — Common Station Operations (§32.4, §33.4)

| ID | Requirement | Implementation | Security Control | Test ID | Status |
|---|---|---|---|---|---|
| P2-OPS-01 | Station-scoped Tasks & SLA overdue check + escalation | `core/station_ops.py`, `StationsPage.tsx` Tasks tab | Cross-station `403 STATION_ACCESS_DENIED`; ADMIN counts only; audited | `test_p2_tasks_isolation_sla_check_and_escalation` | TESTED |
| P2-OPS-02 | Notification inbox & critical alert routing (`read` / `read-all`) | `core/station_ops.py`, `StationsPage.tsx` Inbox tab | Station-scoped query; idempotent SLA overdue alert emission | `test_p2_tasks_isolation_sla_check_and_escalation` | TESTED |
| P2-OPS-03 | 13 standard form instances pinned to historical `template_version` | `core_case_form_instances`, `StationsPage.tsx` Forms drawer | Publishing v2.0.0 leaves existing forms pinned at v1.0.0 | `test_p2_forms_version_pinning_two_person_approval_and_exports` | TESTED |
| P2-OPS-04 | Two-person form approval + immutable approved state + PDF/DOCX export w/ SHA-256 | `POST /forms/{id}/{submit,approve}`, `GET /forms/{id}/export` | `403 SELF_APPROVAL_FORBIDDEN`; `409 FORM_APPROVED_IMMUTABLE`; `X-Artifact-SHA256` & `X-Template-Version` | `test_p2_forms_version_pinning_two_person_approval_and_exports` | TESTED |
| P2-OPS-05 | Scoped live Station Metrics Dashboard | `GET /api/core/stations/metrics`, `StationsPage.tsx` Metrics tab | Station-scoped / multi-station supervisor / ADMIN metadata only | `test_p2_station_metrics_scoping` | TESTED |

## 9. Phase 3 — Investigation Workbench Foundations (Annex A §2, §4–6, §33.4–33.5)

| ID | Requirement | Implementation | Security Control | Test ID | Status |
|---|---|---|---|---|---|
| P3-WB-01 | Knowledge Base & Reference Library index (honest `UNVERIFIED_REFERENCE_INDEX`) | `core/workbench.py`, `WorkbenchPage.tsx` KB tab | Read-all; write restricted to `ADMIN`/`SUPERVISOR`/`LEGAL_CELL`; zero fabricated statutes | `test_p3_knowledge_base_index_and_rbac` | TESTED |
| P3-WB-02 | 6-way epistemic claim separation + mandatory provenance | `core_case_claims`, `POST /common-cases/{id}/claims` | `400 INVALID_EPISTEMIC_TAG`; `422` missing provenance; audited | `test_p3_workbench_epistemic_tags_isolation_draft_and_5_views` | TESTED |
| P3-WB-03 | Missing-information tracker & draft requisition generator | `core_case_missing_info`, `draft-request` | Draft-only (never auto-sends); station isolation; audited | `test_p3_workbench_epistemic_tags_isolation_draft_and_5_views` | TESTED |
| P3-WB-04 | 5-view Investigation Map (Timeline, Entity Graph, Money Trail, Infra/Location, Offence Matrix) | `GET /common-cases/{id}/investigation-map`, `WorkbenchPage.tsx` | Zero `accused`/`offender` labels; reconciled Decimal BFS; `Requires legal review`; external map tiles disabled (`NC-2`) | `test_p3_workbench_epistemic_tags_isolation_draft_and_5_views` | TESTED |
| P3-WB-05 | Controlled metadata-only cross-module references | `core_cross_module_refs` | IDs/pointers only (zero raw P2 evidence pooled); station isolated & audited | `test_p3_workbench_epistemic_tags_isolation_draft_and_5_views` | TESTED |

## 10. Phase 7 — Governance & Coordination (§25–§28, Annex A §8–11, §33.4–33.5)

| ID | Requirement | Implementation | Security Control | Test ID | Status |
|---|---|---|---|---|---|
| P7-GOV-01 | Legal & Forensic Consultation tickets (cited opinions) | `core/governance.py`, `GovernancePage.tsx` | Station-isolated; IO blocked from answering (`403`); mandatory `citations_ref`; notifies & audits | `test_p7_legal_consultation_workflow_and_rbac` | TESTED |
| P7-GOV-02 | AI Report Validation Engine (auto-revalidated on edit/submit/approve) | `run_form_validation`, hooked into `station_ops.py` | Blocks `[INSERT]`/`TBD`/guilt assertions (`409 VALIDATION_BLOCKED`); SHA-256 stamped | `test_p7_ai_report_validation_blocks_placeholders_and_guilt_then_passes` | TESTED |
| P7-GOV-03 | Citizen intake & opaque tracking code + triage queue | `/api/public/submissions`, `/api/core/citizen-submissions` | Strictly separated from police cases; internal triage notes NEVER leaked to public | `test_p7_citizen_intake_privacy_public_advisories_and_experts` | TESTED |
| P7-GOV-04 | Approved public advisories feed (two-person publish gate) | `/api/core/advisories`, `/api/public/advisories` | `DRAFT` hidden from public; `403 SELF_APPROVAL_FORBIDDEN` | `test_p7_citizen_intake_privacy_public_advisories_and_experts` | TESTED |
| P7-GOV-05 | Expert Directory & Specialty Routing | `/api/core/experts`, `GovernancePage.tsx` Experts tab | `UNVERIFIED_DEMO` internal routing queues only; zero fake phone numbers | `test_p7_citizen_intake_privacy_public_advisories_and_experts` | TESTED |

## 11. Complete FRD Gaps (`FR-FIN-01..12`, `FR-CASE-01/04/09`, `FR-JUR-02`, `FR-REP-05`, `FR-AUTH-02`, `FR-P1-02`, `FR-CIT-03`)

| ID | Requirement | Implementation | Security Control | Test ID | Status |
|---|---|---|---|---|---|
| FR-FIN-01..12 | Victim txn legs, hold/freeze/seizure statuses, manual CFCFRMS bank requests, grievance/restoration, competing claims | `core/financial_ops.py`, `FinancialTrailPage.tsx` (`/financial`) | Exact Decimal Layer-1 balance (`balanced=True`); zero auto-allocation (`FR-FIN-11`); station-isolated `403` | `test_fr_fin_reconciliation_competing_claims_and_isolation` | TESTED |
| FR-CASE-01/04, FR-JUR-02 | Distinct record types (`COMPLAINT`/`INTEL_LEAD`/`FIR_CASE`/`ENQUIRY`), multi-jurisdiction tags, duplicate candidate detector | `core/stations.py`, `GET /common-cases/duplicates` | Never auto-merges (`auto_merged=False`); single lead `station_id` retained | `test_fr_case_types_multi_jurisdiction_duplicates_and_redaction` | TESTED |
| FR-CASE-09, FR-REP-05 | Redacted vs full internal form PDF/DOCX export | `GET /forms/{id}/export?redacted=true`, `StationsPage.tsx` `Redacted` button | Masks phones/emails/UPI/accounts; stamps `X-Redacted: true` & audit | `test_fr_case_types_multi_jurisdiction_duplicates_and_redaction` | TESTED |
| FR-AUTH-02 | Privileged MFA/TOTP step-up verification stub | `POST /api/core/auth/mfa-verify` | Honest `DEMO_MFA_STUB`; `403 INVALID_MFA_CODE`; audited `MFA_STEPUP_VERIFIED` | `test_fr_auth_mfa_p1_mapping_and_citizen_attachment_scan` | TESTED |
| FR-P1-02 | Reviewable CSV header column-mapping preview | `POST /api/a/imports/preview-mapping` | Suggests mappings before import commit | `test_fr_auth_mfa_p1_mapping_and_citizen_attachment_scan` | TESTED |
| FR-CIT-03 | Citizen attachment whitelist & size check (no exec/store) | `POST /api/public/submissions/validate-attachment` | Rejects `.apk`/`.exe`/etc. (`400`); max `2 MB` (`413`); SHA-256 metadata only | `test_fr_auth_mfa_p1_mapping_and_citizen_attachment_scan` | TESTED |
