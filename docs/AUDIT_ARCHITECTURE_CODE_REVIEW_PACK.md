# TN-CIIP — Internal & External Audit, Architecture Review & Code Review Pack

**Platform:** Tamil Nadu Cybercrime Intelligence & Investigation Platform (TN-CIIP)  
**Scope:** Unified Master Platform covering P1 Cyber Patrolling (`Zone A`), P2 AI Investigation & CoWork (`Zone B`), P3 Controlled Engagement (`Zone C`), Money Trail Intelligence (`M4 / FR-FIN`), 5-View Investigation Workbench, Custody & Forensics, Legal/Governance (`P7`), and 12-Category Help & Learning Centre.  
**Verification Baseline:** `80 passed / 0 failed` (`pytest -v`), `181` FastAPI OpenAPI endpoints, `70` SQLAlchemy ORM tables, `16` SPA routes (`0` broken links), `4` append-only DB triggers, `20` default-OFF feature flags.

---

## 1. Executive Architecture & Trust Boundaries

| Trust Zone | Module(s) | Deployment Profile | Network Posture | Key Hard Controls |
| :--- | :--- | :--- | :--- | :--- |
| **Zone A (Controlled Egress)** | `P1 Cyber Patrolling` (`/patrol`), `Indicator Registry` (`/search`), `Kaval Ops Suite` (`/kaval-ops`) | `CENTRAL` | Passive-only, SSRF-blocked (`10/8`, `127/8`, `169.254/16`, `172.16/12`, `192.168/16`) | Mandatory Human-in-the-Loop (HITL) gate before Section 79(3)(b) IT Act draft notice; zero credential/CAPTCHA bypass; zero live payment |
| **Zone B (Air-Gapped Loopback)** | `P2 AI Investigation & CoWork` (`/investigate`), `Money Trail Intelligence` (`/financial`), `5-View Workbench & Custody` (`/workbench`), `Stations & Case Registry` (`/stations`) | `STATION_OFFLINE` | `127.0.0.1` loopback only (`ENABLE_P2_ONLINE_DEMO = true` reversible flag highlighted for demo review only) | Zero cloud LLM (`NC-1`), read-only original evidence + SHA-256, `Decimal`-only financial math, Admin `HTTP 403` isolation (`NC-13`), case-isolated chat & memory notes |
| **Zone C (Isolated Sandbox)** | `P3 Interactive Honeypots` (`/honeypot`) | `CENTRAL` / Isolated Sandbox | Synthetic local mock sites only (real connectors disabled by default) | 25 hard policy-block rules (OTP/password/UPI PIN/impersonation/entrapment), instant kill-switch (`<5s`), append-only `honeypot_raw_messages` DB trigger |
| **Core & Governance** | `Command Dashboard` (`/`), `M4 Case Intel` (`/m4`), `Directory` (`/directory`), `Messages` (`/messages`), `Legal/Forensics/Citizen` (`/governance`), `Audit Chain & Admin` (`/admin`), `Help Centre` (`/help`) | `CENTRAL` / `MOBILE` (IDs-only alerts) | Role-scoped & station-scoped RBAC | Append-only SHA-256 hash-chained `core_audit_log`, `core_custody_transfers`, `core_case_dated_notes`; 2-person approval on holds & forms; zero real human names (Tamil flower names only) |

---

## 2. Gokul TN Police Repo (`tn-police-hackathon-2026`) Parity Matrix

All Track 1 (`01-cybercrime-investigation`), Track 2 (`02-cyber-patrolling`), and Track 3 (`03-cyber-honeypots`) capabilities are natively integrated into TN-CIIP's primary modules (not isolated as dead pages):

| Track & Feature | Source Spec Ref | TN-CIIP Live UI Location | TN-CIIP Live API Endpoint(s) | Automated Test Coverage |
| :--- | :--- | :--- | :--- | :--- |
| **T1 · Read-Only Folder Scan, SHA-256 & Rejected Rows** | FR-3.1–3.5, FR-5.6 | `/investigate?tab=chat` | `POST /api/b/cases/{id}/scan`, `/parse`, `GET /rejects` | `test_tnciip_suite.py`, `test_non_blockers.py` |
| **T1 · Local Offline OCR Trigger** | FR-6.1–6.5 | `/investigate?tab=chat` (`OCR` button) | `POST /api/b/cases/{id}/ocr/{file_id}` | `test_tnciip_suite.py` |
| **T1 · Bilingual EN/TA Grounded Chat + Citation Inspector + Refusal** | FR-7.1–7.5 | `/investigate?tab=chat` | `POST /api/b/cases/{id}/chat` | `test_tnciip_suite.py`, `test_money_trail_phases.py` |
| **T1 · CDR↔Bank Temporal Correlation (`±15m/±30m/±60m`) + FR-8.6 Banner** | FR-8.1–8.6 | `/investigate?tab=analytics` | `GET /api/b/cases/{id}/correlation?window_mins=` | `test_gokul_p1_p2_parity.py` |
| **T1 · Investigation Next Steps + Case Memory Notes (`LEAD/VERIFIED/GAP`)** | FR-9.1–9.3, FR-11.2 | `/investigate?tab=cowork` | `GET /api/b/cases/{id}/cowork`, `POST /cowork/notes` | `test_gokul_p1_p2_parity.py` |
| **T1 · On-Demand Legal Provisions (Hidden by Default)** | FR-10.1–10.2 | `/investigate?tab=cowork` | `GET /api/b/cases/{id}/cowork?include_legal=true` | `test_gokul_p1_p2_parity.py` |
| **T1 · Cross-Case Common Entity Banner & Inspector** | FR-2.4 | `/investigate` banner + `?tab=links` | `GET /api/b/common-links` | `test_tnciip_suite.py` |
| **T1 · BNSS §94 Telecom & §94/106 Bank Requisition Drafts** | FR-12.1–12.6 | `/investigate?tab=docs` | `POST /api/b/cases/{id}/docgen` (`BNSS_94_TELECOM`, `BNSS_94_106_BANK`) | `test_gokul_p1_p2_parity.py` |
| **T1 · Backend RBAC `403 Forbidden` (Admin Blocked on P2)** | FR-1.3, NC-13 | `/investigate` | All `/api/b/*` routes | `test_tnciip_suite.py`, `test_gokul_p1_p2_parity.py` |
| **T2 · NCRP CSV/XLSX Intake + Demo Template Download** | Cap (a) | `/patrol?tab=import` | `POST /api/a/imports`, `GET /api/a/imports/template` | `test_tnciip_suite.py`, `test_gokul_p1_p2_parity.py` |
| **T2 · 6-Agent Cyber Patrol Pipeline Runner** | Sec 2.3 | `/patrol?tab=patrol` | `POST /api/a/patrol/run` | `test_gokul_p1_p2_parity.py` |
| **T2 · Configurable Scoring Rules (Website + 16 Payment) & Thresholds** | Cap (h)–(j) | `/patrol?tab=rules` | `GET /api/a/rules`, `PUT /api/a/rules` | `test_gokul_p1_p2_parity.py` |
| **T2 · HITL Verification Gate & Section 79(3)(b) Draft Notice** | Cap (l), (o) | `/patrol?tab=queue`, `?tab=notices` | `POST /api/a/domains/{id}/verify`, `/notices/generate` | `test_tnciip_suite.py` |
| **T2 · Infrastructure Graph, Monitoring Alerts & CSV/XLSX Export** | Cap (m), (p) | `/patrol?tab=graph`, `?tab=alerts` | `GET /api/a/graph`, `POST /api/a/monitor/run`, `GET /api/a/export` | `test_tnciip_suite.py` |
| **T3 · 25-Rule Policy Guard, Kill-Switch, Mock Sites & Correlation** | P3 Guardrails | `/honeypot`, `/kaval-ops` | `/api/c/policy/check`, `/api/c/conversations/*`, `/api/c/correlations` | `test_tnciip_suite.py` (25 parametrized tests) |

---

## 3. Audit-Ready Navigation & Route Integrity (`16/16` Active Routes)

| Sidebar Group | Menu Label | Tag | Route | Zone / Access Control |
| :--- | :--- | :--- | :--- | :--- |
| **Command Centre** | Command Dashboard | `CMD` | `/` | All authenticated roles |
| **Command Centre** | M4 Case Intelligence | `M4·S9` | `/m4` | All authenticated roles |
| **Intelligence (P1)** | P1 Cyber Patrolling | `ZONE-A` | `/patrol` | Non-Admin roles (`queue`, `patrol`, `import`, `indicators`, `graph`, `notices`, `rules`, `alerts`) |
| **Intelligence (P1)** | Indicator Registry (IOC) | `IOC` | `/search` | Non-Admin roles |
| **Intelligence (P1)** | Kaval Ops Suite | `T1–T3` | `/kaval-ops` | All authenticated roles (Unified Track 1–3 scorecard & demo tools) |
| **Investigations (P2)** | Stations & Case Registry | `§32` | `/stations` | Station-scoped + State-wide supervisors |
| **Investigations (P2)** | Money Trail Intelligence | `FR-FIN` | `/financial` | Station-scoped + Financial Workbench (Intake, Bank, Telecom, Crypto, AI, 21-Sec Report) |
| **Investigations (P2)** | 5-View Workbench & Custody | `P2-WB` | `/workbench` | Station-scoped + Seized Device Custody & Signed Packages |
| **Investigations (P2)** | P2 AI Investigation & CoWork | `ZONE-B` | `/investigate` | `INVESTIGATING_OFFICER` only (`HTTP 403` for Admin/others) |
| **Controlled Engagement (P3)** | P3 Interactive Honeypots | `ZONE-C` | `/honeypot` | IO / Supervisor / Legal Cell (Admin & Patrol Analyst excluded) |
| **Collaboration** | Police & Nodal Directory | `DIR` | `/directory` | All authenticated roles |
| **Collaboration** | Internal Messages | `MSG` | `/messages` | All authenticated roles |
| **Collaboration** | Legal, Forensics & Citizen | `GOV` | `/governance` | Role-gated Legal/Forensic consults, AI validation, Citizen triage |
| **Reports & Governance** | Audit Chain & Admin | `AUDIT` | `/admin` | `ADMIN`, `SUPERVISOR`, `LEGAL_CELL` |
| **Reports & Governance** | Public Citizen Portal | `PUBLIC` | `/about` | Public / All roles |
| **Top-Right Header** | Help & Learning Centre | `HELP` | `/help` | Immediately LEFT of User Profile icon; 12 visual categories + CMS |

---

## 4. Security, Legal & Code Review Checklist (Core & External Reviewers)

| Control Area | Requirement | Implementation Verification | Status |
| :--- | :--- | :--- | :--- |
| **Zero Cloud LLM (`NC-1`)** | No OpenAI/Anthropic/Gemini/Vertex SDKs or outbound LLM hosts | `llm_gateway.py` rejects non-loopback URLs; `test_health_and_nc1_cloud_block` & `test_t0_5_no_bank_telecom_exchange_or_messaging_sdk_imports` enforce statically | PASS |
| **Zero Auto-Dispatch (`H2`)** | No automated bank freeze, telecom request, or email dispatch | All notices (`§79(3)(b)`, `BNSS §94/106`, hold drafts) generate watermarked drafts only; zero SMTP/SMS/banking client libraries | PASS |
| **Deterministic Financial Math** | Zero LLM arithmetic; no double counting across layers | Python `Decimal` + SQL aggregation in `financial_intake.py` & `hold_recovery.py`; verified across L1–L6 reconciliation tests | PASS |
| **Append-Only Immutability** | Audit logs, honeypot raw messages, custody transfers & case notes cannot be altered | 4 SQLite/Postgres `BEFORE UPDATE / BEFORE DELETE` triggers raising `IMMUTABLE` errors (`test_audit_immutability_trigger_and_chain`, `test_custody_devices_immutability_and_signed_package`) | PASS |
| **Prompt Injection Defense** | Untrusted case data isolated from instructions | `prompt_guard.py` wraps untrusted content in `<<<UNTRUSTED_DATA>>>` and blocks override/exfiltration attempts (`test_prompt_guard_and_p2_chat_block`) | PASS |
| **Feature Flag Safety** | High-risk capabilities default OFF; public chain & cloud AI hard-locked OFF | `flags.py` defines 20 default-OFF flags; `CRYPTO_PUBLIC_CHAIN`, `CLOUD_MODEL`, `EXTERNAL_CLOUD_LLM` return `403` on enable attempts | PASS |
| **Reversible Online Demo Guard** | P2 online demo clearly flagged and reversible in one constant | `ENABLE_P2_ONLINE_DEMO = true` in `apps/web/src/lib/api.ts` displays high-visibility amber/crimson banner in `InvestigatePage.tsx`; flip to `false` for production air-gap | PASS |
| **Privacy & Synthetic Data** | Zero real human names or live victim PII in repo | All demo accounts, officers, and fixtures use 11 Tamil flower names (`SI Malligai`, `Insp. Kurinji`, `DSP Vaagai`, etc.) | PASS |

---

## 5. Verification Commands for Independent Reviewers

```bash
# 1. Backend automated test suite (80 tests across 10 test modules)
cd services/api && python3 -m pytest -v

# 2. Live OpenAPI & ORM schema inventory
cd services/api && python3 -c "from app.main import app; from app.core.db import Base; print('OPENAPI_PATHS:', len(app.openapi()['paths']), 'ORM_TABLES:', len(Base.metadata.tables))"

# 3. Frontend strict TypeScript check + Static Demo & Local production builds
cd apps/web && npm run typecheck && VITE_BASE_PATH=/tnpolice-cybercrime-master/ VITE_STATIC_DEMO=true npm run build && npm run build
```
