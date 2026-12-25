# TN-CIIP Operational Runbook & Traceability Matrix
**Single App: Find, Trace, Hold & Recover Cyber Crime Money**
**தமிழ்நாடு காவல்துறை | சைபர் குற்ற புலனாய்வு தளம் (TN-CIIP)**

> **Governance Notice:** Synthetic demonstration build. Not approved for live case data. Every legal template, hold notice, telecom requisition, and electronic certificate requires Legal Cell & competent-authority sign-off (`H3` / `D-3`). No module sends notices automatically (`H2`).

---

## 1. Role Guides (English & தமிழ்)

### A. Investigating Officer (புலனாய்வு அதிகாரி — `STATION_OFFLINE` / Station Scope)
1. **Complaint & Grouping (புகார் குழுவாக்கம்):** Open **Financial Trail (`/financial`)** → check **Grouped Complaints** to spot shared normalised account/UPI/UTR identifiers (`PP-2`, `PP-4`). Never group by name.
2. **Trace L0→L4 Layers (பணப் பாதை அடுக்குகள்):** Inspect the inline SVG L0→L4 swimlane graph, click any account to highlight full upstream origin and downstream heading, and import bank CSV statements via **Import Bank CSV** (rejected rows shown explicitly).
3. **Prioritise & Draft Hold (முன்னுரிமை & முடக்க வரைவு):** Check **Hold Candidates** (ranked by retained balance, victim count, cash-out risk). Draft hold letters strictly from an **Approved Legal Template** (`R-05`). Wait for second-officer approval before sending via official channel.
4. **Records Requests & Offline Crypto (பதிவு கோரிக்கைகள் & கிரிப்டோ இறக்குமதி):** Draft telecom/bank/VASP requests with due dates; import replies offline with SHA-256 provenance. Public-chain queries remain **BLOCKED** (`CRYPTO_PUBLIC_CHAIN` OFF, `D-2`).
5. **Victim Updates & Court Report (பாதிக்கப்பட்டவர் தகவல் & நீதிமன்ற அறிக்கை):** Log masked victim updates (`PP-10`), append immutable dated process notes (`R-13`), and review the **Court Report Package** (annexure SHA-256 + unfilled `LEGAL REVIEW REQUIRED` certificate placeholder).

### B. Supervisor (மேற்பார்வை அதிகாரி — DSP / Range Scope)
1. Monitor **Supervisor Overdue Queue** (`/financial` → *Notes, Court Report & Overdue*) scoped strictly to assigned station(s) (`PP-13`, `R-14`).
2. Perform **second-person approval** on Hold Drafts and Versioned Forms (`403 SELF_APPROVAL_FORBIDDEN` enforced server-side).
3. Escalate SLA breaches and authorise time-bounded cross-station shares.

### C. Legal Cell Reviewer (சட்டப் பிரிவு — `LEGAL_CELL`)
1. Review and approve legal hold templates (`TPL-HOLD-*`), consultations with mandatory citations, and public advisories.
2. Confirm statutory wording before releasing any certificate placeholder (`H3`).

### D. Administrator & Auditor (நிர்வாகி & தணிக்கையாளர் — `ADMIN` / `AUDITOR`)
1. Manage TN station provisioning, approval-gated feature flags (all default OFF), Prometheus `/api/core/metrics`, Legal Hold retention registry, and Signed Package verification.
2. Admins are blocked (`403`) from P2 investigation content and cannot alter append-only audit, custody, or dated-note tables (`H7`).

---

## 2. Operational Runbooks

| Runbook | Trigger | Mandatory Controls |
|---|---|---|
| **Hold Runbook** | Account retains linked funds (`PP-5`) | Check required fields → select `APPROVED_LEGAL_CELL` template → 2nd-officer approve → officer sends via official channel → record acknowledgement & bank confirmation separately. |
| **Release / Grievance Runbook** | Account holder representation or court order | Open grievance workflow (`FR-FIN-08/11`), record representation & proportionality review, ZERO auto-allocation when competing victims exist. |
| **Recovery Runbook** | Bank confirms hold / seizure / court restoration | Update Recovery Ledger (`received == held + released + recovered + disputed + unaccounted`); log masked victim update (`§5.4`). |
| **Reply Import Runbook** | Bank/Telecom/VASP reply file received | Compute SHA-256 on read-only original, parse with source row reference, review rejected rows explicitly (`AT-005`), mark request `REPLIED`. |
| **Court Report Runbook** | Case ready for filing / interim custody | Assemble linked annexures w/ SHA-256, immutable dated notes, reconciled ledger; leave certificate block `LEGAL REVIEW REQUIRED` until Legal Cell approves & officer signs. |
| **Incident Runbook** | Hash mismatch, audit failure, or bulk-access alert | Freeze affected workflow, inspect `CUSTODY_HASH_MISMATCH` / `BULK_ACCESS_ALERT` in append-only audit log, escalate to Supervisor & State IT. |

---

## 3. Requirement Traceability Matrix

| Req ID | Requirement | Implementation | Verified By |
|---|---|---|---|
| `Stage 0 / T0-1..T0-5` | Single app, 3 profiles, default-OFF flags, zero external SDKs | `profiles.py`, `flags.py` (`CRYPTO_PUBLIC_CHAIN`, `CLOUD_MODEL` locked OFF) | `test_master_architecture.py`, `test_money_trail_phases.py` |
| `Stage 1 / H7` | RBAC 403 matrix, append-only DB triggers, SHA-256 | `auth.py`, `db.py`, `audit.py`, `custody.py` | `test_tnciip_suite.py`, `test_non_blockers.py` |
| `Stage 2 / PP-2, PP-4` | Exact identifier normalisation & grouping (never by name) | `hold_recovery.py` (`GET /api/core/complaints/grouped`) | `test_stage2_normalisation_and_exact_grouped_complaints` |
| `Stage 3 / PP-3, PP-5` | L0→L4/L6 layer graph, splits/merges/cycles, exact Decimal reconciliation | `financial_ops.py` (`/trail-layers`), `FinancialTrailPage.tsx` | `test_trail_layers.py`, `test_master_architecture.py` |
| `Stage 4 / PP-1, PP-6, PP-10, R-05, R-07` | Hold ranking, legal-template hold draft + 2-person approval, recovery ledger, masked victim updates | `hold_recovery.py`, `HoldRecoveryWorkspace.tsx` | `test_stage4_hold_ranking_template_gate_two_person_recovery_and_victim_log` |
| `Stage 5 / PP-7, PP-8` | Records requests w/ due dates, reply SHA-256, awaited gap list, rejected rows | `records_crypto_court.py`, `investigate/router.py` | `test_stages_5_6_8_9_*`, `test_non_blockers.py` |
| `Stage 6 / PP-9, H10, D-2` | Offline crypto timeline import; public-chain query blocked `403` | `records_crypto_court.py` (`/crypto-import`, `/crypto-public-query`) | `test_stages_5_6_8_9_*` |
| `Stage 7 / H11` | Bilingual grounded assistant, 50 unanswerable refusals, prompt-injection guard | `investigate/services.py`, `prompt_guard.py` | `test_stage7_assistant_50_unanswerable_refusals`, `test_non_blockers.py` |
| `Stage 8 / PP-12, R-13, H3` | Append-only dated notes, court report w/ annexure SHA-256 & unfilled certificate | `records_crypto_court.py`, `db.py` (`core_case_dated_notes` trigger) | `test_stages_5_6_8_9_*` |
| `Stage 9 / PP-13, R-14` | Station-scoped supervisor overdue queue | `records_crypto_court.py` (`/supervisor/overdue-queue`) | `test_stages_5_6_8_9_*` |
| `Stage 10` | Mobile IDs-only alerts & kill-switch `< 5s` | `modules/mobile/router.py` | `test_mb_ids_only_alerts_and_kill_switch_under_5s` |
| `Stage 11` | Offline workstation installer & packet-capture proof | **BLOCKED (D-7)** pending workstation image | `NOT RUN (blocked on D-7)` |
| `Stage 12` | Bilingual role guides, runbooks, traceability matrix | `docs/MONEY_TRAIL_HOLD_RECOVER_RUNBOOK.md` | Present in repo |
