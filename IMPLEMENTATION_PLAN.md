# TN-CIIP — Master Implementation Plan (Phase-Gated)

**Document ID:** `TN-CIIP-PLAN-001`  
**Version:** 1.0  
**Date:** 21 December 2026  
**Status:** **AWAITING USER APPROVAL** (no application code written yet)  
**Target Directory:** `/Users/apple/projects/tnpolice-ciip/` (new unified project; keeps `tnpolice-01`, `tnpolice-02`, `tnpolice-03`, and `tnpolice-cybercrime-master` intact as source references)

---

## 1. Source Baseline & Reuse Strategy

All three sibling repos already contain working prototypes. Rather than rewriting from scratch or destroying working repos, TN-CIIP harmonizes their strongest verified modules into one cohesive, TN Police–themed, web + mobile-PWA + P2-offline-desktop platform:

| Source Repo | Reusable Assets Identified | Key Gaps Harmonized in TN-CIIP |
|---|---|---|
| `tnpolice-01-cyber-patrolling` (P1) | FastAPI NCRP importer, regex/context/LLM extraction pipeline, matcher, SSRF guard, scoring engine + `payment_v1.yaml` / `website_v1.yaml`, rule classifier, notice DOCX builder, monitoring, export | Unified TN Police Navy/Crimson/Brass theme (replacing yellow/black), mobile swipeable triage/bottom-nav PWA, bilingual `en`/`ta` i18n, shared audit hash chain |
| `tnpolice-02-cyber-investigation` (P2) | bcrypt auth, strict Admin 403 block, read-only folder intake + SHA-256, CDR/IPDR/CAF/Bank parsers, OCR service, SQL query library, chat engine + validator, crosscase linker, docgen, anonymiser, Tauri desktop config | Unified design system + Noto Sans Tamil bundled locally, explicit Zone B loopback-only mode (`127.0.0.1`), PostgreSQL 16 schema parity (`001_phase1_core_schema.sql`), honest status card on remote web/mobile (zero remote raw evidence leakage) |
| `tnpolice-03-cyber-honeypots` (P3) | Governance Guard (`check_outbound`/`check_inbound`), RBAC + TOTP hooks, webhook HMAC verification, hash-chained audit, `BasePlatformConnector` + honest status registry, LangGraph 4-agent workflow, extraction/correlation/profiling, mocksites (`site_a.html`, `site_b.html`), **official TN Police CSS palette (`#0B1F3A`, `#9B1C1C`, `#B47B1A`)** | Upgraded into unified monorepo shell, React 19 + TanStack Query + React Router + shadcn/ui component tokens, full mobile PWA controls (pause/stop/takeover), WebSocket live status, cross-module indicator index |

### Key Conflicts Resolved from Master Specs
1. **P2 Database:** PostgreSQL 16 is mandatory for P2 production/acceptance (per `Final_Cybercrime_Intelligence_Platform_Requirements_Antigravity.md` §2.3 & `001_phase1_core_schema.sql`). For isolated local unit tests / zero-Docker preview, SQLite may run ONLY via explicit `DEV_SQLITE_TEST_MODE=true` banner — never silently.
2. **Web & Mobile vs P2 Air-Gap:** Per §21 of `Final_Cybercrime_Intelligence_Platform_Requirements_Antigravity.md`, **Mobile PWA + Remote Web deliver P1 + P3 + Shared Admin/Governance**. P2 evidence/chat/parsing is **strictly Zone B local desktop (`127.0.0.1`)**. When opened in local-station preview mode on `127.0.0.1`, P2 Desktop UI route renders inside the shared shell with explicit `ZONE B · LOOPBACK ONLY` lock indicator; remotely/on mobile, `/investigate` shows ONLY an offline-zone status notice (zero raw case data, zero API exposure).
3. **Color Theme Harmonization:** Master spec mentions yellow/black in P1/P2 drafts; user explicitly requested **Tamil Nadu Police color theme**. Standardize on P3's official TN Police palette (`#0B1F3A` Navy, `#9B1C1C` Crest Crimson, `#B47B1A`/`#D4A23C` Brass/Gold, `#F6F5F0` Khaki Parchment). No purple/violet, no gradients/glows.
4. **Ports (zero collision with existing sibling apps):**
   - Existing siblings: P1 `8000`/`5173`, P2 `8002`/`5174`, P3 `8003`/dev.
   - New TN-CIIP local dev: Unified API Gateway **`127.0.0.1:8080`**, P2 Isolated Local API **`127.0.0.1:8082`** (separate process/zone option), Unified Web/Mobile PWA **`127.0.0.1:5175`**.

---

## 2. Phase-Gated Implementation Roadmap

Do not proceed to the next phase until the verification gate of the current phase passes.

| Phase | Scope | Key Deliverables | Exit Gate |
|---|---|---|---|
| **Phase 0 (NOW)** | Docs & Architecture Baseline | `AGENTS.md`, `README.md`, `IMPLEMENTATION_PLAN.md`, all 9 docs under `docs/`, `graphify` doc knowledge graph | User review & approval of plan + open decisions |
| **Phase 1** | Shared Core Foundation, DB Schema, Auth/RBAC & Design System Shell | Monorepo scaffold (`services/api`, `apps/web`, `config/rules`, `packages/shared-contracts`), `001_phase1_core_schema.sql` + Alembic migrations (`core`, `patrol`, `investigate`, `honeypot`), append-only trigger + SHA-256 hash-chained audit, bcrypt + JWT + 30m inactivity lock, local Ollama gateway (`llm_gateway.py`), React 19 + Tailwind v4 + shadcn/ui shell with TN Police theme, `i18next` (`en`/`ta`), PWA manifest + icons + safe service worker, responsive sidebar (desktop) + bottom tab bar (mobile `<768px`) | `pytest` RBAC + audit immutability + hash-chain verify pass; `tsc` + `vite build` green; desktop `1440px` + mobile `390px` shell rendered & verified |
| **Phase 2** | **P1 — Cyber Patrolling (`patrol`)** | Adapt P1 services: NCRP XLSX/CSV ingest, regex+NLP+local-LLM IOC extractor with spans, `pg_trgm`/Levenshtein correlation, SSRF-guarded passive capture + SHA-256, domain intel adapters (honest offline states), 16 payment red flags + configurable YAML rules (`website_v1.yaml`, `payment_v1.yaml`), 21-category classifier, HITL verification workbench (web + mobile triage), Recharts risk breakdown + infra cluster view, Section 79(3)(b) DOCX/PDF generator (blocked unless `CONFIRMED`), monitoring alerts + CSV/XLSX export | NCRP sample import → IOC extraction → score decomposition → HITL gate block/pass → Sec 79(3)(b) notice DOCX/PDF verified; mobile triage view verified |
| **Phase 3** | **P2 — Investigation CoWork (`investigate`)** | Isolated Zone B router/service (`127.0.0.1` guard, strict `ADMIN` 403 block), case CRUD + 1:1 read-only folder bind + SHA-256, file inventory + IO confirm, CDR/IPDR/CAF/Bank parsers with row provenance & rejected-row table, optional IO-triggered OCR metadata/confidence, SQL-first bilingual chat (`ta`/`en`/mixed) with `[Case | File | Row/Page]` citations & refusal guard, numeric-token validator, "What next?" guidance, on-request-only advisory legal panel, versioned DOCX/PDF/TXT docgen (no placeholders, exact report disclaimer), Admin PII anonymiser + offline desktop wrapper config (`apps/p2-desktop`) | Admin 403 test, read-only folder invariance test, refusal/fabrication tests, legal-gate test, zero-placeholder test, remote-mobile block test pass |
| **Phase 4** | **P3 — Interactive Honeypots (`honeypot`)** | Adapt P3 services: encrypted credential ref contract, `BasePlatformConnector` + honest status matrix (`CONNECTED` / `RESTRICTED` / `PENDING_APPROVAL` / `ERROR`), Telegram & WhatsApp adapter implementations (live when env creds provided, honest `PENDING_APPROVAL` otherwise), adaptive e-commerce DOM agent tested against `mocksites/site_a.html` & `site_b.html`, 4-agent orchestration (Conversation, Extraction with `OBSERVED`/`CLAIMED`/`INFERRED`, Correlation, Profiling), Policy Guard (25 forbidden-action blocks), append-only `raw_messages`, real-time WebSocket inbox + persistent Crimson **Kill-Switch / Pause / Takeover** (web + mobile), SHA-256 PDF/CSV/XLSX evidence bundle export | 25/25 Policy Guard tests pass; mocksites A & B adaptive test pass; kill-switch `<dialog>` audit confirmation works on web + mobile; honest connector matrix verified |
| **Phase 5** | **Cross-Module Indicator Exchange, HQ Dashboard & Mobile PWA Polish** | Authorized `core.indicator_index` search (phone/UPI/domain/bank/IP) respecting RBAC & case isolation, unified HQ Command Dashboard (district/module KPIs, pending HITL approvals, active honeypot alerts), PWA installability audit, service-worker no-cache check on `/api/*`, offline fallback screen, `env(safe-area-inset-*)`, 44px touch-target audit | Cross-module link search test passes; PWA manifest & no-cache SW verified; zero horizontal overflow at `320px`, `375px`, `390px`, `768px`, `1024px`, `1440px` |
| **Phase 6** | **Hardening, Security, Air-Gap & Full Browser Validation** | Start local backend + frontend, drive real browser checks (desktop `1440×900`, tablet `768×1024`, mobile `390×844` + `375×812`) with screenshots & accessibility audit (keyboard nav, focus rings, contrast, ARIA, Tamil text wrap, `prefers-reduced-motion`), OWASP/SSRF/path-traversal/upload tests, final `TEST_AND_ACCEPTANCE_REPORT.md` | Full `pytest` green; `tsc`/`build` green; zero critical UI/a11y/overflow defects across web & mobile |
| **Phase 7** | **Handover & Documentation Finalization** | Update traceability statuses to real tested outcomes, `RUNBOOK.md`, `MODEL_CARD.md`, `CONNECTORS.md`, local backup/restore guide, offline packaging guide (`apps/p2-desktop`), known limitations register | Final review sign-off by user |

---

## 3. Upfront Permission & Approval Checklist

User requested: *"take all the permission at once and proceed step by step and run it locally to view and validate the changes"*.  
Before Phase 1 starts, confirm the following in one reply:

1. **Workspace Location:** Approve creating new unified directory `/Users/apple/projects/tnpolice-ciip/` (keeping `tnpolice-01/02/03` & `tnpolice-cybercrime-master` untouched)?
2. **Local Preview Database:** Approve running local dev preview with SQLite fallback (`DEV_SQLITE_TEST_MODE=true` clearly flagged) when PostgreSQL 16 service is unavailable locally, while keeping full PostgreSQL 16 `001_phase1_core_schema.sql` + Alembic migrations + triggers ready for Docker/production? *(Or should we start local Docker PostgreSQL 16?)*
3. **Demo Data & Auth:** Approve synthetic seeded demo accounts (`patrol@demo.local`, `io@demo.local`, `supervisor@demo.local`, `legal@demo.local`, `admin@demo.local`, password via `.env` / default `ChangeMe-Demo-2026`) and synthetic NCRP/CDR/IPDR/CAF/Bank/Honeypot fixtures for local validation?
4. **Live Connectors & Ollama:** Confirm whether local Ollama / Telegram / WhatsApp credentials are configured on this machine — otherwise all unconfigured external connectors/feeds display honest `PENDING_APPROVAL` / `NOT_RUN_OFFLINE` status per `NC-12`.
5. **Implementation Scope:** Approve executing Phases 1 → 6 continuously step-by-step after this sign-off, installing required npm/pip packages inside `tnpolice-ciip/`, running local dev servers (`127.0.0.1:8080`, `127.0.0.1:5175`), and validating both web + mobile browser views?
6. **Optional P1 High-Impact Mobile Approval:** Confirm spec rule (`brd.md` §7.5 vs `TN-S4C` §5): should mobile allow **triage + remarks + flag for web** only (stricter `brd.md` gate — recommended) while **final notice generation & engagement start remain web-only**?

---

## 4. Risks & Mitigations During Build

| Risk | Mitigation |
|---|---|
| Cross-zone leakage (P2 → remote/mobile) | Strict API router guard (`ZONE_MODE=LOOPBACK`), mobile/remote UI blocks raw P2 routes, automated test asserts remote host denied |
| Local PostgreSQL / Docker unavailable on dev machine | Provide canonical PG16 SQL + Alembic migrations + trigger tests; explicit dev-mode SQLite banner only if PG unreachable |
| Tamil font missing offline | Bundle `Noto Sans Tamil` font files/fallback stack cleanly in `apps/web/public/fonts/` (no external CDN requirement for offline P2) |
| Large monolithic components | Split feature modules cleanly under `apps/web/src/modules/{core,patrol,investigate,honeypot}/` |
| Hallucinated status for live APIs | Enforce `IntegrationStatus` enum (`CONNECTED`, `RESTRICTED`, `PENDING_APPROVAL`, `ERROR`, `NOT_RUN_OFFLINE`) on every connector and enrichment card |
