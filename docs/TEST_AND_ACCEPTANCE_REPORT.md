# TN-CIIP — Test & Acceptance Report

**Date:** 25 December 2026  
**Build Version:** `1.0.0` (Master App Enterprise Architecture + Money Trail / Hold / Recover + Custody & Signed Packages)  
**Latest Verified Commit:** `ec3b419` (`origin/main`)  
**Environment:** macOS, Python `3.14.5`, Node `v24.11.1`, `DEV_SQLITE_TEST_MODE=true` (canonical PG16 SQL at `services/api/migrations/sql/001_phase1_core_schema.sql` + Alembic baseline at `services/api/migrations/alembic/versions/0001_baseline_schema.py`)

## 1. Automated Verification Summary

| Suite / Check | Command | Result | Verified Scope |
|---|---|---|---|
| **Full Backend Suite (9 test files)** | `cd services/api && python3 -m pytest -v` | **PASS (`75/75` in `23.29s`)** | `test_tnciip_suite.py` (25/25 P3 Policy Guard, NC-1 cloud block, SSRF, P1 HITL, P2 loopback/mobile/admin 403, audit trigger, directory/messages), `test_master_architecture.py` (T0-1..T0-6 profiles/flags/TN-50/NCRB 2024, M4 layers 1–6 Decimal reconciliation, MB IDs-only + kill-switch < 5s, M1 two-person), `test_station_template.py` (ST-1..10), `test_phase2_station_ops.py` (SLA, versioned forms, 2-person approval, PDF/DOCX SHA-256), `test_phase3_workbench.py` (KB, 6-tag epistemic provenance, 5 views), `test_phase7_governance.py` (consultations, AI report validator, citizen intake privacy, advisories), `test_frd_complete_gaps.py` (FR-FIN-01..12, duplicates, redacted export, MFA stub, CSV mapping, attachment scan), `test_trail_layers.py` (L0→L4 origins/terminals, splits/merges/cycles, isolation), `test_non_blockers.py` (custody DB trigger, signed package tamper verify, financial CSV import/rejects, prompt-injection guard, Prometheus `/metrics`, legal hold, §08.8 validator, P2 rejects, 1k-row CDR scale test, Alembic files), `test_money_trail_phases.py` (Stage 0 flags & zero external SDK static scan, Stage 2 exact identifier grouping, Stage 4 hold ranking/template gate/2-person approval/recovery ledger/masked victim updates, Stages 5/6/8/9 records requests/offline crypto import/public-chain 403/append-only dated notes/court report/overdue queue, Stage 7 **50-question unanswerable refusal benchmark**). |
| **Frontend TypeScript Check** | `cd apps/web && npm run typecheck` | **PASS (`0` errors)** | Full strict TypeScript check across `31` files. |
| **GitHub Pages Static Demo Build** | `VITE_BASE_PATH=/tnpolice-cybercrime-master/ VITE_STATIC_DEMO=true npm run build` | **PASS (`7.00s`)** | `index-Bjqf4gco.js 339.95 kB`, `FinancialTrailPage-BKvX8wI9.js 47.04 kB`, `staticDemo-qCWraT1l.js 55.11 kB`. |
| **Local Production Build** | `npm run build` | **PASS (`15.36s`)** | `index-Bvwe7-Lt.js 340.94 kB`, `FinancialTrailPage-C4bRucgx.js 47.04 kB`. |
| **Knowledge Graph (AST)** | `graphify . --code-only --no-viz` | **PASS** | `1273 nodes, 3804 edges, 61 communities` (`graphify-out/graph.json`). |
| **Real-Name Sanitization Audit** | `grep` across `services/`, `apps/web/src/`, `README.md` | **PASS (`0` matches)** | All 11 accounts mapped to Tamil flower names (`SI Malligai`, `SI Mullai`, `SI Marutham`, `Insp. Kurinji`, `DSP Vaagai`, `DSP Karthigai`, `Insp. Kanagambaram`, `Adv. Thamarai`, `Auditor Sembaruthi`, `Admin Magizham`, `DSP Senbagam`). |

## 2. Live Verified Inventory
- **OpenAPI Endpoints:** `155`
- **SQLAlchemy ORM Tables:** `64`
- **Append-Only DB Triggers:** `4` (`core_audit_log`, `honeypot_raw_messages`, `core_custody_transfers`, `core_case_dated_notes`)
- **Feature Flags (Default OFF):** `20` (`EXTERNAL_CLOUD_LLM`, `CLOUD_MODEL`, `CRYPTO_PUBLIC_CHAIN` hard-locked OFF)
- **SPA Routes:** `15` (`0` broken links)

## 3. External / Pilot Blockers (Reported Honestly)
- **Stage 11 / S17 `STATION_OFFLINE` Installer & Packet-Capture Proof:** `NOT RUN` (blocked on State IT workstation image `D-7`).
- **PostgreSQL 16 + 3 Separate Zone DBs (`SRD-005`):** Docker/PG16 not installed locally; dev uses `DEV_SQLITE_TEST_MODE=true`.
- **Department Decisions (`D-2`, `D-3`, `D-10`, `TN-D7`):** Public blockchain queries (`CRYPTO_PUBLIC_CHAIN` locked OFF), live Legal Cell templates & court certificate wording (`LEGAL REVIEW REQUIRED`), official TN-50 G.O. codes, and live NCRP/CFCFRMS/bank/telecom/P3 social APIs.
- **Local LLM Bake-off / Tesseract `tam+eng` / Bundled Tamil `.woff2` Fonts:** Pending target hardware & asset bundle.
- **Automated Browser Screenshot QA (`1440×900` / `390×844`):** Pending Chrome remote debugging enablement (`chrome://inspect/#remote-debugging`).
