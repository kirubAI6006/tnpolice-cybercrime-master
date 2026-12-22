# Tamil Nadu Police — Cybercrime Intelligence & Investigation Platform (TN-CIIP)

Unified, local-first, human-in-the-loop cybercrime intelligence and investigation suite for **Tamil Nadu Police Cyber Crime Wing (TN-S4C / CCW)**.

> **Prototype & Decision-Support Disclaimer:** This platform provides investigative intelligence and decision support only. AI-generated outputs, risk scores, classifications, and correlations are not conclusive findings of fraud, identity, or guilt. All findings require review by authorised personnel and must be assessed with original evidence and applicable law. Live operational use requires formal Legal Cell, security, platform, and departmental approval.

**Current Status:** Phase 0 — Documentation & Architecture Baseline complete. Awaiting review/approval before Phase 1 code implementation.

## Three Bounded Modules + Shared Standards

| Module | Zone | Purpose | Web | Mobile PWA | P2 Offline Desktop |
|---|---|---|---|---|---|
| **Shared Core (`core`)** | Per-zone | Auth/RBAC, SHA-256 evidence, append-only hash-chained audit, `ta`/`en` i18n, indicator vocabulary, config loader | Full | Account, alerts, session | Local P2 admin only |
| **P1: Cyber Patrolling (`patrol`)** | Zone A (Controlled Egress) | NCRP XLSX/CSV intake, regex+LLM IOCs, domain intel, passive capture, 16 payment flags, 21 fraud types, HITL verify, Sec 79(3)(b) notices, monitoring | Full | Triage, alerts, remarks, verify (high-impact gated) | No |
| **P2: Investigation CoWork (`investigate`)** | Zone B (Air-Gapped `127.0.0.1`) | Read-only folder intake, CDR/IPDR/CAF/Bank parsing, local OCR, Tamil/English SQL-grounded chat, citations, advisory legal, template DOCX/PDF/TXT | Status card only (no remote evidence) | No raw evidence / chat | **Full** |
| **P3: Interactive Honeypots (`honeypot`)** | Zone C (Authorised Connectors) | Multi-platform inbox, adaptive e-commerce agent, 4-agent workflow, Policy Guard, live kill-switch/takeover, correlation, suspect profiles, exports | Full | Monitor, alerts, pause/stop/takeover, link review | No |

## Planned Monorepo Layout

```text
tnpolice-ciip/
├── AGENTS.md                           # Hard constraints & workspace rules
├── IMPLEMENTATION_PLAN.md              # Phase-gated build plan & approval checklist
├── README.md                           # This file
├── docker-compose.yml                  # (Phase 1) Local Postgres 16 + Redis + API + Ollama profiles
├── docs/                               # All architecture, UX, DB/API, security & test specs
├── config/rules/                       # (Phase 1) Versioned YAML scoring/fraud/policy packs
├── packages/shared-contracts/          # (Phase 1) Indicator vocab, OpenAPI/TS types, hash helpers
├── services/api/                       # (Phase 1) FastAPI modular monolith (core + a/b/c routers)
├── apps/web/                           # (Phase 1) React 19 + TS + Vite + Tailwind v4 + PWA
└── apps/p2-desktop/                    # (Phase 6) Tauri offline workstation wrapper config
```

Existing sibling repos remain untouched as reference implementations:
- [tnpolice-01-cyber-patrolling](file:///Users/apple/projects/tnpolice-01-cyber-patrolling)
- [tnpolice-02-cyber-investigation](file:///Users/apple/projects/tnpolice-02-cyber-investigation)
- [tnpolice-03-cyber-honeypots](file:///Users/apple/projects/tnpolice-03-cyber-honeypots)
- [tnpolice-cybercrime-master](file:///Users/apple/projects/tnpolice-cybercrime-master)

## Documentation Index

| Document | Contents |
|---|---|
| [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) | Phase-gated build plan (Phases 0–7), reuse strategy, ports, permission gate |
| [AGENTS.md](AGENTS.md) | Non-negotiable constraints (`NC-1..NC-18`) & verification commands |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Trust-zone topology, Mermaid diagrams, controlled data exchange, repo map |
| [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) | Tamil Nadu Police official color theme (`#0B1F3A`, `#9B1C1C`, `#B47B1A`), tokens, typography, components |
| [docs/MOBILE_AND_WEB_UX_SPEC.md](docs/MOBILE_AND_WEB_UX_SPEC.md) | Web, Mobile PWA (`<768px`), Tablet, and P2 Offline Desktop screen & routing spec |
| [docs/DATABASE_AND_API_SPEC.md](docs/DATABASE_AND_API_SPEC.md) | PostgreSQL 16 schemas, append-only triggers, hash chain, REST & WebSocket contracts |
| [docs/SECURITY_AND_GOVERNANCE.md](docs/SECURITY_AND_GOVERNANCE.md) | RBAC matrix, Policy Guard (25 blocks), SSRF, legal alignment, disclaimers |
| [docs/AI_MODEL_AND_EVIDENCE_POLICY.md](docs/AI_MODEL_AND_EVIDENCE_POLICY.md) | Local LLM gateway, plan-execute-narrate, citations, SHA-256 & OCR provenance |
| [docs/REQUIREMENTS_TRACEABILITY.md](docs/REQUIREMENTS_TRACEABILITY.md) | Full traceability (`FR-A-1..16`, `FR-B-1..16`, `FR-C-1..17`, `NC-1..18`, `BO-01..10`) |
| [docs/TEST_STRATEGY.md](docs/TEST_STRATEGY.md) | Automated unit/integration/security/AI-safety/air-gap/responsive test gates |
| [docs/OPEN_DECISIONS.md](docs/OPEN_DECISIONS.md) | `OD-01..OD-16` + local-build assumptions requiring sign-off |

## Planned Quick Start (Post-Implementation)

```bash
# Backend (loopback by default; demo seed synthetic data only)
cd services/api && python3 -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
python3 -m app.seed
uvicorn app.main:app --host 127.0.0.1 --port 8080 --reload

# Frontend (responsive Web + installable Mobile PWA)
cd apps/web && npm install && npm run dev -- --host 127.0.0.1 --port 5175
```
