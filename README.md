# Tamil Nadu Police — Cybercrime Intelligence & Investigation Platform (TN-CIIP)

> **Unified Enterprise Demonstration Platform** combining **Cyber Patrolling (P1)**, **Air-Gapped Investigation CoWork (P2)**, **Controlled Interactive Honeypots (P3)**, **Case Intelligence & Financial Flow (M4 / FR-FIN)**, **Standardised TN Police Station Model (§32–§33)**, **Governance & Public Portal (P7)**, and **Kaval Unified Operations Suite (Tracks 1–3)**.

> **Demo & Compliance Notice:** Version 1 operates exclusively on **Tamil Nadu (`state_code = "TN"`)** with **synthetic demonstration data**. Zero external cloud LLM APIs (`NC-1`), zero SaaS telemetry (`NC-2`), zero fabricated official police contacts/statistics (`NC-8`), and mandatory human-in-the-loop (HITL) officer verification before notices or approvals.

- **Live Static Preview (GitHub Pages):** https://kirubai6006.github.io/tnpolice-cybercrime-master/
- **Repository:** https://github.com/kirubAI6006/tnpolice-cybercrime-master.git
- **Audit, Architecture & Code Review Pack:** [docs/AUDIT_ARCHITECTURE_CODE_REVIEW_PACK.md](docs/AUDIT_ARCHITECTURE_CODE_REVIEW_PACK.md)
- **Automated Verification:** **80/80** backend pytest tests passing (`18.07s`), **0** TypeScript errors, **0** broken SPA links (`16` routes), **181** FastAPI endpoints, **70** ORM tables, **4** DB-level append-only immutability triggers.

---

## 1. End-to-End Platform Architecture & Flow Diagrams

### 1.1 Logical Architecture & Trust Zones (`CENTRAL`, `STATION_OFFLINE`, `MOBILE`)

```mermaid
flowchart TB
    subgraph Surfaces["Client Surfaces (React 19 + TypeScript + Vite PWA)"]
        WEB["Web Command Console\n15 Lazy Routes · Grouped Sidebar w/ Tags & Counts"]
        MOB["Mobile Companion (PWA)\nIDs-Only Alerts · Kill-Switch < 5s · P2 Blocked"]
        PUB["Public Citizen Portal (/about)\nIntake + Opaque Tracker + Approved Advisories"]
    end

    subgraph Shared["Shared Coordination Layer (FastAPI /api/core/*)"]
        AUTH["Auth / JWT / 30m Lock\nMFA Step-Up Stub · RBAC"]
        STN["Station Model (§32)\nImmutable station_id · TPL-TN-CCPS"]
        OPS["Ops & Forms (Phase 2)\nTasks/SLA · Inbox · 13 Versioned Forms"]
        WB["Workbench (Phase 3)\nKB · 6-Tag Claims · 5-View Map"]
        FIN["Financial Ops (FR-FIN)\nDecimal Ledger · Freeze · Grievances"]
        GOV["Governance (Phase 7)\nConsults · Auto-Validator · Advisories"]
        AUD["Append-Only Hash-Chained Audit\nBEFORE UPDATE/DELETE Triggers"]
    end

    subgraph ZoneA["Trust Zone A — P1 Patrol (/api/a/*)"]
        P1["NCRP Import · Column Mapping\nIOC Extract · SSRF Guard · HITL 2-Person Gate\nSec 79(3)(b) PDF/DOCX"]
    end

    subgraph ZoneB["Trust Zone B — P2 Offline (/api/b/*)"]
        P2["LOOPBACK 127.0.0.1 ONLY\nRead-Only Folder SHA-256 · CDR/IPDR/CAF/Bank\nCited EN/TA Chat · DocGen"]
    end

    subgraph ZoneC["Trust Zone C — P3 Honeypots (/api/c/*)"]
        P3["25/25 Policy Guard · Immutable Raw Msgs\nStore A/B DOM Agent · Kill-Switch < 5s"]
    end

    WEB --> AUTH
    MOB -->|"IDs-only /api/mb/*"| AUTH
    PUB -->|"/api/public/* (isolated)"| GOV
    AUTH --> STN & OPS & WB & FIN & GOV & AUD
    AUTH --> ZoneA
    AUTH -->|"127.0.0.1 + Non-Mobile ONLY"| ZoneB
    AUTH --> ZoneC
```

### 1.2 Standardised 12-Stage Investigation Lifecycle (§32.4)

```mermaid
flowchart LR
    S1["1. Intelligence /\nComplaint"] --> S2["2. Verification\n(HITL)"] --> S3["3. Registration /\nLinking (No Auto-Merge)"] --> S4["4. Assignment\n(station_id)"]
    S4 --> S5["5. Evidence\nCollection (SHA-256)"] --> S6["6. Evidence\nAnalysis (5-View)"] --> S7["7. Financial Trail\n(Exact Decimal)"] --> S8["8. Investigation\nActions (Drafts)"]
    S8 --> S9["9. Legal Review\n(Cited Opinion)"] --> S10["10. Report Prep\n(Auto-Validate)"] --> S11["11. Supervisory\nApproval (2-Person)"] --> S12["12. Closure &\nRedacted Archive"]
```

---

## 2. Who Is Who — Complete User & Stakeholder Guide

All **11 synthetic demo accounts** share password `ChangeMe-Demo-2026`. Use the **Top-Right Profile Switcher** (or categorised Login Screen) to switch live between users and inspect which modules are **Permitted (`✓`)** vs **Restricted (`403`)**.

| Category | Email / ID | Display Name & Badge | Role | Station Scope | What They Do (Permitted) | Explicitly Restricted (`403`) |
|---|---|---|---|---|---|---|
| **Patrol & Intel** | `patrol@demo.local` | SI Malligai (`TN-CCW-1042`) | `PATROL_ANALYST` | `SYN-TN-CHN-01` | P1 NCRP import, CSV mapping preview, IOC extraction, triage, advisory drafts, citizen triage | P2 air-gap evidence, P3 honeypot ops, Admin config |
| **Investigation (Station)** | `chn.io@demo.local` | SI Mullai (`SYN-CHN-101`) | `INVESTIGATING_OFFICER` | `SYN-TN-CHN-01` | Chennai cases/forms/tasks, 5-view Workbench, Financial Trail, duplicate checks, BNSS drafts | Madurai cases (`403`), Legal answers (`403`), Admin |
| **Investigation (Station)** | `mdu.io@demo.local` | SI Marutham (`SYN-MDU-201`) | `INVESTIGATING_OFFICER` | `SYN-TN-MDU-01` | Madurai cases/forms/tasks, 5-view Workbench, Financial Trail | Chennai cases (`403`), Legal answers (`403`), Admin |
| **Investigation (Station)** | `io.kurinji@demo.local` | Insp. Kurinji (`TN-CCW-4418`) | `INVESTIGATING_OFFICER` | `SYN-TN-CHN-01` | Full P2 offline workspace, P3 honeypot, BNSS §94/106 builder, Kaval Ops | Madurai cases (`403`), Admin feature flags |
| **Supervisory & Command** | `chn.sup@demo.local` | DSP Vaagai (`SYN-CHN-SUP`) | `SUPERVISOR` | `SYN-TN-CHN-01` | Approve CHN forms (2-person), escalate SLA, confirm P1 domains | Madurai cases (`403`), Admin feature flags |
| **Supervisory & Command** | `supervisor@demo.local` | DSP Karthigai (`TN-CCW-0091`) | `SUPERVISOR` | `CHN + MDU` | Multi-station approve, P3 kill-switch, publish advisories, audit review | Station provisioning (Admin only) |
| **Honeypot & Profiling** | `io@demo.local` | Insp. Kanagambaram (`TN-CCW-2081`) | `INVESTIGATING_OFFICER` | `SYN-TN-CHN-01` | P3 conversations, Store A/B inspection, Persona Simulator, P2 CoWork | MDU cases (`403`), self-approval (`403`) |
| **Legal & Audit** | `legal@demo.local` | Adv. Thamarai (`TN-LEG-0014`) | `LEGAL_CELL` | `STATE_WIDE_VIEW` | Answer legal consultations w/ citations, KB publish, form/advisory approve | P3 kill-switch, station provisioning |
| **Legal & Audit** | `auditor@demo.local` | Auditor Sembaruthi (`TN-AUD-0007`) | `AUDITOR` | `AUDIT_SCOPE` | Read-only audit chain, metrics, KB & compliance scorecard | Any write/edit (`403`), raw P2 evidence (`403`) |
| **System Admin** | `admin@demo.local` | Admin Magizham (`TN-IT-0001`) | `ADMIN` | `CONFIG_ONLY` | Provision TN stations, publish templates, toggle approval-gated flags, audit export | Case content (`403`), P2 evidence (`403`), P1/P3 ops |
| **System Admin** | `admin.senbagam@demo.local` | DSP Senbagam (`TN-CCW-1092`) | `ADMIN` | `CONFIG_ONLY` | Audit export, PII anonymiser JSONL export, template & flag management | Case content (`403`), P2 chat/parse (`403`) |

### Audience Guide (How to Explore by Role)
- **Government Cybercrime Leadership / DSP / SP:** Start at **Command Overview (`/`)** → check **RAG Category Table**, **Station Metrics (`/stations?tab=metrics`)**, **M4 Case Intel (`/m4`)**, and **Audit Scorecard (`/kaval-ops?tab=audit-matrix`)**.
- **Investigating Officers (Station Level):** Open **Stations (`/stations?tab=cases`)** → **Workbench (`/workbench`)** → **Financial Trail (`/financial`)** → **Investigate P2 (`/investigate`)** → **BNSS §94/106 Drafts (`/kaval-ops?tab=bnss`)**.
- **Cyber Patrolling Analysts:** Open **Patrol P1 (`/patrol`)** → **6-Agent Pipeline & Scoring Rules (`/kaval-ops?tab=patrol`)** → **Citizen Triage (`/governance?tab=citizen`)**.
- **Internal / External Architects & Security Auditors:** Review **Audit Scorecard**, toggle **Admin Feature Flags (`/admin`)**, inspect **Trust Zone Isolation**, and switch between `chn.io`, `mdu.io`, `chn.sup`, `auditor`, and `admin` via top-right switcher to verify real `403` enforcement.
- **Citizens (Public):** Visit **Public Portal (`/about`)** — submit unverified notice, track opaque code (`TN-SUB-2026-DEMO01`), read approved advisories. Zero internal police data exposed.

---

## 3. Cybercrime Categories & RAG Screen Mapping

| Category | RAG Color | Primary Screen | Secondary Screen | Legal Mapping Status |
|---|---|---|---|---|
| **Banking / KYC Phishing** | **RED (Critical)** | `/patrol` (P1 Patrol) | `/workbench?tab=matrix` | Requires legal review |
| **UPI / Financial Mule Fraud** | **RED (Critical)** | `/financial` & `/m4` | `/workbench?tab=money` | Requires legal review |
| **E-Commerce Prepaid Fraud** | **AMBER (Watch)** | `/honeypot` (P3) | `/stations?tab=cases` | Requires legal review |
| **Part-Time Task / Crypto Scam** | **AMBER (Watch)** | `/patrol` (P1 Patrol) | `/workbench?tab=graph` | Requires legal review |
| **Telecom / CDR Analysis** | **AMBER (Watch)** | `/investigate` (P2 Air-Gap) | `/workbench?tab=matrix` | Requires legal review |
| **Public Safety Advisories** | **GREEN (Controlled)** | `/governance?tab=citizen` | `/about` (Public Portal) | Two-person approved |

---

## 4. Tech Stack by Layer (Verified Versions)

| Layer | Technology | Version / Baseline | Purpose |
|---|---|---|---|
| **Frontend Framework** | React + TypeScript | `React ^19.0.0`, `TS ^5.7.3` | Strict typed SPA w/ lazy code-split routes |
| **Routing & Data** | React Router + TanStack Query | `react-router ^7.1.0`, `react-query ^5.62.0` | 15 verified routes, `?tab=` deep-links |
| **Styling & Design System** | Tailwind CSS v4 + Lucide Icons | `tailwindcss ^4.0.9`, `lucide-react ^0.475.0` | Official TN Police palette (`#0B1F3A`, `#D4A23C`, `#9B1C1C`, `#F6F5F0`), WCAG responsive `320px–1440px+` |
| **Build & PWA** | Vite + Service Worker | `vite ^6.2.0` | Code-split bundles, offline shell (`sw.js`), GitHub Pages static demo adapter |
| **Charts / Graphs** | Recharts + Inline SVG | `recharts ^3.11.3` + custom SVG DAGs | Zero external map/CDN calls (`NC-2`) |
| **Backend API** | FastAPI + Uvicorn + Pydantic | `fastapi >=0.115`, `uvicorn >=0.30`, `pydantic >=2.7` | 155 OpenAPI endpoints, profile-gated fail-closed factory (`build_app`) |
| **ORM & Database** | SQLAlchemy 2 + PG16 / Dev SQLite | `sqlalchemy >=2.0`, `alembic >=1.13` | 55 ORM tables; PG16 canonical SQL + explicit `DEV_SQLITE_TEST_MODE=true` w/ immutability triggers |
| **Security & Auth** | `python-jose` (JWT) + `bcrypt` | `jose >=3.3`, `bcrypt >=4.1` | Session revocation, 30m inactivity lock, MFA step-up stub, backend RBAC |
| **Evidence & Exports** | ReportLab + stdlib zipfile OOXML + `openpyxl` + `pandas` | `reportlab >=4.1`, `openpyxl >=3.1`, `pandas >=2.2` | SHA-256 digests, PDF/DOCX/CSV/XLSX generation + `?redacted=true` masking |
| **Local AI Runtime** | Ollama (optional) | Binary at `/usr/local/bin/ollama` | Local-first only; cloud LLM endpoints hard-blocked (`NC-1`) |
| **Testing & Graph** | Pytest + Graphify | `pytest >=8` (`75/75 pass`), `graphify` (`1273 nodes`) | Automated RBAC, isolation, Policy Guard, reconciliation & AST index |

---

## 5. Repository File & Folder Structure

```text
tnpolice-ciip/
├── apps/
│   ├── p2-desktop/                 # Tauri offline desktop config (installer pending target image)
│   └── web/                        # React 19 + TypeScript + Vite 6 PWA
│       ├── public/                 # manifest.webmanifest, sw.js, icon-192/512.png
│       └── src/
│           ├── App.tsx             # 15 lazy routes (zero broken links verified)
│           ├── components/ui/      # Primitives.tsx (Panel, Button, StatusBadge, HashBadge, ConfirmDialog)
│           ├── core/
│           │   ├── AppShell.tsx        # Grouped sidebar (tags + live counts), top-right Profile Switcher + Alerts Bell
│           │   ├── AuthContext.tsx     # JWT session state, 30m lock/unlock, EN/TA language
│           │   ├── DashboardPage.tsx   # RAG Command Overview + Category Mapping + Station Snapshot
│           │   ├── LoginPage.tsx       # 11 categorised demo accounts login
│           │   ├── StationsPage.tsx    # 6 tabs: Metrics, Master Config, Cases & 13 Forms (Redacted PDF), Tasks/SLA, Inbox, Template
│           │   ├── FinancialTrailPage.tsx # FR-FIN-01..12 reconciliation, freeze statuses, CFCFRMS, grievances
│           │   ├── WorkbenchPage.tsx   # 6 tabs: 5-View Investigation Map + Knowledge Base
│           │   ├── GovernancePage.tsx  # 4 tabs: Legal/Forensic Consults, AI Validation, Citizen/Feed, Experts
│           │   ├── KavalOpsPage.tsx    # 6 tabs: 6-Agent Patrol, Scoring Rules, BNSS §94/106, Persona Sim, Stores A/B, Audit Scorecard
│           │   ├── DirectoryPage.tsx   # Officer & nodal contact directory
│           │   ├── MessagesPage.tsx    # Internal messaging + WS unread badge
│           │   ├── SearchPage.tsx      # Cross-module IOC search
│           │   ├── AdminAuditPage.tsx  # Hash-chain audit log + approval-gated Feature Flags tab
│           │   └── PublicInfoPage.tsx  # Unauthenticated citizen intake, opaque tracker & approved advisories
│           ├── modules/
│           │   ├── patrol/PatrolPage.tsx         # Zone A (P1)
│           │   ├── investigate/InvestigatePage.tsx # Zone B (P2 air-gap)
│           │   ├── honeypot/HoneypotPage.tsx     # Zone C (P3)
│           │   └── dashboard/M4DashboardPage.tsx # M4 S1–S9 flow graph & NCRB 2024 ref panel
│           └── lib/                # api.ts, staticDemo.ts, demoUsers.ts, categories.ts
├── services/api/
│   ├── pyproject.toml
│   ├── migrations/sql/             # Canonical PostgreSQL 16 schema
│   ├── app/
│   │   ├── main.py                 # Profile-gated FastAPI app factory (build_app)
│   │   ├── seed.py                 # Idempotent synthetic demo seed orchestrator
│   │   ├── core/                   # auth, audit, comms, config, db, evidence, financial_ops, flags, governance, llm_gateway, models, profiles, router, rules, station_ops, stations, workbench
│   │   └── modules/
│   │       ├── patrol/             # P1 models, services, router
│   │       ├── investigate/        # P2 models, services, router
│   │       ├── honeypot/           # P3 models, connectors, services, router
│   │       ├── dashboard/          # M4 graph_engine.py (Decimal BFS), router
│   │       ├── mobile/             # MB IDs-only alerts & kill-switch < 5s
│   │       └── ref/                # TN-50 units (UNVERIFIED) & NCRB 2024 baseline (5793)
│   └── tests/                      # 63 automated pytest tests (6 suites)
├── config/rules/                   # YAML scoring & fraud category definitions
├── packages/shared-contracts/      # Shared disclaimers & indicator contracts
├── mocksites/                      # Local authorised test storefronts (site_a.html, site_b.html)
├── docs/                           # PHASE0_ASSESSMENT_AND_THREAT_MODEL.md, REQUIREMENTS_TRACEABILITY.md, TEST_AND_ACCEPTANCE_REPORT.md, adr/
└── .github/workflows/              # ci.yml + pages.yml (auto-deploy GitHub Pages)
```

---

## 6. Service ↔ API Endpoint ↔ Database Table Wiring Matrix (155 Paths · 64 Tables)

| Module / Service File | Key API Prefix | Database Tables Owned | Primary Frontend Route |
|---|---|---|---|
| `core/router.py` + `core/auth.py` + `core/audit.py` + `core/prompt_guard.py` | `/api/core/{auth,dashboard,audit,indicators,models,config,metrics}` | `core_users`, `core_user_sessions`, `core_ai_model_registry`, `core_audit_log` (append-only), `core_indicator_index`, `core_system_settings` | `/`, `/search`, `/admin` |
| `core/flags.py` | `/api/core/flags` | `core_feature_flags` (20 approval-gated flags, all default OFF) | `/admin?tab=flags` |
| `core/comms.py` | `/api/core/{directory,messages,ws}` | `core_directory_contacts`, `core_internal_messages` | `/directory`, `/messages` |
| `core/stations.py` | `/api/core/{stations,templates,common-cases}` | `core_template_versions`, `core_stations`, `core_station_assignments`, `core_common_cases`, `core_case_workflow_events`, `core_cross_station_shares` | `/stations` |
| `core/station_ops.py` | `/api/core/{station-tasks,notifications,forms,stations/metrics}` | `core_station_tasks`, `core_station_notifications`, `core_case_form_instances` | `/stations?tab=tasks\|notifications\|cases\|metrics` |
| `core/financial_ops.py` | `/api/core/common-cases/{id}/{financial/*,trail-layers}` | `fin_transactions`, `fin_account_statuses`, `fin_bank_requests`, `fin_grievances` | `/financial` |
| `core/hold_recovery.py` | `/api/core/{complaints/grouped,hold-templates,hold-drafts/*,common-cases/{id}/{hold-candidates,hold-drafts,recovery-ledger,victim-updates}}` | `core_legal_hold_templates`, `core_hold_letter_drafts`, `core_victim_updates` | `/financial` (`HoldRecoveryWorkspace`) |
| `core/records_crypto_court.py` | `/api/core/{common-cases/{id}/{records-requests,crypto-timeline,crypto-import,crypto-public-query,dated-notes,court-report},supervisor/overdue-queue}` | `core_records_requests`, `core_crypto_timeline`, `core_case_dated_notes` (append-only) | `/financial` (`HoldRecoveryWorkspace`) |
| `core/custody.py` | `/api/core/{common-cases/{id}/{custody/*,export-package,legal-hold},common-cases/verify-package,governance/retention-summary}` | `core_evidence_devices`, `core_custody_transfers` (append-only), `core_case_legal_holds` | `/workbench?tab=custody`, `/admin?tab=ops` |
| `core/workbench.py` | `/api/core/{knowledge-base,common-cases/{id}/investigation-map\|claims\|entities\|missing-info\|cross-module-refs}` | `core_knowledge_refs`, `core_case_claims`, `core_case_missing_info`, `core_case_entities`, `core_case_relationships`, `core_cross_module_refs` | `/workbench` |
| `core/governance.py` | `/api/core/{consultations,report-validations,citizen-submissions,advisories,experts}`, `/api/public/*` | `core_consultations`, `core_report_validations`, `core_citizen_submissions`, `core_public_advisories`, `core_experts` | `/governance`, `/about` |
| `modules/ref/router.py` | `/api/ref/{units,ncrb-2024}` | `ref_reporting_units`, `ref_ncrb_baseline` | `/m4` |
| `modules/dashboard/router.py` | `/api/m4/{overview,money-trail,where,offences,supervisor-s9}` | Uses `graph_engine.py` (Decimal BFS) + `ref_*` | `/m4` |
| `modules/mobile/router.py` | `/api/mb/{alerts,emergency-stop}` | Projects IDs-only alerts & P3 halt flag | Mobile PWA |
| `modules/patrol/router.py` | `/api/a/*` (incl. `/imports/preview-mapping`, `/verify`, `/notices`) | `patrol_ncrp_imports`, `patrol_complaints`, `patrol_indicators`, `patrol_domains`, `patrol_blacklist`, `patrol_notices`, `patrol_monitor_alerts` | `/patrol` |
| `modules/investigate/router.py` | `/api/b/*` (loopback `127.0.0.1` + non-mobile only, incl. `/rejects`) | `inv_cases`, `inv_evidence_files`, `inv_parsed_records`, `inv_parse_rejects`, `inv_chat_messages`, `inv_generated_docs` | `/investigate` |
| `modules/honeypot/router.py` | `/api/c/*` (25/25 Policy Guard + mocksites A/B) | `honeypot_connectors`, `honeypot_cases`, `honeypot_conversations`, `honeypot_raw_messages` (append-only), `honeypot_extracted_indicators`, `honeypot_correlations`, `honeypot_policy_events` | `/honeypot` |

---

## 7. Quick Start (Local Full-Stack & Tests)

```bash
# 1. Backend API (port 8080, explicit SQLite dev mode)
cd services/api
DEV_SQLITE_TEST_MODE=true python3 -m uvicorn app.main:app --host 127.0.0.1 --port 8080

# 2. Frontend Web + Mobile PWA (port 5175)
cd apps/web
npm install && npm run dev

# 3. Full Automated Verification Suite
cd services/api && python3 -m pytest -v
cd apps/web && npm run typecheck && npm run build
```

**Deployment profiles (`TNCIIP_PROFILE`):** `CENTRAL` (excludes M2) | `STATION_OFFLINE` (excludes M1/M3) | `MOBILE` (MB only) | `UNIFIED_LOCAL` (demo default). Unknown profile fails closed.

---

## 8. Governing Specs & Honest External Pilot Blockers

- Traceability: [docs/REQUIREMENTS_TRACEABILITY.md](docs/REQUIREMENTS_TRACEABILITY.md) (`NC-1..18`, `FR-A/B/C`, `FR-FIN-01..12`, `ST-01..08`, `P2-OPS`, `P3-WB`, `P7-GOV`).
- Phase 0 Existing App Assessment & Enhancement Blueprint: [docs/EXISTING_APPLICATION_ASSESSMENT.md](docs/EXISTING_APPLICATION_ASSESSMENT.md).
- Implementation Status Register: [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md).
- Money Trail, Hold & Recover Runbook (EN/TA): [docs/MONEY_TRAIL_HOLD_RECOVER_RUNBOOK.md](docs/MONEY_TRAIL_HOLD_RECOVER_RUNBOOK.md).
- Phase 0 Assessment & STRIDE Threat Model: [docs/PHASE0_ASSESSMENT_AND_THREAT_MODEL.md](docs/PHASE0_ASSESSMENT_AND_THREAT_MODEL.md).
- ADRs (`001–006`): [docs/adr/README.md](docs/adr/README.md).
- **Honest External Pilot Blockers:** PostgreSQL 16 + Docker runtime (dev runs SQLite), Tauri offline installer packet-capture proof (`S17`), official TN-50 G.O. station codes & Legal Cell offence mapping (`TN-D7`), live P3 social API tokens (`Telegram`/`WhatsApp`/`IG`/`FB`/`X`), live P1 egress capture worker, Ollama model bake-off & Tesseract `tam+eng` verification, and offline Tamil `.woff2` font bundling.
