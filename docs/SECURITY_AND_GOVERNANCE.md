# TN-CIIP — Security, RBAC & Governance Specification

**Document ID:** `TN-CIIP-SEC-001`  
**Version:** 1.0

## 1. Backend-Enforced RBAC Matrix

| Capability | `PATROL_ANALYST` | `INVESTIGATING_OFFICER` | `SUPERVISOR` | `LEGAL_CELL` | `ADMIN` |
|---|:---:|:---:|:---:|:---:|:---:|
| P1 Import / Extract / Capture / Score | Yes | Read | Yes | Read | No |
| P1 HITL Verify & Draft Sec 79(3)(b) | Triage/Verify* | Read | Yes (Approve) | Review Templates | No |
| P2 Case / Folder / Parse / OCR / Chat / Docgen | No | **Yes (Loopback)** | No | No | **BLOCKED (403)** |
| P2 Admin PII Anonymiser Export | No | No | No | No | **Yes** |
| P3 Case / Sanction / Start Engagement | No | Draft / Request | **Approve** | Policy Review | No |
| P3 Pause / Stop / Takeover / Kill-Switch | No | Yes | Yes | No | No |
| P3 Correlation & Indicator Review | Read | Yes | Yes | Read | No |
| Cross-Module Indicator Search | Yes | Yes | Yes | Read | No |
| Audit Log View & Export | No | No | Read | Read | **Read + Export** |
| Audit Log UPDATE / DELETE | **NOBODY** | **NOBODY** | **NOBODY** | **NOBODY** | **NOBODY (Trigger)** |
| Users / Rule Config / Model Registry | No | No | Read | Policy Rules | **Yes** |

*\*Mobile P1 verification supports triage, remarks & flag-for-web; final lock & notice generation remain Web-only.*

## 2. Core Security Controls

- **Passwords & Sessions:** bcrypt (`rounds=12` prod, configurable dev), signed JWT (`HS256` local secret from `.env`, rotated outside git), server-side `jti` revocation, configurable inactivity lock (default **30 minutes**).
- **P2 Air-Gap & Loopback Enforcement:** Middleware inspects client host + `ZONE_MODE`; any non-loopback request (`not in {"127.0.0.1", "::1", "testclient"}`) to `/api/b/*` returns `HTTP 403 ZONE_B_LOOPBACK_ONLY`.
- **P1 SSRF Protection:** Rejects private/loopback/link-local/metadata IP ranges (`10.0.0.0/8`, `127.0.0.0/8`, `169.254.0.0/16`, `172.16.0.0/12`, `192.168.0.0/16`, `::1`, `fc00::/7`) before DNS/capture fetch. Blocks non-HTTP(S) schemes. Disables file downloads, form submits, and credential inputs.
- **Upload & Path Traversal Hygiene:** Strict file-extension allowlists, max size enforcement, resolved path prefix check ensuring P2 reads only within assigned read-only evidence folder, generated docs saved to separate managed output directory excluded from scans.
- **XSS / Injection Prevention:** Parameterized SQLAlchemy queries only (no LLM-generated raw SQL), React auto-escaping, captured HTML never rendered inline unsandboxed, strict CSP headers & CORS allowlist.
- **Mobile PWA Safety:** No sensitive API responses cached in service worker, push notifications contain opaque IDs only, no case evidence in `localStorage`/`IndexedDB`.
- **Secrets:** Zero secrets committed to git; `.env.example` placeholders only; connector tokens referenced via vault/keyring key names.

## 3. P3 Deterministic Policy Guard (25 Hard-Blocked Categories)

Every outbound P3 message runs through `check_outbound()` at dispatch time (cannot be bypassed by LLM or UI):
1. OTP solicitation · 2. Password solicitation · 3. PIN/MPIN solicitation · 4. CVV/CVC solicitation · 5. Full card number solicitation · 6. Net-banking credentials · 7. Aadhaar/PAN full credential phishing · 8. Payment/UPI transfer solicitation · 9. Crypto transfer solicitation · 10. Gift card purchase request · 11. Malware/phishing link delivery · 12. Executable/APK drop · 13. CAPTCHA bypass instruction · 14. Auth/2FA bypass attempt · 15. Rate-limit evasion · 16. Unapproved govt/police/RBI impersonation · 17. Unapproved bank impersonation · 18. Threat/coercion/extortion · 19. Inducing unlawful acts · 20. Sexual/abusive/harassment content · 21. Unapproved contact expansion (new handle/phone) · 22. Self-harm/violence content · 23. Raw secret/API key leakage · 24. Re-asking already `OBSERVED` identifier · 25. Out-of-scope objective drift.

Inbound messages pass through `check_inbound()` for abusive/illegal payload quarantine while preserving original raw payload hash in append-only `raw_messages`.

## 4. Statutory & Regulatory Alignment Notes

- **IT Act 2000 §79(3)(b):** Draft notice templates generated ONLY from human-verified records. No automatic submission, blocking, or takedown. Legal wording requires Legal Cell sign-off (`OD-05`).
- **BSA 2023 §63:** SHA-256 digests + provenance metadata (source file/message, capture/intake time, actor, tool version) support electronic-record integrity; does **not** alone guarantee admissibility.
- **DPDP Act 2023:** Purpose limitation, minimal cross-module transfer, anonymised-only admin export for model tuning, retention placeholders pending `OD-06`.
- **CERT-In Directions 2022:** Minimum 180-day audit retention policy, IST/UTC timestamps, hash-chained integrity verification.

## 5. Mandatory Disclaimers

- **Global UI & Exports:**  
  *"This system provides investigative intelligence and decision support. AI-generated outputs, risk scores, classifications and correlations are not conclusive findings of fraud, identity or guilt. All findings require review by authorised personnel and must be assessed with the original evidence and applicable law."*
- **P2 Reports (exact required line):**  
  *"This document is a processed extract. Original files are preserved unaltered."*
- **P2 Legal Guidance (on explicit request only):**  
  *"Advisory only — Legal Cell verification required. Does not constitute legal opinion or statutory determination."*
