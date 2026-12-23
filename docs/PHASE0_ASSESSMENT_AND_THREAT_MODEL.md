# Phase 0 — Repository Assessment, Threat Model & Phase 1 Design

**Document ID:** `TN-CIIP-P0-001`  
**Date:** 23 December 2026  
**Governing Authority:** `Updated_Tamil_Nadu_Cyber_Crime_Platform_BRD_Antigravity_Prompt_v2.md` (Sections 32 & 33.1–33.7)  
**Scope:** Version 1 — **Tamil Nadu Only** (`state_code = "TN"`). Multi-state is an architectural config capability only, not a V1 feature.

---

## 1. Repository Assessment (Actual State — Existing Code Preserved)

### 1.1 Actual Stack
- **Backend:** FastAPI + SQLAlchemy 2 + Pydantic v2 + bcrypt + python-jose (JWT) + openpyxl + ReportLab + stdlib zipfile OOXML DOCX (`services/api/`). Python `3.14.5`.
- **Database:** PostgreSQL 16 canonical schema (`services/api/migrations/sql/001_phase1_core_schema.sql`). Local dev/CI uses explicit `DEV_SQLITE_TEST_MODE=true` with SQLite `BEFORE UPDATE` / `BEFORE DELETE` immutability triggers because Docker is not installed on this workstation.
- **Frontend:** React 19 + TypeScript + Vite 6 + Tailwind CSS + Recharts + Lucide icons + PWA (`manifest.webmanifest`, `sw.js`). Node `v24.11.1`.
- **Local AI:** Ollama binary present at `/usr/local/bin/ollama` (offline deterministic SQL/rules fallback active when daemon/model unavailable). Zero cloud LLM SDKs/imports (`NC-1`).
- **Tests:** `48/48` pytest passing (`test_tnciip_suite.py` + `test_master_architecture.py`).

### 1.2 Existing Structure & Reusable Components
| Layer | Path | Status | Reusable? |
|---|---|---|---|
| Core Auth / RBAC / Audit / Flags / Profiles | `services/api/app/core/{auth,audit,db,evidence,flags,llm_gateway,models,profiles,rules,comms}.py` | Working & Tested | **YES** — foundation extended for §32 stations |
| Reference Data (TN-50 + NCRB 2024) | `services/api/app/modules/ref/router.py` | Working (`UNVERIFIED` / isolated `5793` baseline) | **YES** |
| P1 Cyber Patrolling (`M1`) | `services/api/app/modules/patrol/` | Working (HITL gate + ADR-006 two-person verify + zero auto-push to M3) | **YES** — keep intact, do not overwrite |
| P2 Air-Gapped Investigation (`M2`) | `services/api/app/modules/investigate/` | Working (loopback-only, mobile 403, Admin 403, read-only folder, CDR/Bank/IPDR, citations, docgen) | **YES** — keep offline boundary |
| P3 Interactive Honeypots (`M3`) | `services/api/app/modules/honeypot/` | Working (25/25 Policy Guard, immutable raw msgs, mocksites A/B, truthful connector statuses) | **YES** — keep gated |
| M4 Case Intelligence (`M4`) | `services/api/app/modules/dashboard/` | Working (exact Decimal flow graph depth 1–6, empty offence mapping, `UNAVAILABLE` I4C status) | **YES** |
| Mobile Companion (`MB`) | `services/api/app/modules/mobile/router.py` | Working (IDs-only alerts, kill-switch `< 5s`) | **YES** |
| Web Shell & Responsive PWA | `apps/web/src/core/`, `apps/web/src/modules/` | Working (TN Police palette, EN/தமிழ், code-split, static demo adapter for GitHub Pages) | **YES** |

### 1.3 Gaps, Defects & Security Risks Identified Before Phase 1
1. **Gap G1 (Immutable Station IDs):** `core_users.station_name` is free text only. No `core_stations` master table with immutable `station_id`, config versioning, verification metadata, or supervisory relationships (§32.2).
2. **Gap G2 (Backend Station/Jurisdiction Isolation):** Existing modules enforce `role` and `loopback` checks, but no common case entity isolates records by `station_id` + `assignment` + time-bounded `core_cross_station_shares` (§32.5).
3. **Gap G3 (Centrally Versioned Common Template & 12-Stage Lifecycle):** No `core_template_versions` pinning historical cases/reports to their original template version (§32.4).
4. **Risk R1 (Demo Static Adapter Parity):** GitHub Pages static preview (`staticDemo.ts`) must mirror new `/api/core/stations*` and `/api/core/common-cases*` endpoints with explicit `SYNTHETIC_DEMO` labels so static deployments never show `HTTP 405` or imply live police data.
5. **Risk R2 (SQLite Dev vs PG16):** Dev/CI runs SQLite; production pilot **must** deploy PostgreSQL 16 with row-level & trigger enforcement verified.
6. **Risk R3 (Missing Governing Docs & Unverified Station Data):** 3 referenced docs were absent from `/Users/apple/Downloads/TN Police/` (`ANTIGRAVITY-REQUIREMENTS-...md`, `UPDATED-BRD-SRS-...M4.md`, `DATASET-UNDERSTANDING-NCRB-...md`); all official station codes/addresses/contacts remain `null` / `UNVERIFIED` until verified from official TN Police publications.
7. **Defect D1 (Legacy Route Warning):** `graphify` reported a partial AST parse note in `apps/web/src/core/LoginPage.tsx` line 83 (non-blocking; TypeScript `tsc --noEmit` passes with 0 errors).

---

## 2. Deployment-Zone & Trust-Boundary Design

| Profile | Modules Loaded | Network Boundary | Primary Surface |
|---|---|---|---|
| `CENTRAL` | `SH`, `REF`, `M1`, `M3` (flag OFF), `M4-central`, `MB` API | Controlled-egress Zone A/C | Web Console (HQ / authorised) |
| `STATION_OFFLINE` | `SH`, `REF` (subset), `M2`, `M4-station-case` | **Air-gapped (`127.0.0.1` loopback)**; zero outbound | Desktop Workstation |
| `MOBILE` | `SH`, `MB` only | Authenticated TLS; IDs-only alerts | Mobile PWA / Companion |
| `UNIFIED_LOCAL` | All (local preview only, M2 still loopback-guarded) | Localhost `127.0.0.1` | Developer / Demo Evaluation |

**Non-negotiable separation:** No unrestricted shared database across P1, P2, and P3. Cross-module references exchange metadata/case IDs only with audit events.

---

## 3. Threat Model (STRIDE — Phase 0 / 1 Focus)

| Threat | Category | Affected Asset | Mitigation Implemented / Planned |
|---|---|---|---|
| Officer in Station A reads/modifies Station B case by guessing `case_id` | Spoofing / Elevation | `core_common_cases` | Backend checks `station_id` membership + `SUPERVISOR_SCOPE` + active non-expired `core_cross_station_shares`; returns `403 STATION_ACCESS_DENIED` and logs `CROSS_STATION_ACCESS_DENIED`. |
| Station renamed or re-coded breaks historical ownership/ACL | Tampering | `core_stations` | `station_id` is immutable PK; `station_name` is display-only. `PATCH` increments `config_version` and appends `config_history_json`. |
| Central template update silently rewrites old investigation reports | Tampering / Repudiation | `core_common_cases`, `core_case_workflow_events` | Cases pin `template_id` + `template_version` at creation; publishing v2 marks v1 `is_latest=false` without mutating existing rows. |
| Expired or revoked cross-station share keeps granting access | Elevation | `core_cross_station_shares` | Every read checks `is_revoked == false` and `(expires_at is null or expires_at > now_utc)`. |
| Non-TN operational data loaded in V1 | Scope / Compliance | `core_stations` | `POST /api/core/stations` rejects `state_code != "TN"` (`400 TN_ONLY_VERSION_1`). |
| Fabricated police contact/station code presented as live official data | Integrity / Legal | `core_stations`, `core_directory` | Every synthetic record carries `data_origin="SYNTHETIC_DEMO"` and `verification_status="UNVERIFIED"`; UI renders explicit badge. |
| Audit log tampering or silent deletion | Repudiation | `core_audit_log` | SHA-256 hash chain + DB `BEFORE UPDATE` / `BEFORE DELETE` immutability triggers. |
| Cloud LLM / telemetry exfiltration of evidence | Info Disclosure | P1/P2/P3 | `llm_gateway.py` blocks cloud endpoints; `EXTERNAL_CLOUD_LLM` flag permanently locked `403`. |
| Mobile device leaks victim PII / P2 case content | Info Disclosure | `MB`, `P2` | `/api/mb/alerts` returns IDs-only (`id, module, type, severity`); P2 returns `403 ZONE_B_MOBILE_BLOCKED` on mobile surface headers. |

---

## 4. Data Classification Matrix

| Class | Examples | Allowed Zones | Mobile Exposure | Audit Required |
|---|---|---|---|---|
| `PUBLIC` | Safety advisories, helpline info, public safeguards | Web/Public | Yes | Publish/Edit |
| `SYNTHETIC_DEMO` | `SYN-TN-CHN-01`, `SYN-TN-MDU-01`, demo complaints/CDR | Local/GitHub Pages | Yes (labelled) | Seed/Read |
| `INTERNAL_OPERATIONAL` | Station master config, templates, workflow metadata, officer directory | `CENTRAL`, `STATION_OFFLINE` | Metadata only | Create/Update/Export |
| `RESTRICTED_EVIDENCE` | Raw CDR/IPDR/Bank files, raw honeypot msgs, case narratives, citizen PII | P2: `STATION_OFFLINE` only; P3: controlled Zone C | **NO** (IDs-only alerts) | Every access/share/export |

---

## 5. Tamil Nadu Official-Source Verification Plan

| Dataset | Official Source Required | Current Status | Rule |
|---|---|---|---|
| Cyber Crime Police Station list, codes & jurisdictions | TN Police Cyber Crime Wing / Home Dept G.O. | `UNVERIFIED` (synthetic demo pair only: `SYN-TN-CHN-01`, `SYN-TN-MDU-01`) | Do not invent station codes, addresses, or phone numbers. |
| Administrative hierarchy (Districts / Commissionerates / Ranges / Zones) | TN Police / TN Govt official notifications | `UNVERIFIED` | Configurable via `core_stations`; no hardcoded historical hierarchy claimed as current. |
| Official police contact directory | Verified nodal officer submission + DSP approval | `UNVERIFIED` (demo seed only) | Mark `last_verified_at` & `source_ref` on verification. |
| NCRB 2024 TN baseline | Published NCRB Crime in India 2024 | Reference panel only (`5793 = 2417 + 3340 + 36`; 5 documented units, 45 `null`) | Never sum with operational cases; never fabricate missing counts. |
| Offence / legal section mapping | TN Legal Cell / Public Prosecutor sign-off | Empty (`Requires legal review`) | No automated guilt/statutory determination (`§33.5.12`). |

---

## 6. Role & Permission Matrix (Phase 1 Common Platform)

| Role | Station Config | Templates | Common Cases Read | Common Cases Transition | Cross-Station Share Grant | P2 Raw Evidence | Audit Read |
|---|---|---|---|---|---|---|---|
| `ADMIN` | Create / Update / Deactivate | Publish New Version | Metadata count only (strict no raw P2) | No | No (config only) | **403 Forbidden** | Yes |
| `SUPERVISOR` | Read (own scope) | Read | Assigned stations in `SUPERVISOR_SCOPE` + active shares | Yes (in scope) | Yes (from own scope) | Read (loopback only) | Yes |
| `INVESTIGATING_OFFICER` | Read (own station) | Read | Own station + active shares targeting own station | Yes (own station) | Request / owner grant | Yes (loopback only) | Own events |
| `PATROL_ANALYST` | Read (own station) | Read | Own station + active shares | Own station intake | No | **403 Forbidden** | Own events |
| `LEGAL_CELL` / `LEGAL_REVIEWER` | Read | Read | `STATE_WIDE_VIEW` (approved legal scope) | Legal Review stage | No | Advisory only | Yes |
| `AUDITOR` | Read | Read | Metadata / audit only | No | No | **403 Forbidden** | Yes (Full) |

*(Roles expanded with `VERIFYING_OFFICER`, `APPROVING_AUTHORITY`, `ANALYST` already registered in `app/core/auth.py`.)*

---

## 7. Common 12-Stage Investigation Lifecycle & Template Design (§32.3–32.4)

**Common Standard Template:** `TPL-TN-CCPS` (initial version `1.0.0`)
- **15 Standard Modules:** Station Dashboard, Case Management, Cyber Intelligence, Cyber Patrolling, AI Investigation Workspace (P2 offline boundary preserved), Financial Trail Analysis, Digital Evidence, Entity and Relationship Intelligence, Digital Engagement and Profiling, Internal Collaboration, Legal and Forensic Support, Reports and Approvals, Notifications, Police Directory, Audit.
- **12 Standard Lifecycle Stages:**
  1. `INTELLIGENCE_COMPLAINT`
  2. `VERIFICATION`
  3. `CASE_REGISTRATION_OR_LINKING`
  4. `ASSIGNMENT`
  5. `EVIDENCE_COLLECTION`
  6. `EVIDENCE_ANALYSIS`
  7. `FINANCIAL_TRAIL_INVESTIGATION`
  8. `INVESTIGATION_ACTIONS`
  9. `LEGAL_REVIEW`
  10. `REPORT_PREPARATION`
  11. `SUPERVISORY_APPROVAL`
  12. `CLOSURE`
- **13 Standard Versioned Forms:** Complaint/Intelligence Intake, Case Information, Suspect/Entity Records, Evidence Inventory, Financial Analysis, Bank/Telecom Request Drafts, Digital Evidence Analysis, Chronology, Progress Report, Legal Review, AI Validation, Supervisory Approval, Closure.
