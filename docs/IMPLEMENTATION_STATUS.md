# TN-CIIP — Implementation Status Register

**Last Updated:** 25 December 2026  
**Branch / Head:** `main` (`origin/main`)  
**Verified Metrics:** `155` OpenAPI paths · `64` ORM tables · `75/75` pytest passing · `15` SPA routes (`0` broken links) · `11` Tamil-flower demo accounts · `4` append-only DB triggers

---

## 1. Completed & Verified Modules

| Module / Track | Status | Key Commits | Verification |
|---|---|---|---|
| **Core Platform (P1 Patrol, P2 Investigate, P3 Honeypot, Auth, Audit)** | **DONE** | `9a31933`, `d79bf01` | `test_tnciip_suite.py` (25/25 P3 rules, NC-1, SSRF, loopback/mobile/admin 403, audit trigger) |
| **Master App Enterprise Architecture (`CENTRAL`/`STATION_OFFLINE`/`MOBILE`, Flags, TN-50, NCRB 2024, M4, MB)** | **DONE** | `c11e54b` | `test_master_architecture.py` (T0-1..T0-6, M4 layers 1–6, MB <5s kill-switch, M1 2-person) |
| **Station Template v1.0.0, Ops, SLA, 13 Versioned Forms, Redacted Exports** | **DONE** | `9f16aa7`, `a9e50dd`, `5d6af6a` | `test_station_template.py`, `test_phase2_station_ops.py`, `test_frd_complete_gaps.py` |
| **5-View Investigation Workbench, 6-Tag Epistemic Provenance, KB, Phase 7 Governance & Citizen Portal** | **DONE** | `441e389`, `c2ac8bb`, `fcd4f76` | `test_phase3_workbench.py`, `test_phase7_governance.py` |
| **Unified Top-Right Switcher, Alerts Bell, Kaval Ops (Tracks 1–3), Grouped Nav & Tags** | **DONE** | `ba22d2e`, `48d8c0b`, `815dfe7` | 15 routes == 15 unique links (`0` broken), dual Vite builds |
| **L0→L4 Interactive Crime Trail Graph, Path Tracker, CSV Import & Bank Status** | **DONE** | `e793c0f`, `1b0c528` | `test_trail_layers.py`, `test_non_blockers.py` |
| **Chain-of-Custody, Device Registry, Signed Packages, Prompt Guard, Metrics, Legal Hold, Alembic Baseline** | **DONE** | `1b0c528` | `test_non_blockers.py` (custody trigger, tamper detect, prompt guard, `/metrics`, §08.8 validator) |
| **Tamil Flower Official Names Refactor (11 Accounts)** | **DONE** | `f369b5c` | `0` leftover real person names; `data/tnciip_dev.db` freshly re-seeded |
| **Single-App Money Trail, Hold & Recover (Stages 0, 2, 4, 5, 6, 7, 8, 9, 12) + Enriched Demo Placeholders** | **DONE** | `a80fda6`, `0eed487`, `78b37f4`, `49e34e5`, `ec3b419` | `test_money_trail_phases.py` (incl. SDK scan, exact grouping, 2-person hold drafts, offline crypto, dated notes trigger, court report, 50-Q refusal benchmark) |
| **Phase 0 Existing Application Assessment (Next Enhancement Blueprint)** | **DONE (Awaiting Review)** | `7d9be98` | [EXISTING_APPLICATION_ASSESSMENT.md](EXISTING_APPLICATION_ASSESSMENT.md) |

---

## 2. Planned Next Enhancement Phases (Awaiting Phase 0 Review Approval)

| Phase | Scope | Target Docs & Tests | Status |
|---|---|---|---|
| **Phase 1** | Multi-Format Financial Intake (XLSX/XLS/CSV/PDF auto-detect + manual mapper + SHA-256 + duplicate/missing-field report + non-double-counted withdrawal calculations) | `docs/P2_FINANCIAL_INVESTIGATION_WORKBENCH.md` | **READY FOR APPROVAL** |
| **Phase 2** | Dedicated Bank Investigation Module (account profiles, 7 draft request types, 7-step lifecycle) | `docs/BANK_INVESTIGATION_MODULE.md` | **PLANNED** |
| **Phase 3** | Dedicated Telecom Investigation Module (CDR/IPDR/CAF UI + phone↔bank & time↔fraud correlation + subscriber-≠-user caveat) | `docs/TELECOM_INVESTIGATION_MODULE.md` | **PLANNED** |
| **Phase 4** | Dedicated Crypto/VDA Wallet Graph + Movement Monitoring Delta Alerts + Offline Geospatial View w/ Uncertainty | `docs/CRYPTO_BLOCKCHAIN_INVESTIGATION.md`, `docs/MOVEMENT_MONITORING.md`, `docs/GEOSPATIAL_INTELLIGENCE.md` | **PLANNED** |
| **Phase 5** | 10 Bounded AI Specialist Services & Evidence Correlation (6-way classification, EN/TA/Tanglish) | `docs/AI_EVIDENCE_CORRELATION.md` | **PLANNED** |
| **Phase 6** | 21-Section Investigation Report Generator (PDF + DOCX + category schedules + validation/approval history) | `docs/INVESTIGATION_REPORT_GENERATION.md` | **PLANNED** |
| **Phase 7** | Visual Help & Learning Centre (top-right icon left of Profile, 12 categories w/ diagrams, contextual `?` links, versioned CMS) | `docs/HELP_LEARNING_CENTRE.md`, `docs/HELP_CONTENT_STRUCTURE.md` | **PLANNED** |

---

## 3. External / Pilot Blockers (Non-Code)
- PostgreSQL 16 + Docker 3-zone DB deployment (`SRD-005`)
- State IT workstation image & packet-capture proof (`Stage 11` / `D-7`)
- Legal Cell approval of statutory templates & certificate text (`D-3` / `H3`)
- Department decision on public blockchain connector (`D-2` / `CRYPTO_PUBLIC_CHAIN` locked OFF)
- Live NCRP/CFCFRMS/bank/telecom/P3 social APIs & institutional IdP/vault (`D-8`, `D-10`)
- Local Ollama model bake-off, Tesseract `tam+eng`, bundled Tamil `.woff2` fonts, and Chrome remote-debugging screenshot sweep.
