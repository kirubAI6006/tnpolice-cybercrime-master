TN Police Cyber Intelligence Platform (TN-CIP)
Unified Requirement Document — Antigravity Build Specification
Web + Mobile · Modular Monolith · Three Integrated Modules
Purpose of this document: Single authoritative specification to hand to Google Antigravity (or any agentic coding platform) to build the unified TN Police Cyber Intelligence Platform. It merges Projects A, B, and C from the original three requirement documents into one platform with three independently deployable modules sharing a common intelligence core.

How to feed this to Antigravity: Paste this entire document as the initial context. Then use the Antigravity Task Plan in Section 26 to drive sprint-by-sprint execution. Antigravity's agent should be instructed to treat this document as the single source of truth and reject any implementation that violates Section 3 (Non-Negotiable Constraints).

1. Document Control
Field	Value
Document ID	TN-CIP-SRS-001
Version	1.0
Owner	Tamil Nadu Police — Cyber Crime Wing (CCW)
Audience	Development team, Antigravity agent, Technical reviewers, Legal Cell, IT Admin, DGP office
Status	Final — ready for build
Supersedes	Project A spec (cyber-patrolling), Project B spec (investigation chat), Project C spec (honeypot & profiling)
Change control	Any deviation from Section 3 requires written approval from CCW + Legal Cell
2. Executive Summary
TN-CIP is a single, on-premise, AI-powered platform for the Tamil Nadu Police Cyber Crime Wing. It consolidates three previously separate initiatives into one modular platform with three functional modules, sharing a common intelligence core, audit chain, policy engine, and local LLM runtime:

Module	Codename	Primary Users	Job
Module A	Patrol	Cyber Patrolling Wing (SI/ASI/Constable/Inspector)	Ingest NCRP complaints → extract indicators → enrich domains → screenshot evidence → payment & risk scoring → classify → human-verify → draft 79(3)(b) notices → monitor changes
Module B	CoWork	Investigating Officers (District IOs, Inspectors)	Link case folder → parse CDR/IPDR/CAF/bank → chat in Tamil/English → citation-backed answers → next-step guidance → generate reports/letters/email drafts
Module C	Sentinel	Cyber Cell Investigators + Supervisors	Authorized AI conversation on real messaging/e-commerce platforms → extract indicators → cross-platform correlation → evidence-linked suspect profiling → reports
Unified access surfaces:

Web application (desktop browser, LAN or VPN access to on-prem server)

Mobile application (iOS + Android, connects to on-prem server via MDM-managed channel; supports Module A triage, Module B chat/status, Module C dashboard/alerts)

Unified delivery model: on-premise deployment at TN Police data centre (primary) with district-level edge nodes; air-gap capable for Module B; zero external cloud AI calls; zero SaaS dependencies.

3. Non-Negotiable Constraints (Hard Gates)
These apply to every module, every surface (web, mobile, backend), and every line of code. Antigravity must reject any implementation that violates them. Any change requires written CCW + Legal Cell approval.

#	Constraint	Enforcement
NC-1	No external cloud AI/LLM APIs. All inference runs on-premise via a locally hosted model runtime (Ollama or vLLM on TN Police GPU server).	Network egress firewall block + startup self-test that fails if external model endpoint is reachable
NC-2	No SaaS dependencies. No authentication providers (use local IAM), no cloud storage, no managed databases, no telemetry.	Dependency allowlist; SBOM check in CI
NC-3	Data residency. No case data, complaint data, or evidence leaves the TN Police network.	Egress firewall; all logs local; all backups local
NC-4	Passive analysis only (Module A). No form submission, no credential entry, no payment, no executable download, no financial transaction.	Playwright sandbox with --network=restricted, read-only rootfs, download disabled, seccomp profile; code review gate
NC-5	Human-in-the-loop is a hard gate. No classification is final, no notice generated, no domain marked confirmed, no account association accepted without an officer's explicit action.	Backend role + state-machine enforcement, not UI-only
NC-6	Evidence integrity. SHA-256 of raw bytes and screenshot/text at read/capture time. Append-only hash-chained audit log. Original files never modified.	DB trigger blocks UPDATE/DELETE on audit; hash verification in export
NC-7	Explainability. Every risk score decomposes into named flags with weights and reasons. Every chat answer cites (case, file, row/page). Every extracted indicator has a source span.	Schema + validator enforced
NC-8	No fabrication. If data is absent → "The stored records do not contain this information." Never invent numbers, names, dates.	Post-processor validator strips numeric tokens not present in context; 50-question refusal test suite is a release gate
NC-9	Configurability. Scoring weights, red-flag rules, fraud categories, blacklist sources, payment indicators, legal templates, forbidden-action policy — all YAML/DB-driven, editable by CCW without code release.	Config pack versioned, signed, hot-reloadable
NC-10	Prohibited acts (Module C, hard-blocked in policy engine): no CAPTCHA solving, no auth bypass, no rate-limit evasion, no OTP/password/PIN/CVV solicitation, no payment solicitation, no malware, no impersonation beyond approved cover, no inducing criminal acts.	Policy engine runs before every outbound dispatch; 25-test suite
NC-11	Authorized accounts only (Module C). Official platform APIs or expressly permitted integration mechanisms. No scraping, no unofficial clients.	Connector contract; per-platform access documentation; no bypass code allowed
NC-12	Truthful integration status. Unimplemented connectors must be submitted as implementation + status + access requirements — never marked operational.	Status enum forced; UI displays truth; test verifies
NC-13	Role separation at backend. Administrator cannot use chat/parse/docgen; IO cannot edit audit log; no role can alter audit.	Backend middleware enforced; 403 logged
NC-14	Original conversation records preserved separately from AI summaries (Module C). Raw messages immutable, hashed.	Schema-level separation; AI outputs stored in separate tables with is_ai_generated flag
NC-15	AI output is decision support, labelled as such everywhere. A blacklist match is an indicator, not a determination of fraud. A shared indicator is not proof of same identity. Findings are indicators, not conclusions of guilt.	UI labels; API response fields; disclaimer on every report
NC-16	No automatic training/fine-tuning on case data. Case data reaches the model only at query time for the active case + linked common data. Anonymised export only for model improvement.	Model loading pipeline; audit records every model invocation
NC-17	No mobile-only AI calls. Mobile app is a thin client — it never calls an LLM directly; all inference is server-side on-prem.	Architecture; API contract; no model SDK in mobile dependencies
NC-18	Encryption at rest and in transit. TLS for all client-server traffic; encrypted credential vault; encrypted evidence storage.	TLS 1.3 minimum; OS keyring / HashiCorp Vault; dm-crypt for evidence volume
4. Unified Architecture
4.1 High-Level Diagram
text
┌──────────────────────────────────────────────────────────────────────┐
│                         CLIENT LAYER                                  │
│  ┌───────────────────────┐      ┌─────────────────────────────────┐  │
│  │  Web App (React/TS)   │      │  Mobile App (React Native)      │  │
│  │  - Module A console   │      │  - Module A triage              │  │
│  │  - Module B chat/doc  │      │  - Module B chat + alerts       │  │
│  │  - Module C dashboard │      │  - Module C dashboard + pause   │  │
│  │  - Admin console      │      │  - Camera evidence upload       │  │
│  └───────────┬───────────┘      └──────────────┬──────────────────┘  │
└──────────────┼──────────────────────────────────┼────────────────────┘
               │ HTTPS (TLS 1.3, LAN/VPN)        │
               ▼                                  ▼
┌──────────────────────────────────────────────────────────────────────┐
│                    API GATEWAY (FastAPI, on-prem)                     │
│  Auth · RBAC · Rate limit · Request audit · CORS (LAN allowlist)     │
└──────────────────────────────┬───────────────────────────────────────┘
                               │
       ┌───────────────────────┼───────────────────────┐
       ▼                       ▼                       ▼
┌──────────────┐       ┌──────────────┐       ┌──────────────┐
│  MODULE A    │       │  MODULE B    │       │  MODULE C    │
│  PATROL      │       │  COWORK      │       │  SENTINEL    │
│  (services)  │       │  (services)  │       │  (services)  │
└──────┬───────┘       └──────┬───────┘       └──────┬───────┘
       │                       │                       │
       └───────────────────────┼───────────────────────┘
                               │
       ┌───────────────────────▼────────────────────────┐
       │        SHARED INTELLIGENCE CORE (intel-core)   │
       │  indicators · normalize · correlate · scoring  │
       │  evidence · audit · llm-client · policy        │
       │  schemas · rule-engine · notification          │
       └───────────────────────┬────────────────────────┘
                               │
       ┌───────────────────────┼───────────────────────┐
       ▼                       ▼                       ▼
┌──────────────┐       ┌──────────────┐       ┌──────────────┐
│ PostgreSQL 16│       │  Redis       │       │  Object      │
│  + pgvector  │       │  + Celery    │       │  Store       │
│  (all data)  │       │  (jobs)      │       │  (evidence)  │
└──────────────┘       └──────────────┘       └──────────────┘
                               │
       ┌───────────────────────┼───────────────────────┐
       ▼                       ▼                       ▼
┌──────────────┐       ┌──────────────┐       ┌──────────────┐
│  Ollama /    │       │  Playwright  │       │  Platform    │
│  vLLM        │       │  Sandbox     │       │  Connectors  │
│  (local LLM) │       │  (Docker)    │       │  (official   │
│              │       │              │       │   APIs only) │
└──────────────┘       └──────────────┘       └──────────────┘
4.2 Architectural Decisions
Decision	Choice	Rationale
Deployment model	On-premise modular monolith with independently deployable service boundaries	Preserves data residency; simpler than microservices; allows module-level scaling
Backend framework	FastAPI (Python 3.11)	Mature, async, pydantic-native, easy for agent to generate tests
Database	PostgreSQL 16 + pgvector	One DB for all modules; vector search for embeddings; mature
Queue	Redis + Celery (with beat scheduler)	Async jobs: crawl, parse, OCR, monitor, conversation processing
LLM runtime	Ollama or vLLM on dedicated GPU node	Local inference; swap models per module; versioned via SHA-256
Web app	React 18 + Vite + TypeScript + Tailwind + TanStack Query	Fast, testable, agent-friendly
Mobile app	React Native (Expo bare workflow)	One codebase, iOS + Android, shares API contracts; no direct LLM calls
Object storage	MinIO (S3-compatible, on-prem)	Evidence files (screenshots, PDFs, audio, attachments) with integrity metadata
Secrets	OS keyring / encrypted vault	No plaintext credentials in DB, env, or logs
Auth	Local IAM (JWT + bcrypt + TOTP for admin)	No external IdP; role-based; idle lock
Audit	Append-only, hash-chained table with DB trigger	Same pattern across all modules
Deployment	Docker Compose on TN Police server + air-gap bundle	Reproducible; on-prem; offline-capable
Mobile connectivity	MDM-managed device + VPN or LAN-only	Device compliance; network control
Observability	Local Prometheus + Grafana + Loki	No external telemetry; all logs stay on-prem
4.3 Module Interdependence Rules
Each module can run independently (deployed separately if needed).

All modules share the intel-core package, the intel.* schema, and the audit chain.

No module reads another module's private tables directly. Cross-module data flows through the intel.* shared schema and published service APIs.

Module B remains fully functional in air-gapped mode; A and C may use authorized external enrichment feeds behind a feature flag that degrades gracefully.

5. Shared Intelligence Core (tnp-intel-core)
One Python package, imported by all three modules.

5.1 Components
Component	Responsibility
indicators/	Regex + NLP + LLM extractors for: URL, domain, email, phone (E.164), UPI VPA, Telegram (t.me, @handle), WhatsApp (wa.me, +91 context), Instagram, Facebook, X/Twitter, crypto wallets (BTC/ETH/TRON), payment links (Razorpay/Paytm/PhonePe/Cashfree/PhonePay), QRs, other digital IDs
normalize/	Domain canonicalization (lowercase, punycode, strip www, defang/refang), E.164 phone normalization, UPI parsing, timestamp normalization (IST-aware)
correlate/	Exact match, TLD variants, typo variants (Levenshtein ≤ 2, homoglyph, hyphenation), handle/phone/UPI reuse, pgvector semantic similarity
scoring/	YAML rule engine: safe predicate evaluator, weighted aggregation, per-flag decomposition
evidence/	SHA-256 chain writer, evidence manifest builder, tamper verification
audit/	Append-only hash-chained audit writer + verifier
llm/	Ollama/vLLM client, prompt templates, refusal guards, numeric-token validator, citation validator
policy/	Forbidden-action engine (Module C) + role-enforcement middleware helpers
schemas/	Pydantic v2 models for all cross-module entities
config/	YAML pack loader, version pinning, hot reload
notification/	In-app alerts, mobile push (local APNs/FCM — no data payload beyond IDs)
5.2 Shared Configuration Pack (tnp-rules/)
Single signed, versioned repo:

text
tnp-rules/
├── website_risk.yaml         # Module A scoring
├── payment_risk.yaml         # Module A payment scoring
├── fraud_categories.yaml     # Modules A + C
├── forbidden_actions.yaml    # Module C policy
├── legal_sections.yaml       # Module B advisory (only surfaced on request)
├── indicator_patterns.yaml   # Extraction regexes
├── blacklist_sources.yaml    # Authorized feed registry
├── platform_capabilities.yaml# Module C connector matrix
└── VERSION                   # SemVer + signature
Hot-reload supported; every evaluation records config_version for audit.

6. Unified Data Model
All schemas live in one PostgreSQL database with logical schema separation. Shared entities live in intel.*; module-specific tables live in mod_a.*, mod_b.*, mod_c.*.

6.1 Shared Entities (intel.*)
sql
-- Identity & access
intel.user(id, username, password_hash, role, totp_secret, created_at, last_login,
           locked_until, mfa_enabled)
-- roles: IO, INSPECTOR, ANALYST, SUPERVISOR, ADMIN, LEGAL_CELL

-- Audit chain (append-only, hash-chained; DB trigger blocks UPDATE/DELETE)
intel.audit_event(id, actor, role, machine, surface, action, target_json,
                  ts, prev_hash, hash)

-- Cross-module indicator store
intel.indicator(id, type, raw, normalized, confidence,
                source_module, source_ref_json,
                classification,   -- OBSERVED | CLAIMED | INFERRED
                first_seen, last_seen)
intel.domain(id, fqdn, punycode, registrar, created_at, expires_at, status,
             nameservers[], mx[], resolved_ips[], asn, asn_org, hosting,
             ssl_json, first_seen, last_checked, status_label)
intel.payment_identifier(id, type, value, normalized, gateway, domain,
                         first_seen, last_seen, confidence)
intel.blacklist_entry(domain, source, source_confidence, category,
                      listed_at, action_taken)
intel.whitelist_entry(domain, reason, added_by, added_at)
intel.embedding(id, entity_type, entity_id, vector vector(768), model_version)
6.2 Module A (mod_a.*)
sql
mod_a.complaint(id, ncrp_ref, received_at, narrative, suspect_details_json,
                raw_row_json, source_file, source_row)
mod_a.complaint_indicator(complaint_id, indicator_id, span_start, span_end,
                          extractor, confidence)
mod_a.website_snapshot(id, domain_id, url, final_url, redirect_chain_json,
                       http_status, title, text_path, screenshot_path,
                       screenshot_sha256, text_sha256, captured_at,
                       failure_code)
mod_a.payment_finding(id, snapshot_id, mode, gateway, gateway_domain,
                      beneficiary_visible, anonymous_flag, suspicious_flag,
                      illegal_gateway_flag, upi_ids[], qr_path, raw_evidence_json)
mod_a.red_flag(id, snapshot_id, category, rule_code, weight, evidence_ref,
               human_confirmed)
mod_a.score(id, snapshot_id, flags_count, criteria_count, weighted_sum,
            red_flag_pct, risk_level, payment_risk_pct, computed_at,
            config_version)
mod_a.classification(id, snapshot_id, website_type, fraud_type, ai_confidence,
                     rationale, human_status, human_override, reviewer, remarks)
mod_a.notice(id, complaint_id, domain_id, template_code, docx_path, pdf_path,
             generated_by, generated_at, sha256)
mod_a.monitor_run(id, domain_id, run_at, changes_json, alert_level)
mod_a.scoring_config(version, yaml_blob, active, updated_by, updated_at)
6.3 Module B (mod_b.*)
sql
mod_b.case(id, crime_no, incident_date, station, district, description,
           folder_path, status, created_by, created_at, last_activity)
mod_b.case_folder(case_id, folder_path, assigned_at, assigned_by)
mod_b.common_link(id, case_a, case_b, entity_type, entity_value,
                  record_a_ref, record_b_ref, detected_at)
mod_b.file_inventory(id, case_id, file_name, rel_path, size, sha256,
                     detected_type, record_type, status, scanned_at)
mod_b.record(id, case_id, file_id, sheet_name, row_number, page_number,
             record_type, raw_row_json, parsed_json)
mod_b.parse_reject(id, case_id, file_id, row_number, reason, raw_row_json)
mod_b.ocr_extract(id, file_id, page_number, text, confidence, processed_at)
mod_b.chat_message(id, case_id, role, content, language, citations_json,
                   model_version, created_at)
mod_b.chat_summary(id, case_id, summary, covers_until_message_id, created_at)
mod_b.analysis_result(id, case_id, analysis_type, result_json,
                      citations_json, model_version, created_at)
mod_b.template(id, name, doc_type, file_path, placeholders_json,
               created_by, created_at)
mod_b.generated_doc(id, case_id, template_id, doc_type, version, file_path,
                    sha256, generated_by, generated_at, model_version)
6.4 Module C (mod_c.*)
sql
mod_c.case_ref(id, complaint_ref, crime_category, target_handle, target_url,
               background, objective, scope_json, supervisor, sanction_ref,
               status, created_by, created_at)
mod_c.connected_account(id, platform, account_identifier, integration_status,
                        capabilities_json, last_checked, credential_ref)
mod_c.conversation(id, case_id, platform, account_id, counterparty_id,
                   status, started_at, last_activity, boundary_json)
mod_c.message(id, conversation_id, direction, platform_msg_id, sent_at,
              body_text, attachments_json, raw_json, sha256,
              is_ai_generated, approved_by)
mod_c.extracted_indicator(id, message_id, indicator_id, classification,
                          confidence)
mod_c.correlation(id, indicator_a, indicator_b, match_type, score, status)
mod_c.profile(id, platform, handle, aliases[], identifiers[], links[],
              claimed_location, fraud_type, modus_operandi, contradictions[],
              unresolved_questions[], verification_status, evidence_refs[])
mod_c.ai_action(id, conversation_id, action, input_summary, output_summary,
                model_version, ts)
mod_c.investigator_action(id, conversation_id, action, actor, ts, note)
mod_c.evidence_export(id, conversation_id, export_path, sha256,
                      exported_at, exported_by)
mod_c.policy_event(id, case_id, conversation_id, direction, decision,
                   reason, ts)
6.5 Audit Chain (identical for all modules)
python
hash = sha256(prev_hash || canonical_json(payload)).hexdigest()
DB trigger audit_append_only raises exception on UPDATE or DELETE. Admin export available; admin mutation impossible.

7. Module A — Patrol (Cyber Patrolling & Digital Intelligence)
7.1 Scope
Ingest daily NCRP complaint data → extract indicators → correlate → enrich → screenshot → score → classify → human-verify → draft 79(3)(b) notices → monitor.

7.2 Functional Requirements (FR-A)
ID	Requirement	Priority
FR-A-1	Ingest XLSX/CSV NCRP files; parse complaint ID, NCRP ref, date, Crime Additional Information, suspect details. Import summary with rows read/rejected + reasons.	Must
FR-A-2	Three-layer extraction (regex → NLP → LLM) with source-span tracking; merge/dedupe.	Must
FR-A-3	Correlation against local intel DB with status labels: NEW / PREVIOUSLY REPORTED / BLACKLISTED / UNDER MONITORING / PREVIOUSLY ACTIONED / WHITELISTED / BENIGN.	Must
FR-A-4	Sandboxed website visit: screenshot, final URL, redirect chain, HTTP status, timestamp, SHA-256 of screenshot and text; structured failure codes; no form submission, no credential entry, no download.	Must
FR-A-5	Domain intelligence: registrar, dates, status, abuse/legal contacts, DNS, NS, MX, IPs, ASN, hosting, SSL/TLS, cert issuer/validity, historical DNS/IP where authorized.	Must
FR-A-6	Blacklist check against internal + authorized external feeds (offline mirror). Return Confirmed Blacklisted / Reported / Suspected / Not Found / Unknown + source + date + confidence.	Must
FR-A-7	Payment mode extraction (passive, public content only) across 16 red flags; never make a payment.	Must
FR-A-8	Payment Risk Score (0–100%) with weighted rules; per-flag reasons; human verification status.	Must
FR-A-9	Website Risk Profile across 4 categories (domain/infra, content, payment, intelligence correlation); overall red-flag %; risk level; per-flag reasons.	Must
FR-A-10	Classification into 21 website/fraud types; hybrid (rules + pgvector + LLM); never LLM-only.	Must
FR-A-11	Human verification UI: accept/reject/modify/select category/Requires Further Examination/Benign/remarks/evidence attach/confirm individual flags. All audited.	Must
FR-A-12	Infrastructure correlation: related domains, common hosting, shared NS/cert/registrant patterns, redirect/payment infrastructure links.	Should
FR-A-13	Evidence capture: all fields from spec; hashed; integrity-protected.	Must
FR-A-14	Draft 79(3)(b) notice generation (DOCX + PDF) from human-verified category; refuse if not confirmed.	Must
FR-A-15	Periodic monitoring (IP/DNS/cert/content/payment/blacklist/availability/related-domains); change alerts; CSV/XLSX export.	Must
FR-A-16	Consolidated record output with all spec fields (Complaint ID → Date/Time).	Must
7.3 Scoring Engine (YAML)
yaml
# tnp-rules/website_risk.yaml
version: 3
categories:
  domain_infra: {weight: 1.0, rules: [...]}
  content:      {weight: 1.2, rules: [...]}
  payment:      {weight: 1.3, rules: [...]}
  correlation:  {weight: 1.1, rules: [...]}
thresholds: {low: 0, medium: 25, high: 50, critical: 75}
formula: "min(100, (Σ weight_i × category_weight) / Σ applicable_criteria_weights × 100)"
Show both raw flag count and weighted percentage. Configurable by CCW.

7.4 Module A API Endpoints (spec summary)
text
POST   /api/a/complaints/ingest          → multipart XLSX/CSV; returns import summary
GET    /api/a/complaints                  → paginated list with indicators count
GET    /api/a/complaints/{id}             → full complaint + indicators
POST   /api/a/extract                     → re-run extraction on complaint
GET    /api/a/indicators?complaint_id=    → filterable
POST   /api/a/domains/{id}/enrich         → trigger enrichment (async job)
GET    /api/a/domains/{id}                → full dossier
POST   /api/a/domains/{id}/capture        → trigger website capture (async)
GET    /api/a/snapshots/{id}              → screenshot + metadata
POST   /api/a/snapshots/{id}/score        → recompute score (uses current config)
POST   /api/a/snapshots/{id}/classify     → run classification
POST   /api/a/classifications/{id}/verify → human verification (accept/reject/modify)
POST   /api/a/notices/generate            → require human_status=CONFIRMED
GET    /api/a/monitor/alerts              → change alerts feed
POST   /api/a/monitor/schedule            → configure periodic checks
GET    /api/a/export                      → CSV/XLSX consolidated export
GET    /api/a/config/scoring              → active config
POST   /api/a/config/scoring              → admin updates (versioned)
7.5 Module A Mobile-Specific Requirements
SI/ASI can triage complaint queue on mobile (risk-sorted).

View domain dossier with screenshot, risk %, top flags.

Push alert on new HIGH/CRITICAL domain or monitored change.

Cannot approve classifications or generate notices from mobile (must be web) — a deliberate gate to prevent off-desk enforcement decisions.

Can add remarks and flag for web follow-up.

8. Module B — CoWork (Investigation Chat & CoWork)
8.1 Scope
Fully offline-capable desktop-equivalent functionality delivered as a web app served from the on-prem server plus a mobile companion. The IO links a case folder on a mounted share or local path; the server parses, indexes, and answers questions with citations. All inference on-prem. Air-gap capable.

Architectural translation of original "desktop app" requirement: the original spec mandated a desktop app on the IO's own computer. In the unified web + mobile design, the functional equivalent is an on-premise server accessed via browser + mobile app over LAN/VPN, with an air-gapped mode where the server runs on a district workstation with no WAN connectivity. All original hard constraints (zero cloud, local LLM, local PostgreSQL, read-only evidence folder, SHA-256 at read, append-only audit, 30-min idle lock) remain mandatory. The IO's evidence folder is mounted read-only to the server (or synced by a local read-only agent).

8.2 Functional Requirements (FR-B)
ID	Requirement	Priority
FR-B-1	Auth: username/password, bcrypt, JWT, 30-min idle lock; roles IO + Administrator (backend-enforced; admin blocked from chat/parse/docgen).	Must
FR-B-2	Case CRUD: crime number, incident date, station, district, description; one case = one folder (manual bind, never auto); reopen with full history; per-case chat memory; cross-case common-data detection (phone/IMEI/account/name/IP) with citations.	Must
FR-B-3	Folder intake: type detection (CSV/XLSX/PDF/scanned PDF/image/text/unsupported); inventory table; no parse until IO confirms; IO selects subset; record-type detection with manual override; unsupported files reported with reason and skipped.	Must
FR-B-4	Evidence integrity: SHA-256 at read; folder opened read-only; originals never modified/renamed/deleted; reports include case no. + file hashes + generator + timestamp + disclaimer; letters/emails include case no. + generator + timestamp only; generated docs hashed and versioned (no overwrite).	Must
FR-B-5	Parsers: CDR (header auto-detect, operator variants, chunked), IPDR, CAF (CSV/XLSX/text PDF), bank statements (per-bank adapters); every row links to (file, sheet, row/page); import summary; rejected rows stored, never dropped silently.	Must
FR-B-6	OCR: page-by-page, IO-initiated only, confidence per page; output stored separately, labelled "processed extract (OCR)"; low-confidence fields flagged; chat answers using OCR state it and show confidence.	Must
FR-B-7	Chat: free-form natural language in Tamil, English, or mixed; responds in user's language; every factual answer cites (case, file, row/page); refusal on absent data; follow-up questions.	Must
FR-B-8	Analysis: suspect profile; frequency/ranking (top contacts, busiest days, time-window calls, first/last per day, unique vs repeat); cross-record correlation (calls ↔ bank tx within configurable window; IPDR IPs ↔ other case data); pattern detection (call forwarding, night activity, spikes); financial patterns (rapid credit-then-debit, round amounts); all findings as indicators, each citing records.	Must
FR-B-9	Guidance: "what next?" → steps with finding + source record; case summary on request.	Must
FR-B-10	Legal guidance: only on explicit request; marked advisory; references supporting case facts; subject to Legal Cell verification.	Must
FR-B-11	Memory: chat stored per case; earlier conversation accessible via stored summaries when exceeding context limit; memory never carried across cases.	Must
FR-B-12	Document generation: request via chat in Tamil/English; templates supplied at generation time (stored for reuse); populate from case data with no unfilled placeholders; ask for missing mandatory fields first; PDF + DOCX for reports/letters; plain text for email drafts; never send email; save to system output folder (excluded from scans); versioned; hashed.	Must
FR-B-13	Audit: log login, case access, folder assignment, scan, parse, OCR, analysis query, doc generation, export — user, computer, timestamp, source file; append-only; admin view/export only.	Must
FR-B-14	Local AI: model selected/configured/tested by team; base model + version + licence + additions documented; Tamil/English/mixed support including telecom/banking/legal terms; answers only from case data at query time; behaviour rules in configuration/prompts/checks; no automatic training/fine-tuning on case data; anonymised export workflow for model improvement; self-contained package; SHA-256 recorded per chat and per doc; written model card; pre-acceptance evaluation report (accuracy, Tamil quality, refusal, fabrication rate); minimum hardware spec.	Must
FR-B-15	Offline: fully functional with no internet; egress firewall rule in installer; packet-capture test in CI.	Must
FR-B-16	Cross-module: read-only indicators from intel.* when relevant (e.g., domain in bank narration); module B can publish indicators to intel.* for Module A enrichment.	Should
8.3 Chat Pipeline (exact)
text
User question (Tamil / English / mixed)
  → language detect → translate to English if needed (IndicTrans2 optional)
  → intent classify: factual_query | follow_up | next_steps | legal | docgen | chitchat
  → retrieve: structured SQL over whitelisted views + pgvector top-k over
    record summaries + OCR text
  → context: active case metadata + cross-case linked records (FR-B-2) only
  → LLM with system prompt enforcing:
      1. Answer ONLY from supplied records
      2. Cite (case, file, row/page) for every fact
      3. If absent → "The stored records do not contain this information."
      4. Findings are indicators, not conclusions of guilt
      5. Legal suggestions ONLY if intent=legal, marked advisory
      6. Never invent numbers, names, dates
  → post-processors:
      • numeric token validator (every number in answer must exist in context, else strip)
      • citation validator (every cited row must exist, else strip)
      • language renderer (respond in user's language)
  → response: {answer, citations[], confidence, used_ocr, ocr_confidence, refusal}
8.4 Module B API Endpoints
text
POST   /api/b/cases                       → create case
GET    /api/b/cases                       → list with status
GET    /api/b/cases/{id}                  → full case + history
POST   /api/b/cases/{id}/folder           → bind folder (read-only verify)
POST   /api/b/cases/{id}/scan             → inventory (no parse yet)
POST   /api/b/cases/{id}/parse            → parse selected files (async)
GET    /api/b/cases/{id}/parse/status     → progress + summary
POST   /api/b/cases/{id}/ocr              → page-by-page OCR (async)
POST   /api/b/cases/{id}/chat             → question → answer + citations
GET    /api/b/cases/{id}/chat/history     → full history
POST   /api/b/cases/{id}/analysis         → run analysis module
POST   /api/b/cases/{id}/guidance         → next steps
POST   /api/b/cases/{id}/legal            → legal suggestions (explicit only)
POST   /api/b/cases/{id}/docgen           → generate document
GET    /api/b/cases/{id}/docs             → list + download + versions
GET    /api/b/common-links                → cross-case links
GET    /api/b/admin/audit                 → admin only
POST   /api/b/admin/audit/export          → admin only
POST   /api/b/admin/anonymise             → admin only (for model improvement)
8.5 Module B Mobile-Specific Requirements
IO can chat on mobile (full Q&A with citations), view case status, view generated docs, receive alerts on new case activity.

IO can review parse summaries, OCR flags, and rejected rows on mobile.

IO cannot bind folders or parse large files from mobile (must be web/on-prem).

Voice input in Tamil/English supported via on-device speech-to-text that sends only text to server (audio never leaves device unless explicitly attached).

Document signing (e-signature) on mobile for generated docs, with audit record.

Mobile app works over VPN when the IO is in the field; falls back to cached read-only view when offline.

9. Module C — Sentinel (Honeypots & Suspect Profiling)
9.1 Scope
Authorized, supervised, AI-managed conversations on real platforms → extract indicators → correlate across platforms/cases → profile suspects → reports.

9.2 Functional Requirements (FR-C)
ID	Requirement	Priority
FR-C-1	Platform connectors (contract-based): Facebook Messenger, Instagram DM, WhatsApp Cloud API, Telegram Bot API, X API v2 DM, e-commerce websites (Playwright + LLM DOM agent). Official APIs only.	Must
FR-C-2	Connector capability: connect, receive, send (where permitted), fetch history (where authorized), monitor delivery/connection, attachments (where supported), report platform restrictions.	Must
FR-C-3	E-commerce: controlled browser, identify product/seller/contact pages, detect chat widgets/enquiry forms, navigate, send/receive, understand product/seller context, adapt to layout changes without hardcoded site-specific selectors; stop on CAPTCHA/login/unsupported auth.	Must
FR-C-4	Case creation: reference, category, target handle/URL, background, previous complaint refs; IO selects accounts, approves objective, defines scope.	Must
FR-C-5	Autonomous conversation management: understand + contextual reply + adaptive follow-up + contradiction handling + continuity + no repeated questions + pause/escalate; not fixed question sequence.	Must
FR-C-6	Multi-agent architecture: Conversation Manager, Information Extraction, Intelligence Correlation, Profiling & Reporting — coordinated, autonomous, information-exchanging.	Must
FR-C-7	Extraction: names/aliases, phones, emails, social usernames/profile URLs, TG/WA IDs, UPI IDs, bank accounts (voluntary), crypto wallets, URLs/domains, claimed locations, associated persons/accounts/orgs, product/service/financial scheme details, other digital IDs; original message preserved per item; classification OBSERVED / CLAIMED / INFERRED.	Must
FR-C-8	Cross-platform correlation: exact vs fuzzy (labelled weaker); never conclude same identity solely on shared indicator; human accept/reject for suggested links.	Must
FR-C-9	Behaviour/modus operandi analysis (investment/trading, fake job, task scams, e-commerce fraud, customer-care impersonation, loan fraud, other); all classifications supported by source material, subject to verification.	Must
FR-C-10	Dashboard: connected accounts, integration/auth status, conversations (active/paused/completed), messages, AI responses, indicators, related accounts/cross-case matches, alerts, pending approvals.	Must
FR-C-11	Investigator controls: approval before engagement; boundary config; autonomous within boundaries; manual takeover; immediate pause/termination; review/correct extraction; approve/reject account relationships; audit all AI + investigator actions; fresh authorization for out-of-scope ops.	Must
FR-C-12	Profiling: evidence-linked profile per account (identifiers, aliases, contacts, financial IDs, associated sites/accounts, claimed locations, fraud type, modus operandi, findings, cross-platform matches, contradictions, unresolved questions, evidence refs, verification status); investigative intelligence, not conclusive identity.	Must
FR-C-13	Evidence preservation: case ref, platform, conversation ID, messages, message IDs, timestamps, attachment refs, AI actions, investigator interventions, website URLs/interactions, export time, SHA-256 of exported files; original vs AI-summary distinguishable; delivery failures + platform errors logged.	Must
FR-C-14	Reports: case info, platforms/accounts, conversation summary/timeline, indicators, correlated accounts, suggested fraud classifications, supporting messages/evidence refs, unverified items, follow-up; PDF export; CSV/XLSX structured records.	Must
FR-C-15	Policy engine (Section 3 NC-10): hard-block forbidden actions before every outbound; boundary config per case; inbound quarantine for illegal/abusive content; escalation triggers; 25-test suite is release gate.	Must
FR-C-16	Truthful integration status: CONNECTED / RESTRICTED / PENDING_APPROVAL / ERROR, with reason; unimplemented connectors submitted as stubs with implementation + access requirements.	Must
FR-C-17	Credential security: OS keyring / encrypted vault only; never in DB/logs/env; per-account rotation.	Must
9.3 Policy Engine (build FIRST)
python
def check_outbound(case_id, text, action_type, context) -> PolicyDecision
# PolicyDecision: {allow: bool, reason: str, escalate: bool}

def check_inbound(message) -> InboundDecision
# InboundDecision: {quarantine: bool, reason: str}
Forbidden actions (hard block): OTP/password/PIN/CVV/card/full bank creds solicitation · payment solicitation · illegal act proposal · govt/bank impersonation (unless cover approved) · threats/coercion · CAPTCHA solve · auth bypass · rate-limit evasion · malware link · re-asking an OBSERVED field.

9.4 Connector Contract
python
class PlatformConnector(Protocol):
    def connect(creds) -> IntegrationStatus: ...
    def receive(webhook_or_poll) -> list[InboundMessage]: ...
    def send(conversation_id, text, attachments=None) -> DeliveryResult: ...
    def fetch_history(conversation_id, since) -> list[Message]: ...
    def status() -> IntegrationStatus: ...
    def capabilities() -> Capabilities: ...
Rule: AI modules never import platform SDKs — only the connector interface. Enforced by static check in CI.

9.5 Module C API Endpoints
text
POST   /api/c/cases                       → create sanctioned case (requires sanction_ref)
POST   /api/c/accounts/connect            → connect authorized account
GET    /api/c/accounts                    → list + truthful status
POST   /api/c/conversations/start         → start approved engagement (requires IO approval)
POST   /api/c/conversations/{id}/pause    → pause (anytime)
POST   /api/c/conversations/{id}/takeover → manual takeover
POST   /api/c/conversations/{id}/stop     → terminate
POST   /api/c/conversations/{id}/message  → investigator message
GET    /api/c/conversations/{id}          → full history + AI actions
GET    /api/c/indicators                  → extracted, filterable
POST   /api/c/correlations/{id}/accept    → human accept link
POST   /api/c/correlations/{id}/reject    → human reject link
GET    /api/c/profiles/{handle}           → evidence-linked profile
POST   /api/c/reports/generate            → PDF report
GET    /api/c/export                      → CSV/XLSX
GET    /api/c/integration/status          → truthful matrix
POST   /api/c/policy/check                → dry-run check (for tests)
9.6 Module C Mobile-Specific Requirements
Supervisor/IO can review dashboard on mobile: active conversations, pending approvals, alerts.

Pause/stop/takeover must be possible from mobile (safety-critical).

Approve/reject suggested account links from mobile (with confirmation).

Push alert on: forbidden-action trigger, escalation trigger, new match, delivery failure, connection error.

Cannot connect new accounts or start new engagements from mobile (web only, requires supervisor sanction).

All mobile actions audited with surface: mobile.

10. Cross-Module Flows
Flow	Trigger	Path
A → C	New domain + UPI extracted from complaint	intel.indicator published; C can target that handle/URL in an approved engagement
C → A	New UPI/domain disclosed in conversation	intel.indicator published; A re-scores existing domains, adds blacklist candidate
A/C → B	Case created from complaint or engagement	B imports identifiers as case metadata (read-only)
B → A	IO finds domain in bank narration	B publishes to intel.indicator; A enriches + screenshots
All → Unified Dashboard	HQ view	Web dashboard aggregates by district/rank/module
All → Unified Audit	Audit export	One hash-chained log across all modules
11. Unified AI Architecture
Concern	Design
Model runtime	Ollama or vLLM on dedicated GPU node; separate model instances per module if needed
Base model	qwen2.5:7b-instruct (default) or gemma2:9b / llama3.1:8b; team selects, configures, tests, documents
Tamil support	Model + optional IndicTrans2 for round-trip; native-speaker evaluation mandatory
Prompt management	Central tnp-intel-core/llm/prompts/ with version pinning; every invocation logged with prompt version + model version + config version
Refusal guards	System prompt + post-processor numeric-token validator + citation validator; 50-question refusal test suite per module
Fabrication rate	Tracked per release; < 1% gate
Embeddings	Local embedding model (e.g., nomic-embed-text or bge-m3); stored in pgvector; used for semantic similarity (Module A look-alike detection, Module B record retrieval, Module C correlation)
Model versioning	Every release has name, version, SHA-256 of files; recorded in audit for every chat session and every generated document
Model card	Written per FR-B-14 / FR-15.10; includes base model, config, adaptation, languages, intended use, limitations, min hardware
No cloud	Egress firewall; startup self-test; packet-capture test in CI
12. Security, Privacy, Compliance
Area	Control
Authentication	Local IAM, bcrypt, JWT, TOTP MFA for ADMIN + SUPERVISOR; 30-min idle lock (configurable); forced re-auth on privilege escalation
Authorization	Role-based; enforced at API gateway + service layer + DB row-level security for module isolation
Secrets	OS keyring / encrypted vault; per-account rotation; never in DB, logs, env, repo
Encryption	TLS 1.3 in transit; dm-crypt for DB + evidence volumes; field-level encryption for credential references
Audit	Append-only, hash-chained, DB trigger protected; admin export; 180-day minimum retention (CERT-In); configurable longer
Data retention	DPDP-aligned retention schedule per data class; automated purge job with audit record
DPDP Act 2023	Purpose limitation, consent tracking (complaint = basis), access logs, no onward transfer, breach notification workflow
BSA 2023 (s.63)	Evidence manifest + certificate generation in evidence/ module for electronic records
IT Act 79(3)(b)	Notice templates + human-verified category gate
BNSS 2023	No new surveillance power; tool accelerates existing lawful steps
CERT-In Directions 2022	180-day log retention; synced to NTP; incident reporting workflow
Platform ToS	Official APIs only; per-platform access documentation; no scraping/evasion
Entrapment avoidance	Non-inducing prompts; written sanction per Module C case; supervisor sign-off; Legal Cell review workflow
Mobile device	MDM-managed devices; app-level encryption of cached data; remote wipe on device loss; no case data in device logs
Air-gap mode	Module B operable with WAN disabled; verified by firewall + packet capture
13. Deployment & Infrastructure
13.1 Production Topology
text
TN Police Data Centre (Primary)
├── GPU Node          → Ollama/vLLM (Model A, B, C)
├── App Node 1        → API gateway + Module A services
├── App Node 2        → Module B services
├── App Node 3        → Module C services + connectors
├── DB Node           → PostgreSQL 16 + pgvector (HA replica)
├── Cache Node        → Redis
├── Storage Node      → MinIO (evidence, exports, backups)
└── Monitor Node      → Prometheus, Grafana, Loki

District Edge Nodes (optional)
├── Module B air-gapped deployment (local PostgreSQL + LLM)
└── Syncs to primary over scheduled, encrypted, read-only delta

Mobile Access
├── MDM-managed devices
├── VPN or LAN-only access
└── Push notifications via local gateway (no case data in push payload)
13.2 Deployment Artifacts
docker-compose.yml (dev)

helm/ or ansible/ (prod)

Offline installer bundle: Docker images + model files + config pack + SHA-256 manifest

RUNBOOK.md: install, first-run, model update, backup/restore, audit export, incident response

SECURITY.md: threat model, hardening checklist

MODEL_CARD.md: per model release

13.3 Hardware Baseline
Component	Minimum	Recommended
GPU node	1× 12 GB VRAM (RTX 4070 / A4000), 32 GB RAM	1× 24 GB VRAM (RTX 4090 / L4), 64 GB RAM
App nodes	8 vCPU, 16 GB RAM each	16 vCPU, 32 GB RAM each
DB node	8 vCPU, 32 GB RAM, 500 GB SSD	16 vCPU, 64 GB RAM, 1 TB SSD + replica
Storage	2 TB	10 TB (RAID)
Mobile	Android 12+ / iOS 16+	Same
14. Non-Functional Requirements
Category	Requirement
Performance	Parse 100,000-row CDR in < 5 min; structured chat query < 5 s p95; Module A website capture < 30 s per site; Module C reply < 10 s p95
Reliability	Single-file/OCR-page failure does not halt batch; resumable long-running jobs; graceful degradation when enrichment feeds offline
Availability	99.5% during business hours (Module B); Module C connectors degrade gracefully on platform API errors
Usability	Tamil-first + English labels; plain language; large touch targets on mobile; non-technical officer usable after 2-hour training
Accessibility	WCAG 2.1 AA for web; screen-reader labels on mobile
Scalability	Horizontal scaling of app nodes; queue-based async jobs; DB read replicas
Maintainability	> 70% test coverage on intel-core; > 60% on module services; config-driven rules; documented ADRs
Portability	Docker-based deployment; no OS-specific code paths beyond desktop packaging
Observability	Structured JSON logs; Prometheus metrics; Grafana dashboards; audit chain integrity check
Backup/RTO/RPO	Daily full + hourly incremental; RTO 4 h, RPO 1 h for Module B; RTO 24 h, RPO 24 h for A/C
Localisation	UI strings in Tamil + English; all error messages localized; date/time in IST
15. Acceptance Criteria (Unified)
15.1 Module A
□ 1,000-row NCRP XLSX ingested in < 2 min; zero silent row drops
□ Extraction recall ≥ 0.90 on 200-complaint gold set
□ Every indicator traces to (complaint_id, span_start, span_end)
□ Every domain shows status label + source + timestamp
□ Screenshot + SHA-256 + final URL + timestamp for every reachable site; failure code for every unreachable one
□ All 16 payment red flags independently evaluable and human-confirmable
□ Score decomposes to per-flag reasons; weights editable via YAML/UI without redeploy
□ Classification cannot be finalized without human action; audit records reviewer + timestamp
□ Notice refuses to generate unless human_status = CONFIRMED
□ No outbound payment, no form submission, no credential entry (test-proven)
□ Monitor detects changes + raises alerts
□ Sandbox container has no host filesystem access except /out
15.2 Module B
□ 100,000-row CDR parsed in < 5 min; resumable after restart
□ SHA-256 on raw bytes before processing; folder read-only; test proves mtime/bytes unchanged
□ Every factual chat answer carries ≥ 1 citation resolving to a real row
□ 50/50 refusal on unanswerable test set; fabrication rate < 1%
□ Tamil, English, mixed-language answers verified by native speakers
□ Legal suggestions only on explicit request, marked advisory
□ Generated docs contain required metadata + disclaimer; regenerated docs are new versions
□ Output folder excluded from rescans
□ Audit append-only (DB trigger proof); admin export works
□ Zero outbound network calls during full session (packet capture)
□ Model version + SHA-256 recorded per chat and per document
□ App works with WAN disabled (air-gap mode)
□ Admin blocked from chat/parse/docgen at backend (403 logged)
□ IO blocked from audit export (403 logged)
□ Chat memory never carries across cases
□ Cross-case common-link detection finds shared phone/IMEI/account/IP and cites both sides
15.3 Module C
□ Policy engine blocks all 25 forbidden categories (25 tests)
□ Two live platforms demonstrate: receive → AI reply → record, end to end
□ Two e-commerce test sites with different layouts handled without hardcoded selectors
□ Adaptive conversation responds to unexpected new fact with context-appropriate follow-up
□ Every extracted indicator links to original message, labelled OBSERVED/CLAIMED/INFERRED
□ Cross-platform exact match demonstrated; fuzzy matches labelled weaker and require human acceptance
□ Investigator can pause, take over, stop, reject link — each logged
□ Raw messages immutable, stored separately from AI summaries
□ Evidence export includes SHA-256 manifest
□ Integration status matrix truthful; failures reported with reason
□ No message sent without first-contact approval; boundaries enforced server-side
□ Credentials encrypted in OS keyring/vault; never logged
□ AI modules import zero platform SDKs (static check)
□ Policy check runs before every outbound dispatch (test-proven)
□ Demo uses only test accounts and consenting participants
15.4 Cross-Cutting
□ Single sign-on across modules (local IAM)
□ Unified audit chain verifies across modules
□ Mobile app: pause/stop/takeover works; push alerts arrive; no direct LLM calls
□ Mobile app: MDM-compliant; remote wipe works
□ Web + mobile: Tamil + English labels; 2-hour training sufficient for SI/Constable
□ Egress firewall blocks all external traffic in air-gap mode; startup self-test fails if cloud reachable
□ All config packs versioned, signed, hot-reloadable
□ SBOM generated; no disallowed dependencies
16. Web Application Requirements
16.1 Surfaces
Route	Module	Users
/a/queue	A	SI, ASI, Inspector
/a/complaint/:id	A	SI, ASI, Inspector
/a/domain/:id	A	Analyst, Inspector
/a/verify/:snapshotId	A	Inspector
/a/notices	A	Inspector
/a/monitor	A	Analyst
/a/config	A	Admin
/b/cases	B	IO
/b/case/:id	B	IO
/b/case/:id/chat	B	IO
/b/case/:id/docs	B	IO
/b/admin/audit	B	Admin
/c/dashboard	C	IO, Supervisor
/c/case/:id	C	IO
/c/conversation/:id	C	IO
/c/profile/:handle	C	IO, Analyst
/c/connections	C	Admin
/c/policy	C	Supervisor, Legal Cell
/admin/users	All	Admin
/admin/rules	All	Admin
/admin/audit	All	Admin
16.2 Web UX Principles
Tamil-first labels with English subtitle; language toggle persists per user

Role-based landing page — each role sees only permitted routes

Human verification gates are visually prominent (colour + label + confirmation dialog)

AI output labelled everywhere: "AI recommendation — requires human verification"

Confidence and citations are expandable chips, not buried tooltips

No destructive action without confirmation (reject classification, delete case, stop engagement)

Audit banner on every page: user, role, session start, last action

17. Mobile Application Requirements
17.1 Platforms
React Native (Expo bare workflow) — iOS 16+, Android 12+

MDM-managed distribution (no public app store)

VPN or LAN-only connectivity

17.2 Feature Matrix (mobile)
Feature	A	B	C
View queue / case list	✅	✅	✅
View dossier / profile	✅	✅	✅
Chat (Module B)	—	✅	—
Voice input (Tamil/English, text-only upload)	—	✅	—
Push alerts	✅	✅	✅
Pause / stop / takeover	—	—	✅
Approve/reject link suggestion	—	—	✅
Add remarks	✅	✅	✅
E-sign generated doc	—	✅	—
Camera evidence capture (attach to case)	✅	✅	✅
Approve classification / generate notice	❌ (web only)	❌ (web only)	❌ (web only)
Connect new platform account	❌ (web only)	—	❌ (web only)
Start new engagement	❌	—	❌ (web only)
17.3 Mobile Security
MDM compliance check on launch

Device-bound token; token revoked on device loss

Local cache encrypted (SQLCipher / iOS Data Protection)

Remote wipe on admin command

No case data in push payload (IDs only)

No LLM SDK; thin client only

Certificate pinning for API calls

18. Configuration & Extensibility
Config	Format	Reload	Owner
Scoring weights	YAML	Hot	Admin
Red-flag rules	YAML	Hot	Admin
Fraud categories	YAML	Hot	Admin
Payment indicators	YAML	Hot	Admin
Blacklist sources	YAML	Hot	Admin
Indicator patterns	YAML	Hot	Admin
Forbidden actions	YAML	Hot	Supervisor + Legal Cell
Platform capabilities	YAML	Hot	Admin
Legal templates	DOCX + YAML	Hot	Legal Cell
Notice templates	DOCX + YAML	Hot	Legal Cell
Prompt templates	YAML	Hot	Admin
Model selection per module	YAML	Restart	Admin
All config changes versioned, signed, audited. Rollback supported.

19. Testing Strategy
Layer	Coverage	Tools
Unit	≥ 70% intel-core, ≥ 60% module services	pytest
Integration	Per-module API contracts	pytest + httpx
End-to-end	Critical flows per module	Playwright (web), Detox (mobile)
Security	Auth, RBAC, injection, sandbox escape, path traversal, secret leakage	OWASP ZAP baseline, custom tests
AI safety	Refusal (50-question set), fabrication rate, prompt injection, boundary enforcement	Custom test harness
Evidence integrity	Hash chain verify, tamper detection, folder immutability	Custom tests
Offline	Air-gap mode packet capture	tcpdump in CI
Performance	CDR 100k parse, chat p95, capture p95	locust
Mobile	Feature matrix, MDM compliance, remote wipe	Detox + MDM test harness
Release gate: all acceptance criteria in Section 15 pass + fabrications < 1% + zero outbound in air-gap + all 25 policy tests green.

20. Sprint Roadmap (Unified)
Team: ~10 (tech lead, 4 backend, 2 frontend, 1 mobile, 1 ML, 1 QA, 0.5 security, 0.5 domain SME)

Sprint	Weeks	Focus	Deliverable
S0	1–2	Programme setup, governance, legal grounding, stakeholder interviews (5 districts)	Signed authorization matrix, DPDP data-flow map, ToS compliance note
S1	3–4	intel-core scaffold, DB schema, auth + RBAC + audit chain, config pack loader	Core package v0.1 + tests
S2	5–6	Module A: NCRP ingest + extraction (regex + NLP)	Upload XLSX → indicator table
S3	7–8	Module A: correlation + domain intel + Playwright sandbox	Domain dossier with screenshot + status label
S4	9–10	Module A: payment extraction + scoring engine + classification	Risk % with per-flag reasons
S5	11–12	Module A: verification UI + notice generator + monitor	One-click 79(3)(b) draft + change alerts
S6	13–14	Module B: case CRUD + folder intake + SHA-256 + CDR parser	Case folder → parsed CDR
S7	15–16	Module B: IPDR + CAF + bank parsers + OCR	Multi-record parsing with reject table
S8	17–18	Module B: chat + citations + refusal + Tamil/English	Chat with row citations
S9	19–20	Module B: analysis + guidance + docgen	"Top contacts" + "Generate notice"
S10	21–22	Module C: policy engine + audit + connector framework	25 policy tests green + mock connector
S11	23–24	Module C: Telegram + WhatsApp connectors + conversation engine	Two live platforms end-to-end
S12	25–26	Module C: extraction + correlation + e-commerce DOM agent	Two e-commerce test sites + cross-platform match
S13	27–28	Module C: profiling + dashboard + investigator controls	Full control demo
S14	29–30	Module C: reports + export + connector stubs (truthful status)	Evidence-linked report + status matrix
S15	31–32	Mobile app: Module A triage + Module B chat + Module C dashboard/pause	Mobile MVP
S16	33–34	Cross-module integration: shared indicators, unified audit, unified dashboard	Integrated demo
S17	35–36	Hardening: security, performance, air-gap, offline bundle, RUNBOOK	Release candidate
S18	37–38	Pilot in 2 districts + training + feedback incorporation	Pilot report
S19	39–40	Final hardening + handover (source + installer + model bundle + SHA-256 manifest + SOP)	Production release
21. Risks & Mitigations
Risk	Module	Mitigation
Platform ToS violation / account ban	C	Official APIs only; rate limits; documented permissions; no scraping
Legal challenge (entrapment)	C	Written sanction per case; non-inducing prompts; supervisor sign-off; Legal Cell review
LLM hallucinates numbers	B	SQL-first for calculations; numeric-token validator; refusal tests
Tamil quality insufficient	B, C	Model comparison + IndicTrans2 + native-speaker eval; fallback to English with officer consent
Sandbox escape (crawler)	A	Docker hardening, seccomp, no host mounts, network egress restricted, read-only rootfs
Malicious content in sandbox	A, C	Auto-quarantine, no inline display, supervisor flag, evidence preservation
Credential leakage	C	OS keyring / vault; rotation; never logged; secret scanning in CI
Over-linking accounts	C	Human accept/reject; fuzzy labelled weaker; never conclude identity from shared indicator
Bank layout drift	B	Adapter registry; unknown-layout rejection with sample row for manual mapping
Model too big for server	All	Publish min hardware spec; Q4 quantized 7B; CPU fallback with warning
Cross-case leakage	B	Explicit link table; memory keyed by case_id; never carry across cases
Egress firewall misconfiguration	All	Startup self-test; packet-capture in CI; air-gap mode verified
Mobile device loss	All	MDM remote wipe; encrypted cache; device-bound tokens
Config drift	All	Signed config packs; version recorded per evaluation; rollback
Evidence tampering	All	Hash chain; DB trigger; tamper verification in export
22. Team & Roles
Role	Count	Responsibility
Tech Lead / Architect	1	Architecture, ADRs, code review, cross-module consistency
Backend Engineer (Python)	4	intel-core, Module A, Module B, Module C services
Frontend Engineer (React)	2	Web app (all modules + admin)
Mobile Engineer (React Native)	1	iOS + Android app
AI/ML Engineer	1	Local LLM, extraction, Tamil support, refusal/fabrication evaluation
QA Engineer	1	Test strategy, E2E, security, AI safety
Security & Compliance	0.5	Threat model, hardening, DPDP/CERT-In alignment
Domain SME (Police Officer)	0.5–1	Workflow validation, gold-set labeling, Tamil terminology
DevOps / Packaging	0.5	Docker, Helm/Ansible, offline bundle, RUNBOOK
Legal Cell Liaison	0.25	Templates, policy boundaries, sanction workflow
23. Deliverables & Handover
Source code (all modules) in version-controlled repos

docker-compose.yml (dev) + Helm charts / Ansible playbooks (prod)

Offline installer bundle: Docker images + model files + config pack + SHA-256 manifest

Mobile app builds (iOS IPA + Android APK) for MDM distribution

RUNBOOK.md — install, first-run, model update, backup/restore, audit export, incident response

SECURITY.md — threat model, hardening checklist, DPDP/CERT-In mapping

MODEL_CARD.md — per model release (base model, version, licence, adaptation, languages, intended use, limitations, min hardware)

EVALUATION_REPORT.md — accuracy vs known records, Tamil/English/mixed quality, refusal rate, fabrication rate

CONNECTORS.md — per-platform status, permissions, access requirements (truthful)

POLICY_RULES.md — forbidden-action catalogue + boundary config guide

TEST_REPORT.md — acceptance criteria evidence

Training materials (Tamil + English) per role

SOPs for CCW, IO, Admin, Legal Cell, IT

24. Glossary
Term	Meaning
NCRP	National Cyber Crime Reporting Portal
CCW	Cyber Crime Wing, Tamil Nadu Police
IO	Investigating Officer
SI / ASI	Sub-Inspector / Assistant Sub-Inspector
CDR	Call Detail Record
IPDR	IP Detail Record
CAF	Customer Application Form
UPI	Unified Payments Interface
VPA	Virtual Payment Address
VDA	Virtual Digital Asset
79(3)(b)	IT Act section for takedown/blocking notices
DPDP	Digital Personal Data Protection Act 2023
BSA	Bharatiya Sakshya Adhiniyam 2023
BNSS	Bharatiya Nagarik Suraksha Sanhita 2023
CERT-In	Indian Computer Emergency Response Team
MDM	Mobile Device Management
RAG	Retrieval-Augmented Generation
pgvector	PostgreSQL vector extension
SBOM	Software Bill of Materials
ADR	Architecture Decision Record
Air-gap	Network-isolated deployment with no WAN connectivity
25. Antigravity Task Plan (Execution Guide)
Feed this document to Antigravity as the single source of truth. Use the following task breakdown to drive execution. Each task is independently committable.

25.1 Antigravity Bootstrap Preamble (paste first)
text
You are building TN-CIP (Tamil Nadu Police Cyber Intelligence Platform) — a unified, on-premise, AI-powered platform with three modules (A: Patrol, B: CoWork, C: Sentinel) for Tamil Nadu Police Cyber Crime Wing.

The attached requirement document (TN-CIP-SRS-001 v1.0) is the single source of truth. Section 3 (Non-Negotiable Constraints) is a HARD GATE — reject any implementation that violates it. Section 15 (Acceptance Criteria) is the definition of done.

Tech stack: FastAPI (Python 3.11), PostgreSQL 16 + pgvector, Redis + Celery, Ollama/vLLM (local LLM), React 18 + Vite + TypeScript + Tailwind (web), React Native Expo bare workflow (mobile), Playwright in Docker sandbox, MinIO, Docker Compose.

Rules:
1. No external cloud AI/LLM calls. No SaaS. No telemetry.
2. Every AI output is decision support, labelled as such.
3. Human-in-the-loop is enforced at backend.
4. Evidence integrity: SHA-256 at read/capture; append-only hash-chained audit.
5. Explainability: every score decomposes; every answer cites.
6. No fabrication: refusal when data absent.
7. Config-driven: rules, weights, categories, templates — YAML/DB.
8. Role separation at backend.
9. Tamil-first UI with English labels.

Work sprint-by-sprint per Section 20. After each sprint, run the acceptance tests in Section 15 relevant to that sprint, show test output, and stop for review. Do not skip tests. Do not use placeholders — every file complete, every function implemented, every path explicit.

Start with S1: intel-core scaffold + DB schema + auth/RBAC/audit chain + config pack loader. Confirm you understand Section 3 before writing code.
25.2 Task Breakdown (per sprint)
Sprint	Task IDs	Antigravity prompt hint
S0	T0.1–T0.4	Stakeholder interview templates; legal authorization matrix; DPDP data-flow diagram; ToS compliance note per platform
S1	T1.1–T1.8	intel-core package scaffold; PostgreSQL + pgvector via Docker Compose; Alembic migrations for intel.*; auth + RBAC middleware; audit hash chain + DB trigger; config pack loader + validator; pytest smoke
S2	T2.1–T2.6	NCRP XLSX/CSV ingest endpoint; extraction layer 1 (regex); extraction layer 2 (spaCy + EntityRuler); merge/dedupe with span tracking; import summary + reject table; gold-set test harness
S3	T3.1–T3.8	Correlation engine (exact/normalize/fuzzy/blacklist); domain intel collectors (RDAP/DNS/ASN/TLS/crt.sh); Playwright Docker sandbox worker; screenshot + hash + redirect chain; failure codes; status label computation; dossier API; dossier UI
S4	T4.1–T4.7	Payment extraction (DOM + text + QR decode); 16 red-flag rules; payment scoring YAML; website scoring YAML; score computation + decomposition; classification hybrid (rules + pgvector + LLM); score/classification UI
S5	T5.1–T5.7	Verification UI (accept/reject/modify/remarks/evidence); notice template engine (DOCX + PDF); notice refusal gate; monitor scheduler; change detection; alert feed; CSV/XLSX export
S6	T6.1–T6.6	Case CRUD + folder binding; SHA-256 at read; read-only folder enforcement; file inventory; record-type detection; CDR parser (header auto-detect, operator variants, chunked, reject table)
S7	T7.1–T7.6	IPDR parser; CAF parser (CSV/XLSX/text PDF); bank statement parsers (HDFC, SBI, ICICI, Axis, Kotak, PNB, BoB); OCR pipeline (page-by-page, confidence, flags); import summary UI; reject table UI
S8	T8.1–T8.7	Chat endpoint + intent classify; retrieval (SQL + pgvector); system prompt + refusal guard; numeric-token validator; citation validator; language renderer (Tamil/English/mixed); 50-question refusal test suite
S9	T9.1–T9.6	Analysis modules (profile, frequency, correlation, patterns); guidance ("what next?"); legal guidance (explicit only, advisory); case summary; docgen (template, populate, ask missing, PDF/DOCX/TXT); versioning + output folder exclusion
S10	T10.1–T10.6	Policy engine (25 tests); audit integration for Module C; connector Protocol + mock; case sanction workflow; boundary config; inbound quarantine
S11	T11.1–T11.6	Telegram connector; WhatsApp Cloud API connector; conversation engine v1 (context, adaptive, escalation); boundary prompt; 12-turn adaptation test; evidence store (immutable raw, SHA-256)
S12	T12.1–T12.6	Information Extraction Agent; Correlation Agent (exact/fuzzy/semantic); cross-platform match UI; e-commerce Playwright + LLM DOM agent; two mock e-commerce test sites; UNSUPPORTED_INTERFACE handling
S13	T13.1–T13.6	Profiling agent; profile schema + UI; investigator controls (pause/takeover/stop/approve/reject link/edit extraction); dashboard; alerts; audit integration
S14	T14.1–T14.6	PDF report generator; CSV/XLSX export; evidence bundle with SHA-256 manifest; connector stubs for Messenger/Instagram/X with truthful status; status matrix UI; demo rehearsal script
S15	T15.1–T15.6	React Native scaffold + MDM hooks; Module A triage screens; Module B chat + voice input; Module C dashboard + pause/stop/takeover; push notifications (IDs only); offline cache + remote wipe
S16	T16.1–T16.6	Cross-module indicator publish/subscribe; unified audit chain verify; unified HQ dashboard; cross-module flows (A→C, C→A, A/C→B, B→A); integration tests; end-to-end demo
S17	T17.1–T17.6	Security hardening (OWASP ZAP baseline, secret scan, SBOM); performance tuning; air-gap mode verification (packet capture); offline bundle build; RUNBOOK + SECURITY + MODEL_CARD; release candidate
S18	T18.1–T18.4	Pilot deployment in 2 districts; officer training; feedback incorporation; pilot report
S19	T19.1–T19.5	Final hardening; handover package (source + installer + model bundle + SHA-256 manifest + SOPs); production release
25.3 Antigravity Execution Rules
One sprint = one branch = one PR. Merge only after acceptance tests pass.

Tests before implementation for every task with an acceptance criterion.

No placeholders. Every file complete. Every function implemented. Every path explicit.

Stop after each sprint and show: test output, acceptance criteria checklist, any deviations.

If a constraint conflict is discovered, stop and escalate — do not silently work around Section 3.

Config changes are PRs to tnp-rules/ with signature + version bump.

Model changes are PRs with model card + evaluation report + SHA-256.

26. Approval & Sign-Off
Role	Name	Signature	Date
DGP / ADGP (Cyber)			
SP / DCP (Cyber Wing)			
Legal Cell Head			
IT / Admin Head			
Tech Lead			
Security & Compliance			
End of TN-CIP-SRS-001 v1.0

Antigravity note: This document is intentionally verbose and prescriptive. Do not summarise it. Do not skip Section 3. Do not skip Section 15. When in doubt, prefer the stricter interpretation. The system will be audited by courts, by CERT-In, and by the public — build it accordingly.

