# TN-CIIP — Antigravity Workspace Rules

Platform: **Tamil Nadu Police Cybercrime Intelligence & Investigation Platform (TN-CIIP)**  
Scope: Unified governance, shared standards, and three separately bounded modules:
- **P1 (`patrol`)** — Cyber Patrolling & Digital Intelligence (Zone A: Controlled Egress)
- **P2 (`investigate`)** — AI Investigation Chat & CoWork (Zone B: Strict Air-Gapped / `127.0.0.1` Only)
- **P3 (`honeypot`)** — Interactive Honeypots & Suspect Profiling (Zone C: Authorised Connectors Only)

## Architecture & Stack Rules
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, shadcn/ui conventions, TanStack Query, React Router, `i18next` (`en` + `ta` bilingual UI), Lucide icons.
- **Mobile:** Installable PWA from same responsive React codebase (`< 768px` bottom tab bar, safe-area padding, >=44px touch targets), Capacitor-ready later if MDM requires native wrapper.
- **Backend:** Python 3.11+, FastAPI, Pydantic v2, SQLAlchemy 2.x, Alembic.
- **Database:** PostgreSQL 16 (`pgcrypto`, `pg_trgm`, `pgvector`) mandatory for P2 and production zones. Logical schemas: `core`, `patrol`, `investigate`, `honeypot` (separate DB instances in production trust zones). SQLite allowed strictly for isolated unit tests / explicitly labelled local dev preview, never silent replacement for P2 PostgreSQL.
- **Theme:** Official Tamil Nadu Police palette (`#0B1F3A` Navy, `#9B1C1C` Crest Crimson danger-only, `#B47B1A`/`#D4A23C` Brass/Gold, `#F6F5F0` Khaki Parchment canvas). Zero violet/purple, zero decorative gradients/glows.
- **Existing repos:** Keep `tnpolice-01-cyber-patrolling`, `tnpolice-02-cyber-investigation`, and `tnpolice-03-cyber-honeypots` untouched as source reference; adapt proven services cleanly into `tnpolice-ciip`.

## Hard Non-Negotiable Constraints (NC-1 to NC-18) — NEVER Violate
1. **Zero external cloud AI/LLM APIs (NC-1):** Route all LLM inference through local Ollama / `llama.cpp` / vLLM gateway only. Never import or call OpenAI/Anthropic/external cloud APIs.
2. **Zero SaaS dependencies or telemetry (NC-2, NC-3):** No external auth providers, cloud storage, CDNs for fonts (bundle Noto Sans Tamil locally for P2), or telemetry.
3. **Passive analysis only in P1 (NC-4):** No form submission, credential entry, payment execution, downloads, or active probing. Playwright sandbox non-root, read-only FS, SSRF-blocked, no CAPTCHA bypass.
4. **Human-in-the-loop hard gate (NC-5):** AI recommends only. Backend enforces `human_status = CONFIRMED` before P1 Section 79(3)(b) notice generation, explicit IO approval before P3 engagement start, human confirmation for P3 account correlations.
5. **Evidence integrity & immutability (NC-6, NC-14):** SHA-256 on raw bytes/screenshots/exports at intake/capture. Source evidence folders in P2 opened strictly read-only. Never overwrite versioned outputs. `core.audit_log` and `honeypot.raw_messages` enforce `BEFORE UPDATE OR DELETE` append-only triggers with SHA-256 hash chaining.
6. **Explainability & zero fabrication (NC-7, NC-8):** Every score decomposes into weighted rules/flags. Every P2 factual answer cites `[Case | File | Row/Page]`. Missing data returns exact refusal (`"The stored records do not contain this information."` / Tamil equivalent). Numeric-token & citation post-validators strip unsupported claims.
7. **Config-driven rules (NC-9):** Scoring weights, 16 payment red flags, 21 fraud categories, forbidden-action rules, blacklist sources, templates live in versioned YAML/DB.
8. **Prohibited acts hard-blocked in P3 (NC-10):** Policy Guard runs before every outbound message: blocks OTP/password/PIN/CVV/payment solicitation, CAPTCHA/auth bypass, rate-limit evasion, malware, threats, unauthorised impersonation.
9. **Authorised connectors & truthful status (NC-11, NC-12):** Official APIs or permitted mechanisms only. AI modules never import platform SDKs directly. Unconfigured/unavailable connectors report honest `RESTRICTED` / `PENDING_APPROVAL` / `ERROR` — never mocked as `CONNECTED`.
10. **Strict backend RBAC separation (NC-13):** P2 `ADMIN` blocked (HTTP 403) from chat, parsing, OCR, doc generation. `IO` blocked from audit export/mutation. P3 connector admin separated from case evidence access.
11. **Advisory disclaimers everywhere (NC-15):** Every AI output, risk score, classification, profile labelled decision support. P2 legal guidance only on explicit request, advisory pending Legal Cell. P2 reports include exact line: `"This document is a processed extract. Original files are preserved unaltered."`
12. **No auto-training on case data (NC-16):** Anonymised admin export only for approved model improvement.
13. **Thin mobile client & P2 air-gap isolation (NC-17, §21):** Mobile PWA never calls an LLM directly. Mobile/remote web MUST NOT expose P2 raw evidence, CDR/IPDR/CAF/bank files, or P2 chat. Mobile push notifications carry IDs only (no sensitive content). Service worker must NOT cache sensitive API responses.
14. **Encryption & secret hygiene (NC-18):** TLS 1.3 in prod, bcrypt passwords, encrypted credential vault, zero secrets in git/logs/DB plaintext.
15. **Zero unfilled placeholders:** Generated DOCX/PDF/TXT documents fail/prompt for missing mandatory fields instead of emitting `{{placeholder}}`.

## Verification Commands
- Backend tests: `pytest services/api/tests -v`
- Frontend typecheck & build: `npm --prefix apps/web run typecheck && npm --prefix apps/web run build`
- Mobile/Web responsive browser check: Desktop (`1440×900`), Tablet (`768×1024`), Mobile (`390×844`, `375×812`, `320px` overflow check)
- Offline P2 verification: `127.0.0.1` loopback bind check + zero external egress assertion
