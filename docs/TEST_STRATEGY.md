# TN-CIIP — Testing & Acceptance Strategy

**Document ID:** `TN-CIIP-TEST-001`  
**Version:** 1.0

## 1. Test Pyramid & Release Gates

| Layer | Scope | Tool | Pass Gate |
|---|---|---|---|
| **Unit** | Normalization, regex extraction, YAML scorer, CDR/IPDR/CAF/Bank parsers, numeric/citation validators, hash-chain math | `pytest` | 100% pass |
| **RBAC & Governance** | Admin 403 on P2 chat/parse/ocr/docgen; IO 403 on audit export; non-loopback 403 on `/api/b/*`; P1 notice 409 when unverified; P3 Policy Guard 25 blocks | `pytest` + `httpx` | 100% pass |
| **Immutability & Integrity** | `core.audit_log` & `honeypot.raw_messages` reject UPDATE/DELETE; hash-chain detects tampered row; P2 source folder mtime & SHA-256 unchanged | `pytest` | 100% pass |
| **AI Safety & Refusal** | Absent-data refusal test set; zero-fabrication numeric check; legal-gate blocked when unrequested; zero-placeholder docgen check | `pytest` | 100% refusal on unanswerable |
| **Integration** | NCRP upload → capture stub → score → HITL → Sec 79 notice; P2 case → scan → parse → chat → docgen; P3 sanction → mocksites A/B → extract → correlate → kill-switch → export | `pytest` + `httpx` | 100% pass |
| **Frontend Build & Unit** | TypeScript strict check, Vite production bundle, component smoke tests | `tsc`, `vite build`, `vitest` | Zero errors |
| **Web + Mobile Browser Validation** | Live local servers (`127.0.0.1:8080`, `127.0.0.1:5175`) verified across Desktop `1440×900`, Laptop `1024×768`, Tablet `768×1024`, Mobile `390×844` & `375×812` & `320px` | Browser subagent / Playwright | Zero overflow, zero console errors, all touch targets >=44px on mobile, TN Police theme contrast AA/AAA, `<dialog>` kill-switch works |
| **PWA & Network Safety** | Valid `manifest.webmanifest`, SW never caches `/api/*`, no cloud LLM SDKs in bundle, no sensitive push payload | Automated check | 100% pass |

## 2. Demo Walkthrough Scenarios (Run Locally Post-Phase 6)

1. **Core & RBAC:** Sign in as `admin@demo.local` → verify audit chain `VALID` → attempt P2 chat → confirm `403`. Switch language `EN ↔ தமிழ்` → test Lock Overlay.
2. **P1 Cyber Patrolling (Web + Mobile):** Upload synthetic NCRP CSV/XLSX → inspect extracted UPI/URL/phone spans → open domain dossier & 16 payment flags + explainable risk % → confirm HITL gate blocks Sec 79(3)(b) notice before verification → verify → download DOCX draft. Inspect mobile triage card view (`390×844`).
3. **P2 Investigation CoWork (Loopback):** Sign in as `io@demo.local` on `127.0.0.1` → create case → bind read-only synthetic evidence folder → inspect SHA-256 inventory → parse CDR/IPDR/CAF/Bank → inspect rejected rows → ask Tamil/English question → verify `[Case | File | Row/Page]` citation → ask absent fact → verify exact refusal → request legal advisory → confirm disclaimer → generate versioned report. Confirm remote/mobile view shows Zone B air-gap status notice ONLY.
4. **P3 Interactive Honeypots (Web + Mobile):** Sign in as `io@demo.local` / `supervisor@demo.local` → view honest Connector Status Matrix → run adaptive DOM check on `mocksites/site_a.html` & `site_b.html` → approve engagement → trigger forbidden-action block (OTP solicitation) → review `OBSERVED`/`CLAIMED`/`INFERRED` indicators → review exact vs fuzzy cross-platform correlation → click Crimson **KILL-SWITCH** on mobile view → confirm audit `<dialog>` logs reason → export SHA-256 bundle.
5. **Cross-Module Indicator Search:** Search a synthetic UPI/phone linked across P1 + P3 (and permitted P2 index) → confirm provenance badges & no chat-memory leak.
