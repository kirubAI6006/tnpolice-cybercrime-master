# TN-CIIP — Test & Acceptance Report

**Date:** 21 December 2026  
**Build Version:** `1.0.0` (Phase 1–6 baseline implemented)  
**Environment:** macOS, Python `3.14.5`, Node `v24.11.1`, `DEV_SQLITE_TEST_MODE=true` (canonical PostgreSQL 16 migration shipped at `services/api/migrations/sql/001_phase1_core_schema.sql`)

## 1. Automated Verification Summary

| Suite / Check | Command | Result | Details |
|---|---|---|---|
| **Backend Unit + RBAC + Guardrails + Integration** | `cd services/api && python3 -m pytest -v` | **PASS (32/32 in 3.86s)** | NC-1 cloud LLM block, append-only DB triggers (`core_audit_log` & `honeypot_raw_messages`), hash-chain verify, SSRF guard, P1 NCRP import + HITL 409 gate + mobile flag-for-web gate + PDF/DOCX Sec 79(3)(b) + XLSX/graph/indicators/monitor, P2 ADMIN 403 + MOBILE_PWA 403 + read-only invariance + rejected row tracking + CDR citation + exact refusal + explicit-only legal advisory + versioned PDF v1/v2 + records/common-links/anonymise JSONL, all **25/25 P3 Policy Guard rules**, adaptive mocksites A/B inspection, kill-switch halt, CSV/XLSX/PDF export, profiles, cross-module IOC search (`PATROL` + `HONEYPOT`) |
| **100k-Row CDR Benchmark** | Synthetic pre-header CSV (100,000 rows) | **PASS (9.24s · 10,824 rows/s)** | `accepted=100000 rejected=0` — far faster than `< 5 min` target |
| **Frontend TypeScript Check** | `cd apps/web && npm run typecheck` | **PASS (0 errors)** | Strict TypeScript across Core, Public Info, P1, P2, P3, i18n, UI primitives |
| **Frontend Production Bundle (Code-Split)** | `cd apps/web && npm run build` | **PASS (4.67s)** | Main `index.js` **310.25 kB (gzip 97.06 kB)** — zero chunk-size warnings. Lazy routes: `Search 2.21 kB`, `Dashboard 6.77 kB`, `AdminAudit 7.12 kB`, `Honeypot 17.58 kB`, `Investigate 17.89 kB`, `Patrol 452.02 kB` |
| **Backend Server Startup** | `uvicorn app.main:app --host 127.0.0.1 --port 8080` | **PASS (Running)** | `Application startup complete.` Seeded synthetic demo DB cleanly |
| **Frontend Dev Server Startup** | `npm run dev` (`127.0.0.1:5175`) | **PASS (Running)** | `VITE v6.4.6 ready` proxying `/api` → `127.0.0.1:8080` |
| **Knowledge Graph (AST)** | `graphify . --code-only --no-viz` | See `graphify-out/GRAPH_REPORT.md` | Indexes Python & TypeScript source files |

## 2. Live Browser Validation (Pending User Chrome Remote Debugging)

- **Attempted:** Invoked Chrome DevTools browser validation on `http://127.0.0.1:5175` for Desktop (`1440×900`), Mobile (`390×844`), Tamil switch, P1/P2/P3 interactive flows, Kill-Switch modal, and P2 air-gap notice.
- **Blocked:** Chrome remote debugging port not enabled (`DevToolsActivePort` missing at `/Users/apple/Library/Application Support/Google/Chrome/DevToolsActivePort`).
- **Action to complete visual QA:** Enable remote debugging in Chrome at `chrome://inspect/#remote-debugging` (or open `http://127.0.0.1:5175` directly in desktop + mobile DevTools emulator).

## 3. Known Limitations / Production Gates Remaining

1. **Database Engine:** Local preview runs `DEV_SQLITE_TEST_MODE=true` because Docker is not installed on this machine. Run `docker compose up -d postgres` / PostgreSQL 16 with `001_phase1_core_schema.sql` before any operational pilot.
2. **External APIs (Honest Status):** `TELEGRAM`, `WHATSAPP_CLOUD`, `INSTAGRAM_DM`, `FACEBOOK_MESSENGER`, `X_DM` show `PENDING_APPROVAL` / `RESTRICTED` until authorised credentials are provisioned. `LOCAL_MOCKSITE` runs synthetic storefronts `site_a.html` & `site_b.html`.
3. **Local LLM:** Ollama binary exists at `/usr/local/bin/ollama`; deterministic SQL/rule pipelines operate seamlessly when daemon/model is offline (`NOT_RUN_OFFLINE`).
4. **Bundle Optimization:** Vite reports main JS chunk `786 kB` (`>500 kB`); code-splitting routes via `React.lazy` recommended before production rollout.
5. **Tamil Font Offline Asset:** UI falls back cleanly to system `Noto Sans Tamil` / Tamil glyphs; bundle `.woff2` files into `apps/web/public/fonts/` before air-gapped district workstation packaging.
6. **Legal & Security Sign-Off:** Complete items `OD-01..OD-16` in `OPEN_DECISIONS.md` prior to live police deployment.
