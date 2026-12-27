# TN-CIIP — PoC Completion & Verification Register (Section 9, S01–S25)

> **Purpose:** Honest, screen-by-screen verification register aligned with **PoC Statement of Work v0.1 (Section 5 & Section 9)**.  
> **Scope:** Synthetic demonstration data only (`state_code = "TN"`). No live NCRP, CFCFRMS, bank, telecom, or court integration is claimed.

---

## Status Legend

- **Demonstrated** — Working screen in the live PoC with synthetic data matching the PoC requirement.
- **Partially Demonstrated** — Core workflow exists in the live PoC, but either needs a dedicated view/enhancement or relies on synthetic/offline inputs pending department approval.
- **Planned / Not Available** — Not yet implemented or blocked on external institutional approval.

---

## Section 9 Verification Table (S01–S25)

| ID | Module / Screen | Live Route | Recommended Demo Account | Status | PoC PDF v0.1 Screenshot Action Needed |
|---|---|---|---|---|---|
| **S01** | Sign-in and user access | `/` (logged out) | Any demo role (pre-filled) | **Demonstrated** | Update screenshot to redesigned split login screen (hide/mask password). |
| **S02** | Command Centre / Home | `/` | `supervisor@demo.local` | **Demonstrated** | Update screenshot to redesigned task-first layman Home Dashboard. |
| **S03** | Case Register / Case Workspace | `/stations?tab=cases` | `chn.io@demo.local` | **Demonstrated** | **Replace screenshot** — PDF v0.1 currently shows `M4 Money Trail` instead of Station Case Register. |
| **S04** | Intelligence Intake | `/patrol?tab=import` | `patrol@demo.local` | **Demonstrated** | **Replace screenshot** — PDF v0.1 currently shows `M4 Overview` instead of NCRP CSV/XLSX import & rejected-row handling. |
| **S05** | Indicator Review and Correlation | `/search` | `chn.io@demo.local` | **Demonstrated** | **Replace screenshot** — PDF v0.1 currently shows `NCRB 2024 Reference` instead of Search Phone/UPI/Link with "Lead only" banner. |
| **S06** | P1 Cyber Patrolling | `/patrol?tab=queue` | `patrol@demo.local` | **Demonstrated** | Update screenshot to redesigned passive website review & officer verification gate. |
| **S07** | Financial Investigation Overview | `/financial` (top summary + Phase 1D) | `chn.io@demo.local` | **Demonstrated** | **Add screenshot** — missing in PDF v0.1; capture Reported Loss vs. Traced vs. Held vs. Unresolved (zero double-counting). |
| **S08** | Money Trail Explorer | `/financial` (Layer graph + path tracker) | `chn.io@demo.local` | **Demonstrated** | Keep/refresh with redesigned Step 0–4 trail labels & click-to-highlight path. |
| **S09** | Banking Trail | `/financial` (Transaction Legs + Banking & UPI tab) | `chn.io@demo.local` | **Demonstrated** | Refresh screenshot showing chronological ledger, UTR/RRN, and source provenance. |
| **S10** | UPI and Payment Trail | `/financial` (Transaction Legs + Banking & UPI tab) | `chn.io@demo.local` | **Demonstrated** | Refresh screenshot showing VPA/UPI ID, UTR reference, and verification state. |
| **S11** | Cash / ATM / Withdrawal Trail | `/financial` (Movement Alerts & Hold Candidates) | `chn.io@demo.local` | **Partially Demonstrated** | **Replace screenshot** — PDF v0.1 shows Hold Candidate Ranking; capture ATM cash-out alert (`ATM-CASHOUT-MDU-09`) + CCTV preservation note. |
| **S12** | Crypto / VDA Trail | `/financial` (Crypto / VDA tab + Offline CSV Import) | `chn.io@demo.local` | **Demonstrated** | Keep/refresh screenshot; explicitly shows offline-only boundary and "does not identify a person without exchange KYC". |
| **S13** | Merchant / Payment Gateway Trail | `/financial` (Escrow / Payment Gateway legs) | `chn.io@demo.local` | **Partially Demonstrated** | **Replace screenshot** — PDF v0.1 shows Hold Drafts + Phase 1D; highlight `PAYGW-ESCROW-04` settlement/hold record. |
| **S14** | Movement Monitoring | `/financial` (Movement Alerts tab) | `chn.io@demo.local` | **Demonstrated** | Keep/refresh; explicitly states file-refresh delta alerts only (not fake real-time bank feed). |
| **S15** | Recovery and Restoration | `/financial` (Recovery Ledger & Victims tab) | `chn.io@demo.local` | **Demonstrated** | Keep/refresh; separates Received, Held, Released, Recovered, Disputed, Unaccounted with masked victim contacts. |
| **S16** | Institution Request Tracker | `/financial` (Records Gaps & Crypto tab) | `chn.io@demo.local` | **Demonstrated** | Keep/refresh; clearly separates Drafted, Sent by Officer, Overdue, and Replied. |
| **S17** | Geospatial View | `/financial` (Geospatial tab) | `chn.io@demo.local` | **Partially Demonstrated** | Offline vector/card observations with explicit accuracy (`±50m` ATM vs `±1500m` cell tower vs `±25000m` IP); interactive offline map tiles remain OFF per NC-2. |
| **S18** | Telecom Investigation | `/financial` (Telecom tab) & `/investigate?tab=records` | `io.kurinji@demo.local` | **Demonstrated** | Keep/refresh; shows CDR/IPDR/CAF records, bank-to-telecom correlation, and subscriber ≠ operator caveat. |
| **S19** | Digital Evidence and File Analysis | `/investigate?tab=chat` (Case Folder & Intake) & `/workbench` | `io.kurinji@demo.local` | **Demonstrated** | **Replace screenshot** — PDF v0.1 currently shows `21-Section Report` instead of read-only Evidence Register with SHA-256 hash & OCR copy. |
| **S20** | AI Investigation Assistant / CoWork | `/investigate?tab=chat` | `io.kurinji@demo.local` | **Demonstrated** | **Replace screenshot** — PDF v0.1 shows `10 AI Specialists` cards; run one cited question AND the "Test missing data (honest refusal)" button and capture both. |
| **S21** | Investigation Notes and Reports | `/financial` (Notes, Court Report & Overdue) & `/investigate?tab=docs` | `chn.io@demo.local` | **Demonstrated** | Keep/refresh; shows append-only dated process notes + draft report with disclaimer. |
| **S22** | Collaboration, Tasks and Approvals | `/stations?tab=tasks` & `/governance?tab=consults` | `chn.sup@demo.local` | **Demonstrated** | **Add screenshot** — missing in PDF v0.1; capture Tasks/SLA queue and 2-person supervisor approval flow. |
| **S23** | P3 Controlled Engagement | `/honeypot` | `io@demo.local` | **Demonstrated** | **Add screenshot** — missing in PDF v0.1; capture written sanction gate, 25-rule Policy Guard, immutable message log, and supervisor kill-switch. |
| **S24** | Help and Learning Centre | `/help` & Interactive Guided Tour (Profile menu) | Any demo role | **Demonstrated** | Refresh screenshot to show redesigned Help Centre + new 7-step Interactive Guided Tour. |
| **S25** | User Roles, Audit and Administration | `/admin` | `admin@demo.local` | **Demonstrated** | **Replace screenshot** — PDF v0.1 currently shows a cropped login role selector; capture `/admin` hash-chained audit log + RBAC 403 separation. |

---

## Summary Counts (Honest PoC Readiness)

- **Demonstrated:** 22 / 25 screens
- **Partially Demonstrated:** 3 / 25 screens (`S11` Cash/ATM dedicated view, `S13` Merchant/PG dedicated view, `S17` Offline Geospatial vector cards without map tiles)
- **Not Available:** 0 / 25 screens
- **PDF v0.1 Screenshots Requiring Replacement/Addition:** 10 items (`S03`, `S04`, `S05`, `S07`, `S11`, `S13`, `S19`, `S20`, `S22`, `S23`, `S25`)
