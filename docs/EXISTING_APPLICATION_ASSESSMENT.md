# Phase 0 — Existing Application Assessment & Target Enhancement Blueprint
**Platform:** Tamil Nadu Police Cybercrime Intelligence & Investigation Platform (TN-CIIP)  
**Repository:** `/Users/apple/projects/tnpolice-ciip` (`origin/main` @ `ec3b419`)  
**Assessment Date:** 25 December 2026  
**Status:** Phase 0 Assessment Complete — **STOP & AWAIT REVIEW before Phase 1 code changes.**

---

## 1. Existing Architecture (Verified from Live Codebase)

| Layer | Technology & Verified Inventory |
|---|---|
| **Frontend** | React 19 + TypeScript + Vite 6 + Tailwind CSS + React Router (`31` source files, `15` SPA routes, dual build: live API + GitHub Pages `staticDemo.ts` preview). Official TN Police design system (`#0B1F3A` Dress Navy, `#9B1C1C` Crest Crimson, `#B47B1A` Brass Gold, `#F6F5F0` Khaki Parchment) + RAG badges. |
| **Backend** | Python 3.14 / FastAPI / Pydantic v2 / SQLAlchemy 2 / Alembic scaffold (`45` Python modules, **`155` OpenAPI paths**). |
| **Database** | **`64` ORM tables** (`Base.metadata`); PostgreSQL 16 canonical schema + Alembic baseline (`0001_baseline_schema.py`), SQLite WAL dev mode (`DEV_SQLITE_TEST_MODE=true`). DB-level append-only triggers block `UPDATE`/`DELETE` on `core_audit_log`, `honeypot_raw_messages`, `core_custody_transfers`, `core_case_dated_notes`. |
| **Deployment Profiles** | `profiles.py` fail-closed loader: `CENTRAL`, `STATION_OFFLINE`, `MOBILE`, `UNIFIED_LOCAL`. `STATION_OFFLINE` excludes P1/P3; `CENTRAL` excludes P2; `MOBILE` loads IDs-only `MB`. |
| **Auth & RBAC** | JWT (`HS256`, 30-min inactivity lock) + bcrypt + `DEMO_MFA_STUB` (`/api/core/auth/mfa-verify`). Roles: `PATROL_ANALYST`, `INVESTIGATING_OFFICER`, `SUPERVISOR`, `LEGAL_CELL`, `ADMIN`, `AUDITOR`. Station isolation enforced server-side (`_user_station_scope`, `_assert_case_access`). Admin blocked `403` from P2 evidence/chat. 11 Tamil-flower demo accounts (`SI Malligai`, `SI Mullai`, `SI Marutham`, `Insp. Kurinji`, `DSP Vaagai`, `DSP Karthigai`, `Insp. Kanagambaram`, `Adv. Thamarai`, `Auditor Sembaruthi`, `Admin Magizham`, `DSP Senbagam`). |
| **AI & Security** | Local-only `llm_gateway.py` (`NC-1`: blocks OpenAI/Anthropic/Google/Cohere); `prompt_guard.py` (`<<<UNTRUSTED_DATA>>>` wrapper + injection refusal); 20 approval-gated feature flags (all default OFF; `EXTERNAL_CLOUD_LLM`, `CLOUD_MODEL`, `CRYPTO_PUBLIC_CHAIN` hard-locked OFF). |
| **Automated Tests** | **`75 passed, 0 failed`** across 9 test suites (`pytest -v`). |

---

## 2. Existing Functionality Inventory (13-Point Audit)

| Area | Current State | Verified Modules |
|---|---|---|
| **1–3. Frontend / Backend / Schema** | **Implemented** | `AppShell.tsx`, `Primitives.tsx`, 15 routes, 64 ORM tables, 155 API paths. |
| **4–5. Auth & RBAC** | **Implemented** | `auth.py`, `stations.py`, top-right live user switcher + `403` isolation matrix. |
| **6. P1 / P2 / P3 Modules** | **Implemented** | `patrol/*` (SSRF guard, 16 rules, NCRP import), `investigate/*` (loopback-only, read-only scan, CDR/IPDR/CAF/Bank CSV/XLSX parser, grounded chat, rejects), `honeypot/*` (25-rule policy guard, mock stores, kill-switch). |
| **7. Case Management** | **Implemented** | `stations.py`, `station_ops.py` (TPL-TN-CCPS v1.0.0, 12 stages, 13 versioned forms, SLA tasks, cross-station time-bounded share/revoke, duplicate detection). |
| **8. AI Chat** | **Partial** | Bilingual EN/TA grounded chat + 50-Q refusal + prompt guard exist in `investigate/services.py`; **missing** 10 bounded specialist agent services & cross-bank/telecom contradiction queries. |
| **9. Upload & Parsing** | **Partial** | P2 CSV/XLSX parser + Financial CSV import + P1 mapping preview exist; **missing** unified multi-format intake (XLSX/XLS/CSV/PDF) with auto-column detection + interactive manual mapping UI for Financial Workbench. |
| **10. Evidence & Custody** | **Implemented** | `custody.py`, `CustodyPanel.tsx` (seized device registry, append-only custody events, SHA-256 verification, signed export/verify, legal hold). |
| **11. Report Generation** | **Partial** | Form PDF/DOCX + redacted export (`X-Redacted: true`) + Court Report JSON exist; **missing** full 21-section Investigation Report PDF/DOCX generator with category-wise schedules & financial trail diagram export. |
| **12. Audit Logging** | **Implemented** | SHA-256 chained `core_audit_log`, DB immutability triggers, CSV export, Prometheus `/api/core/metrics`, bulk-access alerts. |
| **13. Money Trail & Hold/Recover** | **Partial** | L0→L4 inline SVG swimlane graph, splits/merges/cycles, exact Decimal reconciliation, hold candidate ranking, legal-template hold drafts w/ 2-person approval, recovery ledger, masked victim updates, records requests, offline crypto CSV import, dated notes, overdue queue exist (`financial_ops.py`, `hold_recovery.py`, `records_crypto_court.py`). **Missing:** dedicated Bank/Telecom/Crypto/Movement-Monitoring/Geospatial views & 17-state recovery progression. |
| **14. Help & Learning Centre** | **MISSING** | No top-right Help icon (left of Profile), no Help & Learning Centre (`/help`), no 12 visual tutorial categories, no contextual `?` help links inside modules, no Help CMS. |

---

## 3. Missing & Partially Implemented Capabilities (Unified Gap Matrix)

| Capability | Status | Target Phase |
|---|---|---|
| **Unified Multi-Format Financial Intake** (XLSX/XLS/CSV/PDF, auto-column detect, manual mapping UI, preview, duplicate & missing-field flags, source sheet/row, SHA-256) | **Partial** | Phase 1 |
| **Canonical Transaction & Fund-Allocation Engine** (distinguish victim loss vs throughput vs held/seized/reversed/recovered/withdrawn/untraced; separate ATM vs other withdrawals; clickable edge source modal) | **Partial** | Phase 1 |
| **Dedicated Bank Investigation View** (account profile, KYC, 7 draft request types, 7-step lifecycle `Draft→Approval→Authorised Dispatch→Ack→Bank Response→Officer Review→Closure`) | **Partial** | Phase 2 |
| **Dedicated Telecom Investigation View** (CDR/IPDR/CAF tabs, call frequency/repeated contacts, phone↔bank & time↔fraud correlation, subscriber-≠-user caveat, telecom draft requests) | **Partial** | Phase 3 |
| **Dedicated Crypto / VDA Investigation Module** (TRON/ETH/BTC read-only adapters, wallet profiles, wallet-to-wallet SVG graph, USDT TRC-20/ERC-20 chronology, public-obs vs attribution vs verified labels, offline P2 boundary) | **Partial** | Phase 4 |
| **Movement Monitoring Panel** (new-data delta detection on import/refresh, further debit/split/consolidation/cash-out/VDA alerts, data freshness timestamp, explainable urgency score, never claims fake live bank feed) | **Missing** | Phase 4B |
| **Offline Geospatial Evidence View** (branch/ATM/POS/cell-site/IP-estimate points with source, accuracy/uncertainty radius, caveat banners, filters, click-to-evidence — zero external CDN tiles when `MAP_TILES=OFF`) | **Missing** | Phase 5 |
| **10 Bounded AI Specialist Services & Evidence Correlation** (Case Intake, Bank Statement, Financial Trail, Withdrawal, Telecom, Crypto, Correlation, Gap, Report, Validation; 6-way classification; EN/TA/Tanglish) | **Partial** | Phase 5B |
| **21-Section Investigation Report Generator (PDF + DOCX)** (all 21 sections + category reports + cut-off time, provenance, methods, limitations, validation & approval history; officer-reviewed drafts only) | **Partial** | Phase 6 |
| **Visual Help & Learning Centre (12 Categories + Top-Right Icon + Contextual Help + Versioned CMS)** | **Missing** | Phase 7 |

---

## 4. Reusable Components, APIs & Tables (Zero Rebuild)

- **UI Primitives:** `AppShell.tsx`, `Primitives.tsx` (`Panel`, `Button`, `StatusBadge`, `HashBadge`), `FinancialTrailPage.tsx` (inline SVG swimlane graph), `TrailActionsBar.tsx`, `HoldRecoveryWorkspace.tsx`, `CustodyPanel.tsx`, `WorkbenchPage.tsx`.
- **Backend Services:** `financial_ops.py` (`/financial`, `/trail-layers`, `/import-csv`), `hold_recovery.py` (`/complaints/grouped`, `/hold-candidates`, `/hold-drafts`, `/recovery-ledger`, `/victim-updates`), `records_crypto_court.py` (`/records-requests`, `/crypto-import`, `/dated-notes`, `/court-report`, `/supervisor/overdue-queue`), `investigate/services.py` (CDR/IPDR/CAF/Bank parser + grounded chat), `custody.py`, `evidence.py` (`build_pdf_bytes`, `build_docx_bytes`, `sha256_*`), `prompt_guard.py`, `governance.py` (report validator).
- **Reusable Tables:** `fin_transactions`, `fin_account_statuses`, `fin_bank_requests`, `fin_grievances`, `core_hold_letter_drafts`, `core_legal_hold_templates`, `core_victim_updates`, `core_records_requests`, `core_crypto_timeline`, `core_case_dated_notes`, `core_evidence_devices`, `core_custody_transfers`, `inv_parsed_records`, `inv_parse_rejects`.

---

## 5. Proposed UI Page Structure & Canonical Model

### A. Enhanced Navigation (Additive — Preserves All 15 Existing Routes)
- **Header Top-Right (exact order):** `Messages` · `Alerts Bell` · `Language` · **`Help & Learning` (`CircleHelp` / `BookOpen` icon — immediately LEFT of Profile)** · `User Profile & Live Switcher`.
- **New Routes:**
  - `/help` (plus `/help?category=<slug>&article=<id>` for contextual `?` links inside every module).
  - `/financial` upgraded into **Money Trail Intelligence** with clean secondary tabs (never all tables on one screen):
    1. `Overview & Intake` (KPIs + Multi-format XLSX/CSV/PDF Mapper)
    2. `Money Trail Explorer` (L0→L4+ Interactive Graph + Source Edge Inspector)
    3. `Banking & UPI Trail` (Account Profiles + 7-Type Bank Request Lifecycle)
    4. `Cash & ATM Trail` (ATM/Branch Withdrawals + CCTV Requests)
    5. `Telecom Trail` (CDR/IPDR/CAF + Bank↔Telecom Correlation)
    6. `Crypto / VDA Trail` (Wallet Profiles + Wallet Graph + Offline Exchange Import)
    7. `Movement Monitoring` (Delta Alerts + Data Freshness + Priority Queue)
    8. `Recovery & Restoration` (17-State Tracker + Hold/Seizure/Restore Ledger + Victims)
    9. `Geospatial View` (Offline Coordinate/District Plot w/ Uncertainty & Evidence Links)
    10. `Notes & 21-Section Report` (Dated Notes + PDF/DOCX Generator + Overdue Queue)

### B. Canonical Transaction & Fund-Allocation Model (Additive Columns / Tables)
Extend existing `fin_transactions` & add lightweight canonical tables (Alembic revision `0002_*`):
- `fin_intake_batches` (file_name, file_format, sha256, sheet_name, mapping_json, rows_accepted, rows_rejected, duplicates_flagged, imported_by)
- `fin_movement_alerts` (case_id, account_or_wallet, change_type, amount, previous_state, new_state, data_freshness_ts, urgency_score, rationale, assigned_to, ack_status)
- `fin_geospatial_obs` (case_id, kind `ATM|BRANCH|POS|CELL_SITE|IP_ESTIMATE|VICTIM`, label, lat, lng, district, accuracy_meters, precision_class `EXACT|APPROXIMATE|INFERRED`, source_ref, verification_status, caveat_note)
- `core_help_articles` + `core_help_article_versions` (article_id, category_slug, title, description, content_md, diagram_type, content_class `OFFICIAL_GUIDANCE|EDUCATIONAL|LEGAL_REFERENCE`, version_no, author, reviewer, approval_status, published_at)
- **Strict Non-Double-Counting Allocation:** Track `reported_victim_loss` (unique L0/L1 source principal) separately from `gross_throughput` (sum of all L1..Ln hops), `atm_withdrawals`, `other_withdrawals`, `confirmed_hold`, `confirmed_seized`, `reversed_refunded`, `restored_to_victim`, `untraced`.

---

## 6. Data-Provider, Open-Source & Geolocation Strategy

| Domain | Strategy & Boundary |
|---|---|
| **Bitcoin / EVM / TRON** | Open-source-first evaluation: Bitcoin Core (MIT), Blockscout (GPL-3.0) for EVM/Ethereum, official TRON node/documented indexer (never label hosted explorer APIs as open source). Pluggable read-only adapter interface; offline P2 imports signed JSON/CSV exports from a separately authorised online connector. `CRYPTO_PUBLIC_CHAIN` remains default OFF (`403`) until D-2 approval. |
| **Geospatial** | Offline SVG/Canvas Tamil Nadu coordinate & district map when `MAP_TILES=OFF` (`NC-2`). Every point stores `precision_class` (`EXACT`/`APPROXIMATE`/`INFERRED`), `accuracy_meters`, and mandatory caveat ("Branch/ATM/Cell/IP ≠ suspect physical location"). |
| **Bank / Telecom / I4C** | Draft → Approve → Authorised Dispatch → Import Reply File (default). Direct APIs remain behind `DIRECT_BANK_API` / `DIRECT_TELECOM_API` / `NATIONAL_CFCFRMS_API` (all OFF by default). |

---

## 7. Security Impact & RACI Governance Matrix

- **Security:** Zero cloud LLM calls (`NC-1`), zero automatic external sends (`H2`), read-only originals + SHA-256, role-based PII masking, case-isolated AI memory, backend RBAC + append-only DB triggers preserved across all new tables.
- **RACI Matrix (Key Actions):**

| Action | IO | Supervisor / SHO | Financial Analyst | Legal Cell | Forensic | Admin |
|---|---|---|---|---|---|---|
| Import & validate statements / CDR / VDA files | **R** | I | **R** | I | C | — (`403`) |
| Reconstruct trail & verify links | **R** | A | **C** | I | C | — (`403`) |
| Draft hold / bank / telecom / VASP request | **R** | **A** (2nd person) | C | C | I | — (`403`) |
| Approve legal templates & statutory basis | I | C | I | **A/R** | I | — |
| Record confirmed bank hold / restoration | **R** | **A** | I | C | I | — (`403`) |
| Publish Help Centre official SOP articles | C | **A** | C | **R** | C | **R** (CMS) |
| Manage roles, flags, audit verification | I | C | I | C | I | **R** (no case read) |

---

## 8. Files Requiring Modification (Planned Scope)

- **Backend (Additive):** `services/api/app/core/financial_ops.py`, `hold_recovery.py`, `records_crypto_court.py`, `help_centre.py` (new), `telecom_ops.py` (new), `movement_geo.py` (new), `ai_specialists.py` (new), `report_generator.py` (new), `db.py`, `main.py`, `seed.py`, `migrations/alembic/versions/0002_*.py`.
- **Frontend (Additive):** `apps/web/src/core/AppShell.tsx` (top-right Help icon left of Profile), `App.tsx` (`/help` route), `HelpCentrePage.tsx` (new, 12 visual categories + CMS + contextual help), `FinancialTrailPage.tsx` (tabbed Money Trail Intelligence + contextual `?`), `BankInvestigationPanel.tsx` (new), `TelecomInvestigationPanel.tsx` (new), `CryptoInvestigationPanel.tsx` (new), `MovementGeoPanel.tsx` (new), `ReportGeneratorPanel.tsx` (new), `staticDemo.ts`.

---

## 9. Unified Implementation Roadmap & Phase 1 Acceptance Tests

| Phase | Deliverable | Key Gate |
|---|---|---|
| **Phase 0 (NOW)** | `docs/EXISTING_APPLICATION_ASSESSMENT.md` | **STOP & AWAIT USER REVIEW** |
| **Phase 1** | Financial Workbench Intake (XLSX/XLS/CSV/PDF auto-detect + manual mapper + SHA-256 + duplicate/missing-field checks + separate ATM/other withdrawal & non-double-counted calculations) | Phase 1 tests pass |
| **Phase 2** | Bank Investigation (account profiles, 7 draft request types, 7-step lifecycle, hold/freeze/grievance/restoration) | Phase 2 tests pass |
| **Phase 3** | Telecom Investigation (CDR/IPDR/CAF UI + bank↔telecom correlation + subscriber-≠-user caveat + draft requests) | Phase 3 tests pass |
| **Phase 4** | Crypto/VDA Module + Movement Monitoring + Offline Geospatial View (wallet profiles/graph, delta alerts, uncertainty map) | Phase 4 tests pass |
| **Phase 5** | 10 Bounded AI Specialist Services & Evidence Correlation (6-way classification, EN/TA/Tanglish citations) | Phase 5 tests pass |
| **Phase 6** | 21-Section Investigation Report Generator (PDF + DOCX + annexures + validation + approval history) | Phase 6 tests pass |
| **Phase 7** | Visual Help & Learning Centre (top-right icon left of Profile, 12 categories w/ diagrams/examples, contextual `?` links, versioned CMS) | Phase 7 tests pass |
| **Phase 8–10** | Full Regression Suite, Security/Offline Verification, Complete `docs/*` Pack, Dual Builds, Graphify | 100% green |

### Phase 1 Acceptance Tests (Ready to Implement Upon Approval)
1. `test_p1_intake_xlsx_csv_autodetect_and_manual_mapping`: Auto-detects varied NCRP/bank headers, applies manual column override, computes SHA-256, records source sheet + row.
2. `test_p1_intake_duplicates_and_missing_fields`: Flags duplicate UTR/row without silent drop and lists every missing mandatory field.
3. `test_p1_financial_calculations_no_double_counting`: Separately computes `reported_victim_loss`, `total_credited`, `total_debited`, `onward_transfers`, `atm_withdrawals`, `other_withdrawals`, `confirmed_hold`, `confirmed_recovered`, `unresolved` using exact `Decimal` (₹1,00,000 across 4 hops ≠ ₹4,00,000 loss).
4. `test_p1_edge_source_provenance_and_station_isolation`: Clicking any node/edge resolves exact source file + row; cross-station access returns `403`.
