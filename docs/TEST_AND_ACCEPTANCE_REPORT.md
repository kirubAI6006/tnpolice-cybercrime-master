# TN-CIIP — Test & Acceptance Report

**Date:** 23 December 2026  
**Build Version:** `1.0.0` (Master App Enterprise Architecture — `SH`, `REF`, `M1`, `M2`, `M3`, `M4`, `MB`)  
**Environment:** macOS, Python `3.14.5`, Node `v24.11.1`, `DEV_SQLITE_TEST_MODE=true` (canonical PostgreSQL 16 migration shipped at `services/api/migrations/sql/001_phase1_core_schema.sql`)

## 1. Automated Verification Summary

| Suite / Check | Command | Result | Details |
|---|---|---|---|
| **Backend Unit + RBAC + Guardrails + EA Profiles/Flags/M4/MB/Two-Person** | `cd services/api && python3 -m pytest -v` | **PASS (48/48 in 26.40s)** | All 33 baseline tests + 15 new Master Architecture tests: `T0-1` (`CENTRAL` excludes M2), `T0-2` (`STATION_OFFLINE` excludes M1 & M3), `T0-3` (`MOBILE` loads MB only), `T0-4` (14 approval-gated feature flags default OFF, `EXTERNAL_CLOUD_LLM` hard-locked 403), `T0-5` (unknown profile fails closed), `T0-6`/`S2` (TN-only `50` units `UNVERIFIED`, NCRB 2024 `5793 = 2417 + 3340 + 36`), M4 graph exact reconciliation depth `1..6` + split/merge/cycle + empty offence mapping (`Requires legal review`) + `UNAVAILABLE` national I4C statuses, `MB` IDs-only alerts + kill-switch `< 5s`, `ADR-006` M1 two-person verification (`403 SELF_VERIFICATION_FORBIDDEN`), `R5` zero auto-push M1 → M3, NC-1 cloud LLM block, append-only DB triggers, 25/25 P3 Policy Guard rules, Contact Directory & Internal Messaging |
| **100k-Row CDR Benchmark** | Synthetic pre-header CSV (100,000 rows) | **PASS (9.24s · 10,824 rows/s)** *(prior baseline)* | `accepted=100000 rejected=0` — far faster than `< 5 min` target |
| **Frontend TypeScript Check & Dual Build** | `npm run typecheck && VITE_BASE_PATH=/tnpolice-cybercrime-master/ VITE_STATIC_DEMO=true npm run build && npm run build` | **PASS (0 errors)** | Demo build `30.61s` (`index 314.17 kB`, `M4DashboardPage 10.56 kB`, `AdminAuditPage 8.79 kB`, `staticDemo 18.06 kB`); Local build `26.58s` (`index 315.16 kB`, `M4DashboardPage 10.56 kB`) |
| **Knowledge Graph (AST)** | `graphify . --code-only --no-viz` | **PASS (`810 nodes, 2151 edges, 47 communities`)** | Stored at `graphify-out/graph.json` |

## 2. Missing Governing Documents (Reported Honestly — Not Fabricated)

Three referenced governing documents were **absent** from `/Users/apple/Downloads/TN Police/` during implementation and were **never fabricated**:
1. `ANTIGRAVITY-REQUIREMENTS-Unified-AI-Investigation-Platform.md`
2. `UPDATED-BRD-SRS-Case-Intelligence-Dashboard-M4.md`
3. `DATASET-UNDERSTANDING-NCRB-Districtwise-Cyber-Crimes-2024.md`

All `TN-50` unit counts without verified values in the present source material remain `null` (`UNVERIFIED`). Only documented totals were seeded (`Chennai=1882`, `Avadi=668`, `Coimbatore City=300`, `Railway Chennai=0`, `Railway Trichy=0`), isolated inside the NCRB 2024 reference panel (`5793 = 2417 + 3340 + 36`).

## 3. Open Decisions & External Blockers

- **S17 `STATION_OFFLINE` Installer & Packet Capture:** **BLOCKED** pending target district workstation image & hardware spec.
- **Docker / PostgreSQL 16:** Docker is not installed on this Mac; local runs use `DEV_SQLITE_TEST_MODE=true`. Deploy PG16 with `001_phase1_core_schema.sql` before pilot.
- **Local LLM / Tamil OCR:** Ollama binary exists at `/usr/local/bin/ollama`; model bake-off & Tesseract `tam+eng` training verification pending.
- **External Connectors (Honest Status):** `TELEGRAM`, `WHATSAPP_CLOUD`, `INSTAGRAM_DM`, `FACEBOOK_MESSENGER`, `X_DM` remain `PENDING_APPROVAL` / `RESTRICTED`; national I4C APIs (`NCRP`, `Samanvaya`, `Suspect Registry`, `CFCFRMS`) remain `UNAVAILABLE`.
- **Live Screenshot QA (`1440×900` & `390×844`):** Blocked because Chrome remote debugging port is not enabled (`DevToolsActivePort` missing). Enable at `chrome://inspect/#remote-debugging` to capture automated screenshots.
- **Open Architectural Decisions (`TN-D1..TN-D10` / `OD-01..OD-16`):** Legal offence mapping (`Requires legal review`), M4 severity thresholds (`unset - pending approval`), official Tamil font `.woff2` bundling, and sign-off prior to live deployment.
