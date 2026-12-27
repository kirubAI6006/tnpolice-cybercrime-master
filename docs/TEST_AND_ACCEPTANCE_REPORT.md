# TN-CIIP — Test & Acceptance Report

**Date:** 27 December 2026  
**Build Version:** `1.1.0` (Master App Enterprise Architecture + Money Trail / Hold / Recover + Phases 1–7 + Gokul P1/P2 Native Parity + Audit Review Pack)  
**Environment:** macOS, Python `3.14.5`, Node `v24.11.1`, `DEV_SQLITE_TEST_MODE=true` (canonical PG16 SQL at `services/api/migrations/sql/001_phase1_core_schema.sql` + Alembic baseline at `services/api/migrations/alembic/versions/0001_baseline_schema.py`)

## 1. Automated Verification Summary

| Suite / Check | Command | Result | Verified Scope |
|---|---|---|---|
| **Full Backend Suite (11 test files)** | `cd services/api && python3 -m pytest -v` | **PASS (`80/80` in `18.07s`)** | `test_tnciip_suite.py` (25/25 P3 Policy Guard, NC-1 cloud block, SSRF, P1 HITL, P2 loopback/mobile/admin 403, audit trigger, directory/messages), `test_master_architecture.py` (T0-1..T0-6, M4 layers 1–6 Decimal reconciliation, MB IDs-only + kill-switch < 5s, M1 two-person), `test_station_template.py` (ST-1..10), `test_phase2_station_ops.py` (SLA, versioned forms, 2-person approval, PDF/DOCX SHA-256), `test_phase3_workbench.py` (KB, 6-tag epistemic provenance, 5 views), `test_phase7_governance.py` (consultations, AI report validator, citizen intake privacy, advisories), `test_frd_complete_gaps.py` (FR-FIN-01..12, duplicates, redacted export, MFA stub, CSV mapping, attachment scan), `test_trail_layers.py` (L0→L4 origins/terminals, splits/merges/cycles, isolation), `test_non_blockers.py` (custody DB trigger, signed package tamper verify, financial CSV import/rejects, prompt-injection guard, Prometheus `/metrics`, legal hold, §08.8 validator, P2 rejects, 1k-row CDR scale test, Alembic files), `test_money_trail_phases.py` (Stage 0–12 + 50-Q unanswerable refusal benchmark), `test_phases_1_to_7.py` (Financial intake, Bank/Telecom/Crypto/Geo, 10 AI specialists, 21-section report, 12-category Help Centre CMS), `test_gokul_p1_p2_parity.py` (6-Agent Patrol pipeline, live scoring rules & thresholds, NCRP demo template, CDR↔Bank `±15/30/60m` correlation + FR-8.6 banner, CoWork next steps + case memory notes, FR-10.1 on-demand legal reveal, BNSS §94/106 draft generation, Admin 403). |
| **Frontend TypeScript Check** | `cd apps/web && npm run typecheck` | **PASS (`0` errors)** | Full strict TypeScript check across all modules (`PatrolPage`, `InvestigatePage`, `AppShell`, `navRegistry`, `staticDemo`). |
| **GitHub Pages Static Demo Build** | `VITE_BASE_PATH=/tnpolice-cybercrime-master/ VITE_STATIC_DEMO=true npm run build` | **PASS** | All chunks built cleanly with full P1/P2 interactive static demo parity. |
| **Local Production Build** | `npm run build` | **PASS (`5.91s`)** | Clean Vite production bundle. |
| **Real-Name Sanitization Audit** | `grep` across `services/`, `apps/web/src/`, `README.md` | **PASS (`0` matches)** | All 11 accounts mapped to Tamil flower names (`SI Malligai`, `SI Mullai`, `SI Marutham`, `Insp. Kurinji`, `DSP Vaagai`, `DSP Karthigai`, `Insp. Kanagambaram`, `Adv. Thamarai`, `Auditor Sembaruthi`, `Admin Magizham`, `DSP Senbagam`). |

## 2. Live Verified Inventory
- **OpenAPI Endpoints:** `181`
- **SQLAlchemy ORM Tables:** `70`
- **Append-Only DB Triggers:** `4` (`core_audit_log`, `honeypot_raw_messages`, `core_custody_transfers`, `core_case_dated_notes`)
- **Feature Flags (Default OFF):** `20` (`EXTERNAL_CLOUD_LLM`, `CLOUD_MODEL`, `CRYPTO_PUBLIC_CHAIN` hard-locked OFF)
- **SPA Routes:** `16` (`0` broken links)

## 3. External / Pilot Blockers (Reported Honestly)
- **Stage 11 / S17 `STATION_OFFLINE` Installer & Packet-Capture Proof:** `NOT RUN` (blocked on State IT workstation image `D-7`).
- **PostgreSQL 16 + 3 Separate Zone DBs (`SRD-005`):** Docker/PG16 not installed locally; dev uses `DEV_SQLITE_TEST_MODE=true`.
- **Department Decisions (`D-2`, `D-3`, `D-10`, `TN-D7`):** Public blockchain queries (`CRYPTO_PUBLIC_CHAIN` locked OFF), live Legal Cell templates & court certificate wording (`LEGAL REVIEW REQUIRED`), official TN-50 G.O. codes, and live NCRP/CFCFRMS/bank/telecom/P3 social APIs.
- **Local LLM Bake-off / Tesseract `tam+eng` / Bundled Tamil `.woff2` Fonts:** Pending target hardware & asset bundle.
- **Automated Browser Screenshot QA (`1440×900` / `390×844`):** Pending Chrome remote debugging enablement (`chrome://inspect/#remote-debugging`).
