# **TN-S4C CyberShield AI — Unified Master Requirement Document & Phased Antigravity Build Plan (Web & Mobile)**

# **Document Control & Overview**

| Field | Details |
| :---- | :---- |
| **Platform Name** | TN-S4C CyberShield AI (Unified Cyber Crime Wing Suite) |
| **Target Agency** | Government of Tamil Nadu Police — Cyber Crime Wing (TN-S4C) |
| **Target Surfaces** | Responsive Web App (Desktop/Tablet), Native Mobile App (Android/iOS via Capacitor 6), Offline Air-Gapped Desktop Wrapper (Module 2\) |
| **Build Environment** | Google Antigravity IDE (Phased Agentic SDLC) |
| **Statutory Alignment** | Section 79(3)(b) IT Act 2000; Section 63 Bharatiya Sakshya Adhiniyam (BSA) 2023; BNS/BNSS; PMLA; TRAI Regulations |
| **Version** | 1.0 (Unified Modular Specification) |
| **Date** | December 21, 2026 |

# **1\. Unified Architecture & Module Strategy**

TN-S4C CyberShield AI consolidates all three Cyber Crime Wing initiatives into one shared core platform with three independent, toggleable operational modules and two primary client surfaces (Web \+ Mobile) plus an offline desktop wrapper for air-gapped workstation investigations.

| Layer / Module | Primary Users | Runtime & Network Boundary | Web App Capabilities | Mobile App Capabilities (Android / iOS) |
| :---- | :---- | :---- | :---- | :---- |
| **Shared Core Platform** | All Roles | On-Premise LAN / Local Loopback (`127.0.0.1`) | Auth/RBAC, Bilingual Tamil+English UI (`i18n`), Evidence SHA-256 Vault, Cross-Module Entity Search, Append-Only Audit Log | Biometric/PIN app lock, Push Alerts, Role-scoped Quick Actions, Offline-cached read-only briefs |
| **Module 1: Cyber Patrolling (`patrol`)** | Patrolling Analysts, Inspectors, SP/ADGP | On-Premise Server \+ Isolated DMZ Playwright Sandbox | NCRP CSV/XLSX upload, hybrid IOC extraction, passive website/payment inspection, configurable risk scoring, infrastructure graph, HITL review, Sec 79(3)(b) DOCX/PDF notices, periodic monitoring | Mobile HITL approval queue (Accept/Reject/Modify flags), view captured evidence screenshots, receive periodic domain-change alerts |
| **Module 2: Investigation CoWork (`investigate`)** | Investigating Officers (IO), Admins | **Strict Air-Gapped / Local-First** (`127.0.0.1` on IO workstation; zero cloud APIs) | Read-only folder intake \+ SHA-256, CDR/IPDR/CAF/Bank parsing, local OCR, Tamil/English grounded chat, pattern detection, template DOCX/PDF/email drafts | **LAN-only Companion Read-Only View** (raw evidence never leaves workstation; mobile restricted to viewing IO-approved case summaries & alerts on secure station Wi-Fi) |
| **Module 3: Interactive Honeypots (`honeypot`)** | IOs, OSINT Analysts, Supervisors | On-Premise Server \+ Authorised Official Platform APIs | Multi-platform inbox (Messenger, IG, WhatsApp, Telegram, X) \+ Adaptive E-Commerce agent, 4-agent LangGraph orchestration, pre-start approval, live takeover, kill-switch, suspect profiles, PDF/CSV/XLSX export | Real-time escalation push notifications, **One-Tap Instant Kill-Switch / Pause**, live manual chat takeover on the go, approve/reject cross-platform links |

## **High-Level System Architecture**

```
+-----------------------------------------------------------------------------------+
|                        CLIENT SURFACES (SINGLE CODEBASE)                          |
|  [Responsive Web App (React/Vite)]   [Mobile App (Capacitor 6: Android & iOS)]    |
|  [Air-Gapped Desktop Wrapper (Tauri/Electron) for Standalone Module 2 PCs]        |
+----------------------------------------+------------------------------------------+
                                         | HTTPS / Local Loopback / WebSockets
                                         v
+-----------------------------------------------------------------------------------+
|             SHARED FASTAPI MODULAR MONOLITH (services/api/app/)                   |
|  +-----------------------------------------------------------------------------+  |
|  | SHARED CORE: Auth (bcrypt) | Backend RBAC | 30m Lock | SHA-256 | Audit Log  |  |
|  |              Local LLM Gateway (Ollama/llama.cpp) | Cross-Module IOC Index  |  |
|  +---------------+------------------------+------------------------+-----------+  |
|                  |                        |                        |              |
|  +---------------v-------+  +-------------v-----------+  +---------v-----------+  |
|  | MODULE 1: PATROL      |  | MODULE 2: INVESTIGATE   |  | MODULE 3: HONEYPOT  |  |
|  | - NCRP CSV/XLSX       |  | - 127.0.0.1 Offline Only|  | - Pluggable Official|  |
|  | - Regex + LLM IOCs    |  | - Read-Only Folder Scan |  |   Platform Adapters |  |
|  | - Sandboxed Playwright|  | - CDR/IPDR/CAF/Bank     |  | - Adaptive E-Comm   |  |
|  | - 16 Payment Flags    |  | - Local Tamil+Eng OCR   |  | - 4-Agent LangGraph |  |
|  | - Sec 79(3)(b) Notices|  | - SQL-Grounded Chat     |  | - Live Kill-Switch  |  |
|  | - Periodic Monitor    |  | - Template Doc Engine   |  | - Suspect Profiles  |  |
|  +-----------------------+  +-------------------------+  +---------------------+  |
+----------------------------------------+------------------------------------------+
                                         |
          +------------------------------+------------------------------+
          v                              v                              v
+-------------------+         +--------------------+         +--------------------+
| POSTGRESQL 16     |         | CELERY + REDIS     |         | LOCAL WORM VAULT   |
| - pg_trgm         |         | - Async Enrichment |         | - Raw Screenshots  |
| - pgvector        |         | - Periodic Cron    |         | - SHA-256 Bundles  |
| - Append-Only     |         | - Sandboxed Workers|         | - Versioned Docs   |
|   Audit Triggers  |         | - Local OCR Jobs   |         | (Outside Evidence) |
+-------------------+         +--------------------+         +--------------------+
```

# **2\. Target Monorepo Structure & Tech Stack**

## **2.1 Technology Stack**

* **Unified Web & Mobile Frontend:** React 18, TypeScript, Vite, Tailwind CSS, TanStack Query, Zustand, `i18next` (plain Tamil \+ English), Cytoscape.js (infrastructure & cross-platform entity graphs).  
* **Mobile Packaging:** Capacitor 6 (compiles the responsive React/Vite codebase into native Android `.apk`/`.aab` and iOS apps with biometric lock, local notifications, and secure token storage).  
* **Local Offline Desktop Wrapper (Module 2):** Tauri or Electron bundling local PostgreSQL \+ `127.0.0.1` FastAPI backend for standalone air-gapped station PCs.  
* **Backend API & Realtime:** Python 3.11+, FastAPI, Pydantic v2, WebSockets (live honeypot chat & kill-switch), Celery \+ Redis \+ Celery Beat (async enrichment & periodic domain monitoring).  
* **Local AI & Agent Runtime:** Ollama / `llama.cpp` / vLLM running openly licensed quantized models (e.g., `Qwen2.5-14B-Instruct` or `Gemma-2-9B-IT` for bilingual Tamil/English \+ structured JSON tool-calling) \+ **LangGraph** (for Module 3's 4-agent state machine).  
* **Browser Automation & OCR:** Ephemeral Dockerized Playwright (non-root, read-only FS, isolated egress VLAN) \+ Tesseract 5 (`tam+eng`) / PaddleOCR (offline weights) \+ `pyzbar` (QR decoding).  
* **Database & Evidence Vault:** PostgreSQL 16 (`pg_trgm` for typosquatting, `pgvector` for MO narrative similarity, `pgcrypto`, trigger-enforced append-only `audit_log` & `raw_messages`) \+ Local WORM filesystem for SHA-256 artifacts.  
* **Document Engine:** `python-docx`, `docxtpl`, WeasyPrint (PDF), `openpyxl` (XLSX).

## **2.2 Monorepo Directory Layout**

```
tn-s4c-cybershield/
├── AGENTS.md                         # Antigravity workspace rules & negative constraints
├── REQUIREMENTS.md                   # This unified specification
├── docker-compose.yml                # On-prem stack (Postgres, Redis, API, Workers, Ollama)
├── apps/
│   ├── web/                          # Unified responsive React + Vite + Tailwind app
│   │   ├── src/core/                 # Auth, RBAC, i18n (ta/en), Layout, Audit, Search
│   │   ├── src/modules/patrol/       # Module 1 UI (NCRP, Risk Queue, Graph, Sec 79 Notices)
│   │   ├── src/modules/investigate/  # Module 2 UI (Case Folder, Parsers, Bilingual Chat, Docs)
│   │   ├── src/modules/honeypot/     # Module 3 UI (Multi-Platform Inbox, Kill-Switch, Profiles)
│   │   └── capacitor.config.ts       # Native Android/iOS mobile build config
│   └── desktop-offline/              # Tauri/Electron wrapper for air-gapped Module 2 PCs
├── services/
│   ├── api/                          # FastAPI modular monolith (shared + 3 routers)
│   │   ├── app/core/                 # Auth (bcrypt), RBAC, SHA-256, Audit DB triggers, LLM gateway
│   │   ├── app/modules/patrol/       # NCRP ingestion, WHOIS/DNS/SSL, Payment & Risk scoring
│   │   ├── app/modules/investigate/  # Read-only scanner, CDR/IPDR/CAF/Bank parsers, SQL-RAG
│   │   ├── app/modules/honeypot/     # BasePlatformConnector, LangGraph 4-agent core
│   │   └── tests/                    # Unit, RBAC, guardrail, and integration pytest suites
│   └── workers/                      # Celery workers (Sandboxed Playwright, OCR, Periodic Monitor)
└── packages/
    └── shared-contracts/             # Shared OpenAPI/TypeScript schemas & scoring rule YAML
```

# **3\. Shared Core Platform Requirements**

1. **Authentication, RBAC & Inactivity Lock:**  
   * Username/password login with `bcrypt` hashing; backend-enforced RBAC across roles: `PATROL_ANALYST`, `INVESTIGATING_OFFICER`, `SUPERVISOR`, `LEGAL_CELL`, and `ADMIN`.  
   * Strict role separation: `ADMIN` manages users, scoring weights, blacklist feeds, audit exports, and PII anonymisation, and is **blocked at the API layer** from using Module 2 chat, parsing files, or generating case documents.  
   * Configurable application-level inactivity lock (default: 30 minutes) requiring password (web/desktop) or biometric/PIN (mobile) to unlock.  
2. **Bilingual Interface (`ta` / `en`):** Every navigation item, button, status badge, form label, and error message supports plain Tamil and English switching via `i18next`.  
3. **Forensic SHA-256 & Section 63 BSA Alignment:** Every ingested file, captured screenshot, and exported report/evidence bundle is hashed with SHA-256 on first read/creation and logged with UTC/IST timestamp, user ID, and workstation/device ID.  
4. **Immutable Append-Only Audit Log:** PostgreSQL `BEFORE UPDATE OR DELETE` trigger on `core.audit_log` blocks modification or deletion by any role, including `ADMIN`. Every login, file scan, parse, OCR run, AI query (recording model name, version, and SHA-256 hash), HITL decision, kill-switch event, and document export is logged.  
5. **Cross-Module Indicator Index:** Authorized officers can search a phone number, UPI ID, domain, bank account, or IP across their permitted modules to surface linked leads while preserving strict per-case chat isolation.

# **4\. Detailed Module Functional Specifications**

## **4.1 Module 1: Cyber Patrolling & Digital Intelligence (`patrol`)**

* **Daily NCRP Ingestion:** Upload XLSX/CSV exports; hash raw file; parse `Crime Additional Information` and suspect detail columns without modifying originals.  
* **Hybrid IOC Extraction:** Regex \+ NLP \+ local LLM JSON extraction for URLs, domains, Instagram/Facebook/Telegram/WhatsApp handles/links, emails, phones, and payment IDs/links.  
* **Local Correlation:** Classify every domain as `New`, `Previously Reported`, `Blacklisted`, `Under Monitoring`, `Previously Actioned`, or `Whitelisted/Benign`; detect typosquatting, look-alike domains (`pg_trgm`), TLD variants, and repeated payment IDs.  
* **Sandboxed Passive Inspection:** Ephemeral Playwright container visits public URLs; logs initial & final redirected URL, HTTP/HTTPS status, redirect chain, page title, visible text, login/registration/payment forms, full-page PNG screenshot \+ SHA-256 hash. Explicitly logs failure states (`Page unavailable`, `Login required`, `Private profile`, `Account suspended`, `Access denied`, `CAPTCHA/bot protection`, `Geo-blocked`, `Timeout`, `Domain expired`, `DNS failure`). Never submits real credentials or executes payments.  
* **Domain & Blacklist Enrichment:** Collect registrar, creation/expiry dates, status, abuse/legal emails, DNS (A/NS/MX), IP, ASN/hosting, CDN/proxy, SSL issuer/validity, and check against configurable authorised blacklists (`Confirmed Blacklisted / Reported / Suspected / Not Found / Unknown`).  
* **Passive Payment Intelligence & 16 Red Flags:** Detect UPI, UPI QR (decoded via `pyzbar`), Bank Transfer, IMPS/NEFT/RTGS, Cards, Net Banking, Gateways, Wallets, Crypto/VDA, Gift Cards, Payment Links, International methods. Flag all 16 payment red flags (anonymous transfer, personal account for business, unrelated third-party/UPI mismatch, multiple unrelated UPIs, suspicious/unauthorised gateway, gateway-domain mismatch, crypto-only, gift cards, unidentified QR beneficiary, payment details embedded in images/text, etc.) and compute a configurable weighted **Payment Risk % (0–100%)**.  
* **Overall Risk Scoring & 21-Category Classification:** Configurable weighted engine across Domain, Content, Payment, and Correlation dimensions; displays flag count, applicable criteria count, weighted score, Red-Flag %, Risk Level (`Low/Medium/High/Critical`), AI confidence, and per-flag explanation across all 21 website/fraud categories.  
* **Mandatory HITL & Section 79(3)(b) Notices:** Analyst must `Accept`, `Reject`, `Modify`, mark `Requires Further Examination` or `Benign/False Positive`, and add remarks. Only human-verified records unlock DOCX/PDF Section 79(3)(b) notice generation with category-specific legal templates and preserved evidence.  
* **Infrastructure Clustering & Periodic Monitoring:** Graph explorer linking shared IP, NS, SSL, redirects, and payment IDs; Celery Beat cron monitors tracked domains for IP/DNS/SSL/content/payment/blacklist changes and exports CSV/XLSX.

## **4.2 Module 2: Cybercrime Investigation CoWork (`investigate`)**

* **Strict Offline & Case Isolation:** Runs 100% locally (`127.0.0.1`) with zero external API calls. Unlimited cases (crime number, incident date, station, district, description) manually linked 1-to-1 to a local/external folder (never auto-assigned). Chat memory is strictly isolated per case, while surfacing cross-case common-entity matches (phone, IMEI, bank account, name, IP) with source citations.  
* **Read-Only Intake & SHA-256 Integrity:** Scans assigned folder in strict read-only mode; displays inventory (filename, detected type, size, status: `Ready / Needs OCR / Unsupported`); parses only selected files after explicit IO confirmation; allows IO correction of misclassified types; skips unreadable files with reasons.  
* **Structured Parsers with Row Provenance:**  
  * **CDR (CSV/XLSX/XLS):** Handles pre-header metadata lines; parses calling/called number, datetime, duration, call type, IMEI, IMSI, cell ID, tower location; processes 100,000+ rows within minutes.  
  * **IPDR:** Source/destination IP, ports, session start/end, data volume, public IP/NAT.  
  * **CAF (CSV/XLSX/Text PDF):** Name, father/spouse name, DOB, address, ID type/number, SIM/ICCID, IMEI at activation, activation date, operator, circle.  
  * **Bank Statements (CSV/XLSX/PDF):** Multi-bank layout parsing into date, narration, debit, credit, balance, mode, counterparty, UPI/reference number.  
  * Displays import summary with row counts, rejected rows with exact reasons (never silent drops), and retains `source_file + row/page` on every record.  
* **Optional Local OCR:** IO-initiated page-by-page local OCR (Tamil \+ English) stored separately as `processed extract (OCR)` with per-page confidence scores; flags low-confidence fields and discloses OCR source/confidence in chat answers.  
* **Bilingual Grounded Chat & Analytics:** Accepts Tamil, English, or mixed queries and replies in the IO's language. Delegates counts, rankings, time windows (e.g., 2–4 AM), call-to-bank time-window correlations, call forwarding, night spikes, rapid credit-then-debit, and round-amount detection to deterministic SQL/Python tools. Every fact cites `[Case | File | Row/Page]`; explicitly refuses when data is absent; frames all patterns as indicators, never guilt.  
* **Guidance & On-Request Legal Advisory:** "What next?" suggests evidence-backed investigative steps. Legal provisions (BNS/IPC, IT Act, PMLA, TRAI, BSA/BNSS) are **blocked unless explicitly requested by the IO**, always marked advisory pending Legal Cell verification.  
* **Template Document Engine & Admin Anonymiser:** Chat-triggered generation from reusable officer-supplied templates (DOCX/PDF for reports/letters; plain text for email drafts—never auto-sent). Prompts for missing mandatory fields so zero placeholders remain. Reports include case number, source filenames \+ SHA-256 hashes, author, timestamp, and exact disclaimer (`"This document is a processed extract. Original files are preserved unaltered."`); letters/emails omit hashes/disclaimer. Outputs save to an isolated managed folder excluded from folder scans, hashed and versioned without overwriting. Admin-only PII anonymisation exporter prepares safe offline datasets for model updates.

## **4.3 Module 3: Interactive Honeypots & Suspect Profiling (`honeypot`)**

* **Standardized Pluggable Connectors:** Abstract `BasePlatformConnector` interface (`connect`, `receive`, `send`, `fetch_history`, `health_status`, `handle_attachments`, `report_restrictions`) with encrypted credential vault supporting: (1) Facebook Messenger, (2) Instagram DMs, (3) WhatsApp, (4) Telegram, (5) X (Twitter). Explicitly reports `Connected / Restricted / Pending Approval / Error`—never marks unavailable connectors operational.  
* **Adaptive E-Commerce Web Agent:** Controlled Playwright browser using Accessibility Tree / DOM-guided LLM discovery to locate product/seller/contact pages, chat widgets, and enquiry forms across varying layouts without hard-coded scripts. Immediately halts and alerts IO if unsupported auth, CAPTCHA bypass, or prohibited actions appear.  
* **Case Scoping & Pre-Engagement Gate:** IO defines complaint ref, fraud category, target handles/URLs, objective, and strict permitted boundaries. Outbound initiation only where permitted; no autonomous expansion to unapproved accounts.  
* **4-Agent LangGraph Orchestration:**  
  1. **Conversation Management Agent:** Dynamic, context-aware multi-turn replies adapting to unexpected disclosures/contradictions; auto-pauses/escalates on out-of-scope triggers or requests for OTP/passwords/payments.  
  2. **Information Extraction Agent:** Extracts names/aliases, phones, emails, social/Telegram/WhatsApp IDs, UPIs, voluntarily shared bank details, crypto wallets, URLs, claimed locations, associated entities, and advertised schemes; links every item to `raw_msg_id` and tags as `Directly Observed Identifier`, `Unverified Claim`, or `AI-Generated Inference`.  
  3. **Intelligence Correlation Agent:** Cross-platform & cross-case matching distinguishing exact identifier matches from weaker narrative similarities; flags contradictions; never auto-attributes two accounts to one person solely on a shared indicator.  
  4. **Profiling & Reporting Agent:** Builds evidence-linked suspect profiles, classifies fraud MO (investment/trading, fake job, task scam, fraudulent e-commerce, customer-care impersonation, loan fraud, other), and exports SHA-256 hashed PDF reports and CSV/XLSX tables.  
* **Unified Command Dashboard & Forensic Preservation:** Live multi-platform inbox with pre-start approval, live manual takeover, instant pause/kill-switch, and HITL verification of indicators and suggested associations. Raw platform payloads are stored in an append-only `raw_messages` table strictly separated from AI summaries/annotations.

# **5\. Mobile App UX & Screen Map (Android & iOS via Capacitor 6\)**

The responsive React codebase (`apps/web`) automatically adapts at mobile breakpoints (`< 768px`) into a native-feeling bottom-tab navigation layout packaged via Capacitor 6:

| Mobile Screen | Linked Module | Core Mobile Features |
| :---- | :---- | :---- |
| **1\. Biometric Lock & Server Setup** | Shared Core | Biometric/PIN unlock, 30-min inactivity lock, Station LAN URL config, Tamil/English instant toggle |
| **2\. Priority Alert & Approval Feed** | All Modules | Unified push feed for Module 3 escalations, Module 1 High/Critical domains awaiting HITL sign-off, and periodic domain-change alerts |
| **3\. Patrol Quick-Verify** | Module 1 | Swipeable triage cards showing captured screenshot, Red-Flag %, Payment Risk %, AI explanation, and `Confirm / Reject / Modify` buttons |
| **4\. Live Honeypot & Kill-Switch** | Module 3 | Real-time WebSocket chat feed, persistent red **PAUSE / KILL AI** button, instant **Take Over Manually** composer, extracted UPI/phone badges |
| **5\. Case Briefs (Companion)** | Module 2 | Strictly read-only summaries of IO-exported case briefs synced over secure station Wi-Fi; raw CDR/bank files remain on the air-gapped workstation |

# **6\. Phased Antigravity Implementation Plan (5 Phases)**

Execute each phase sequentially inside **Google Antigravity IDE**. Do not start the next phase until all verification gates of the current phase pass.

## **Phase Overview Table**

| Phase | Focus Area | Primary Deliverables | Verification Gate |
| :---- | :---- | :---- | :---- |
| **Phase 1** | **Monorepo, Core Security, DB & Bilingual Shell** | Monorepo scaffold, `docker-compose.yml`, PostgreSQL 16 schema \+ append-only triggers, `bcrypt` auth \+ RBAC \+ 30m lock, `i18next` (`en`/`ta`), local LLM gateway, Capacitor 6 config | `pytest` RBAC & trigger immutability tests pass; Web \+ Mobile viewport build green |
| **Phase 2** | **Module 1: Cyber Patrolling (`patrol`)** | NCRP CSV/XLSX ingestion, regex+LLM IOC extractor, `pg_trgm` fuzzy matcher, sandboxed Playwright capture \+ SHA-256, passive payment & 16 red flags, configurable risk scorer, HITL UI, Sec 79(3)(b) DOCX/PDF, periodic monitor | End-to-end sample NCRP upload \-\> screenshot hash \-\> HITL verify \-\> DOCX/PDF notice passes |
| **Phase 3** | **Module 2: Investigation CoWork (`investigate`)** | `127.0.0.1` loopback guard, read-only folder scanner \+ SHA-256, CDR/IPDR/CAF/Bank parsers, optional local OCR, SQL-grounded bilingual chat with citations & refusal, on-request legal gate, template DOCX/PDF/email engine, Admin PII anonymiser | 100k-row CDR parse benchmark, zero-hallucination refusal test, read-only folder audit, legal-gate test pass |
| **Phase 4** | **Module 3: Interactive Honeypots (`honeypot`)** | `BasePlatformConnector`, live Telegram & WhatsApp connectors (+ IG/FB/X adapters with honest status), adaptive Playwright e-commerce agent, 4-agent LangGraph workflow, live WebSocket inbox \+ Kill-Switch \+ manual takeover, SHA-256 PDF/CSV/XLSX export | All 6 required demo scenarios pass on authorised test accounts & test storefronts |
| **Phase 5** | **Mobile Packaging, Cross-Module Integration & Hardening** | Capacitor 6 Android/iOS build & biometric lock, unified mobile alert/kill-switch screens, cross-module IOC search, offline Tauri/Electron packaging for Module 2, VAPT & full test report | `cap sync` green; mobile viewport (`375px`) zero-overflow verified via `/browser`; full `pytest` suite 100% pass |

## **Phase-by-Phase Ready-to-Paste Antigravity Prompts**

### **Phase 1 Prompt — Foundation, Core Security & Bilingual Shell**

`/plan`  
Read `@AGENTS.md` and `@REQUIREMENTS.md`. Execute **Phase 1**:

1. Scaffold the monorepo (`apps/web`, `services/api`, `services/workers`, `packages/shared-contracts`, `docker-compose.yml`).  
2. Implement PostgreSQL 16 Alembic migrations for `core.users`, `core.audit_log` (with a `BEFORE UPDATE OR DELETE` trigger raising an exception), and `core.indicator_index`.  
3. Implement FastAPI auth (`bcrypt`), backend-enforced RBAC middleware (`PATROL_ANALYST`, `INVESTIGATING_OFFICER`, `SUPERVISOR`, `LEGAL_CELL`, `ADMIN`), 30-minute inactivity lock, SHA-256 hashing utility, and `app/core/llm_gateway.py` routed strictly to local Ollama.  
4. Build the responsive React \+ Vite \+ Tailwind shell in `apps/web` with `i18next` (`en.json` and `ta.json`), role-aware navigation (desktop sidebar \+ `< 768px` mobile bottom tab bar), and `capacitor.config.ts`.  
5. Write and run `pytest` tests verifying RBAC isolation and `core.audit_log` immutability, plus `npm run typecheck && npm run build`.

### **Phase 2 Prompt — Module 1: Cyber Patrolling (`patrol`)**

`/plan`  
Read `@AGENTS.md` and `@REQUIREMENTS.md` Section 4.1. Execute **Phase 2 (Module 1: `patrol`)**:

1. Add PostgreSQL migrations for `patrol` tables (`ncrp_imports`, `extracted_indicators`, `evidence_captures`, `domain_intelligence`, `payment_assessments`, `risk_assessments`, `monitoring_alerts`, `scoring_rules_config`).  
2. Build NCRP XLSX/CSV ingestion \+ hybrid regex & local-LLM IOC extraction \+ `pg_trgm` look-alike/typosquatting correlation.  
3. Build Celery workers for isolated Playwright passive capture (redirects, HTTP status, DOM text, full-page PNG \+ SHA-256, structured failure codes, QR decode via `pyzbar`), WHOIS/DNS/SSL/blacklist checks, 16 payment red flags, and configurable weighted risk scoring across all 21 fraud categories.  
4. Build the React HITL triage workbench (including mobile swipeable quick-verify view), Cytoscape.js infrastructure cluster graph, DOCX/PDF Section 79(3)(b) notice generator (unlocked ONLY after human confirmation), and Celery Beat periodic change monitor.  
5. Verify with `pytest` (testing HITL gate enforcement, SHA-256 capture, and notice export) and `/browser`.

### **Phase 3 Prompt — Module 2: Investigation CoWork (`investigate`)**

`/plan`  
Read `@AGENTS.md` and `@REQUIREMENTS.md` Section 4.2. Execute **Phase 3 (Module 2: `investigate`)**:

1. Add PostgreSQL migrations for `investigate` tables (`cases`, `evidence_files`, `cdr_records`, `ipdr_records`, `caf_records`, `bank_transactions`, `ocr_extracts`, `chat_messages`, `generated_documents`).  
2. Enforce `127.0.0.1`\-only offline binding mode and strict backend RBAC blocking `ADMIN` from chat, parsing, and doc generation.  
3. Build read-only folder scanner \+ SHA-256 hashing on first read \+ resumable parsers for CDR (pre-header metadata handling, 100k+ rows), IPDR, CAF, and multi-bank CSV/XLSX/PDF statements with row-level provenance and rejected-row summaries \+ optional IO-triggered local Tesseract (`tam+eng`) OCR.  
4. Build the bilingual Tamil/English SQL-tool-backed chat engine with strict per-case memory isolation, cross-case common-entity linking, exact `[Case | File | Row/Page]` citations, explicit zero-hallucination refusal, and on-request-only advisory legal provisions.  
5. Build reusable officer-supplied template DOCX/PDF report/letter & plain-text email draft generator (with exact report disclaimer/hashes vs. letter rules, zero remaining placeholders, isolated output folder excluded from scans) \+ Admin PII anonymisation exporter.  
6. Verify with `pytest` guardrail tests (read-only integrity, Admin block, legal-gate block, zero-hallucination refusal, zero-placeholder check).

### **Phase 4 Prompt — Module 3: Interactive Honeypots (`honeypot`)**

`/plan`  
Read `@AGENTS.md` and `@REQUIREMENTS.md` Section 4.3. Execute **Phase 4 (Module 3: `honeypot`)**:

1. Add PostgreSQL migrations for `honeypot` tables (`honeypot_cases`, `platform_connectors`, `conversations`, `raw_messages` with append-only trigger, `extracted_indicators`, `cross_platform_links`, `suspect_profiles`, `evidence_exports`).  
2. Implement abstract `BasePlatformConnector` \+ encrypted credential storage \+ genuine live connectors for Telegram & WhatsApp Cloud API \+ Meta Messenger/Instagram & X adapter implementations reporting honest `Connected / Restricted / Pending Approval / Error` status.  
3. Build the adaptive Playwright e-commerce web agent using Accessibility Tree / DOM-guided discovery that adapts across varied layouts and halts immediately on CAPTCHA/auth walls.  
4. Implement the 4-agent LangGraph state machine (Conversation Management, Information Extraction with `Observed/Claim/Inference` tags, Intelligence Correlation, Profiling & Reporting) with pre-engagement IO approval gate and hard-coded refusal of OTP/password/payment solicitation.  
5. Build the real-time WebSocket multi-platform inbox UI (web \+ mobile) with persistent red **Instant Kill-Switch / Pause**, live manual takeover, HITL link verification, and SHA-256 hashed PDF/CSV/XLSX export.  
6. Verify all 6 demonstration scenarios via automated `pytest` \+ authorized test accounts/storefronts.

### **Phase 5 Prompt — Mobile Packaging, Cross-Module Search & Production Hardening**

`/plan`  
Read `@AGENTS.md` and `@REQUIREMENTS.md` Section 5\. Execute **Phase 5**:

1. Implement the Cross-Module Indicator Search screen (phone, UPI, domain, bank account, IP) respecting RBAC and case-chat isolation.  
2. Finalize Capacitor 6 native mobile build (`npx cap sync`), integrating biometric/PIN lock, secure token storage, push/local alert routing for Module 1 & Module 3, and mobile-optimized Kill-Switch & Quick-Verify screens.  
3. Configure the standalone offline desktop build (`apps/desktop-offline`) bundling local PostgreSQL for air-gapped Module 2 deployments.  
4. Run full end-to-end verification: `pytest services/api/tests -v`, `npm --prefix apps/web run typecheck && npm --prefix apps/web run build`, `npx --prefix apps/web cap sync`, and `/browser` responsive audit across `375px` mobile and `1440px` desktop viewports.

# **7\. Antigravity Workspace Rules (`AGENTS.md`)**

Copy this block verbatim into `AGENTS.md` at the root of your Antigravity workspace:

```
# TN-S4C CyberShield AI — Antigravity Workspace Rules

## Architecture & Module Boundaries
- Maintain a clean modular monolith in `services/api/app/modules/{patrol,investigate,honeypot}` sharing `app/core/`.
- Maintain a single responsive React + TypeScript + Tailwind frontend in `apps/web` supporting both Desktop Web and Capacitor Mobile (`< 768px` bottom-nav layout).
- All UI strings must use `i18next` keys with both `en.json` and `ta.json` (Tamil) translations.

## Hard Negative Constraints (NEVER Violate)
1. **ZERO Cloud LLM Calls:** Never import or call OpenAI, Anthropic, or external cloud LLM APIs for case data. Route all LLM inference through `app/core/llm_gateway.py` (local Ollama / llama.cpp).
2. **ZERO Evidence Mutation:** Module 2 must open assigned evidence folders strictly read-only. Never write, rename, or store generated outputs inside an assigned evidence folder.
3. **ZERO Unprompted Legal Advice:** In Module 2, block legal-section generation unless the user explicitly asks for legal provisions; always append the advisory Legal Cell disclaimer.
4. **ZERO Automated Enforcement / Bypass:** Never auto-send emails or Section 79(3)(b) notices. Never implement CAPTCHA bypass, auth bypass, credential/OTP solicitation, or live financial transactions.
5. **Immutable Audit & Raw Logs:** Never add `UPDATE` or `DELETE` endpoints for `core.audit_log` or `honeypot.raw_messages`. Enforce immutability via PostgreSQL triggers.
6. **Honest Connectors:** Never mock a live social/messaging connector as "Connected" when credentials or platform permissions are absent; surface explicit `Restricted`/`Error` status.
7. **Zero Placeholders in Generated Docs:** Document generation must fail or prompt for missing mandatory fields rather than outputting `{{placeholder}}` text.

## Verification Commands (Run Before Completing Any Task)
- Backend unit & guardrail tests: `pytest services/api/tests -v`
- Frontend typecheck & build: `npm --prefix apps/web run typecheck && npm --prefix apps/web run build`
- Mobile sync check: `npx --prefix apps/web cap sync`
```

# **8\. Final Acceptance & Verification Checklist**

- [ ] **Local-First & Air-Gap Verified:** Module 2 passes full workflow with network interfaces disabled (`127.0.0.1` only).  
- [ ] **Forensic Integrity Verified:** SHA-256 hashes computed on intake, capture, and export; `core.audit_log` and `honeypot.raw_messages` reject `UPDATE`/`DELETE` at the PostgreSQL trigger level.  
- [ ] **Bilingual Verification:** All UI screens, Module 2 chat queries, and template documents verified in Tamil, English, and mixed Tamil-English.  
- [ ] **Human-in-the-Loop Gates Verified:** Section 79(3)(b) notices locked until analyst verification; Module 3 engagements locked until IO approval; mobile & web Kill-Switch halts AI replies immediately.  
- [ ] **Web & Mobile Verified:** Responsive desktop web (`1440px`) and Capacitor 6 mobile (`375px`) builds pass with zero horizontal overflow and working biometric/inactivity lock.

