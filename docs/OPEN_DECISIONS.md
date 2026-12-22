# Open Decisions Register (`OD-01` – `OD-16` + Build Decisions)

Tracks unresolved legal, operational, procurement, API, and local-build questions. No item marked `OPEN` may be silently treated as approved.

## A. Local Build & Architecture Decisions (For Immediate Review)

| ID | Topic | Proposed Default | Owner | Status |
|---|---|---|---|---|
| BD-01 | Target directory | Create `/Users/apple/projects/tnpolice-ciip/`; keep `tnpolice-01/02/03` untouched | User | OPEN |
| BD-02 | Color theme | Official Tamil Nadu Police palette (`#0B1F3A` Navy, `#9B1C1C` Crest Crimson, `#B47B1A`/`#D4A23C` Brass/Gold, `#F6F5F0` Khaki Parchment) — supersedes P1/P2 yellow/black | User | PROPOSED |
| BD-03 | Mobile packaging | Installable responsive PWA (`apps/web`) first; Capacitor 6 / MDM wrapper optional later | User / IT | PROPOSED |
| BD-04 | P1 mobile approval scope | Stricter rule: mobile supports triage, remarks, alerts & flag-for-web; final classification lock & Sec 79(3)(b) notice generation remain Web-only (step-up auth) | CCW / User | OPEN |
| BD-05 | Local dev DB runtime | Canonical PostgreSQL 16 (`001_phase1_core_schema.sql` + Alembic). Explicit `DEV_SQLITE_TEST_MODE=true` allowed only for zero-Docker local unit tests/preview, never silent P2 replacement | User / IT | OPEN |
| BD-06 | P2 remote/mobile boundary | Zero remote P2 evidence/chat on mobile PWA or public web; remote route shows offline workstation status only. Local desktop preview (`127.0.0.1`) runs P2 UI with `ZONE B · LOOPBACK ONLY` badge | CCW / Legal | LOCKED (NC-3, §21) |
| BD-07 | Dev ports | Unified API `127.0.0.1:8080`, P2 isolated local API `127.0.0.1:8082`, Web/PWA `127.0.0.1:5175` | Dev Team | PROPOSED |

## B. Programme & Regulatory Decisions (From Master BRD §18)

| ID | Question | Required Owner | Status |
|---|---|---|---|
| OD-01 | Authoritative NCRP export schema & update cadence? | Cyber Crime Wing | OPEN |
| OD-02 | Authorised & licensed threat-intelligence / blacklist sources? | Cyber Crime Wing / IT | OPEN |
| OD-03 | Legal & operational basis for passive website capture? | Legal Cell / Authority | OPEN |
| OD-04 | Approval matrix for P1 classification & draft notices? | Police Leadership | OPEN |
| OD-05 | Approved Section 79(3)(b) notice templates & statutory wording? | Legal Cell | OPEN |
| OD-06 | Evidence retention, archival & deletion periods? | Records / Legal / IT | OPEN |
| OD-07 | Representative anonymised CDR / IPDR / CAF formats? | Telecom Liaison / IO | OPEN |
| OD-08 | Banks & statement layouts in scope for P2 pilot? | Investigation Leadership | OPEN |
| OD-09 | Minimum station workstation hardware specification? | Police IT | OPEN |
| OD-10 | Approved local AI models & open-weight licences? | Police IT / Procurement / Legal | OPEN |
| OD-11 | Who approves anonymised P2 data export for model tuning? | Data Owner / Admin Policy | OPEN |
| OD-12 | Official platform API access & permissions for P3 (Meta, Telegram, X, WhatsApp)? | Platform Owners / CCW | OPEN |
| OD-13 | Authorised P3 engagement objectives, cover rules & stop conditions? | Competent Authority / Legal | OPEN |
| OD-14 | Retention & export policy for P3 conversation records? | Legal / Records | OPEN |
| OD-15 | Cross-module indicator exchange rules & approval workflow? | Data Owner / Security Authority | OPEN |
| OD-16 | Hosting, VLAN/network segmentation & security accreditation? | Police IT / Cybersecurity | OPEN |
