# TN-CIIP — System Architecture & Trust Zones

**Document ID:** `TN-CIIP-ARCH-001`  
**Version:** 1.0  
**Date:** 21 December 2026

## 1. Architecture Principle

Three bounded modules sharing governance, indicator vocabulary, audit format, and evidence provenance standards — **never** sharing unrestricted runtime data stores or network trust zones.

```mermaid
flowchart TB
  subgraph CLIENTS["Client Surfaces (Single React 19 + TS Design System)"]
    WEB["Responsive Web App (Desktop >=1024px / Tablet 768px)"]
    PWA["Installable Mobile PWA (<768px Bottom Nav, Thin Client)"]
    DESK["P2 Air-Gapped Desktop Wrapper (Tauri, 127.0.0.1 Only)"]
  end

  subgraph GOV["Shared Standards (Source Libraries Only)"]
    CORE["core / intel-core: Auth, RBAC, SHA-256, Hash-Chain Audit, Indicator Vocab, YAML Loader, i18n"]
  end

  subgraph ZONEA["Zone A: P1 Controlled Egress"]
    P1API["P1 API (/api/a/*)"]
    P1W["Isolated Playwright Capture Worker (Non-Root, SSRF Guard)"]
    P1DB[("PostgreSQL 16: patrol schema")]
  end

  subgraph ZONEB["Zone B: P2 Strict Air-Gapped Workstation"]
    P2API["P2 Local API (127.0.0.1:8082 /api/b/*)"]
    P2LLM["Local Ollama / llama.cpp + Tesseract (tam+eng)"]
    P2DB[("Local PostgreSQL 16: investigate schema")]
    EVID[("Read-Only Case Evidence Folder")]
  end

  subgraph ZONEC["Zone C: P3 Authorised Connector Zone"]
    P3API["P3 API + WebSocket (/api/c/*)"]
    P3G["Deterministic Policy Guard (25 Blocks)"]
    P3CONN["Official Platform Connectors + Adaptive DOM Agent"]
    P3DB[("PostgreSQL 16: honeypot schema")]
  end

  WEB --> P1API
  WEB --> P3API
  PWA --> P1API
  PWA --> P3API
  DESK --> P2API
  P1API --> P1W
  P1API --> P1DB
  P2API --> P2LLM
  P2API --> P2DB
  P2API -.read-only.-> EVID
  P3API --> P3G --> P3CONN
  P3API --> P3DB
  P1API -.controlled export/import.-> P3API
  P1DB -.approved offline manifest only.-> P2API
  CORE --> P1API
  CORE --> P2API
  CORE --> P3API
```

## 2. Trust Zone Separation Rules

| Zone | Module | Network Policy | Database | Remote / Mobile Access |
|---|---|---|---|---|
| **Zone A** | P1 `patrol` | Local + optional allowlisted egress proxy for capture/WHOIS/DNS; SSRF blocks RFC1918/loopback/metadata IPs | `patrol` schema (separate DB in prod) | Web full; Mobile triage/alerts/remarks |
| **Zone B** | P2 `investigate` | **Zero outbound traffic.** Bound strictly to `127.0.0.1`. No telemetry, no cloud API, no auto-update | Local PostgreSQL 16 `investigate` schema | **Blocked.** Neither Mobile PWA nor remote web accesses raw P2 evidence or chat |
| **Zone C** | P3 `honeypot` | Egress limited to approved official platform API endpoints (Telegram, WhatsApp, Meta, X) & test mocksites | `honeypot` schema (separate DB in prod) | Web full; Mobile monitor/pause/stop/takeover/link review |

## 3. Controlled Cross-Module Data Exchange

No direct cross-zone SQL reads. Every transfer between P1, P2, and P3 passes through an approved export/import manifest:
1. Authority + purpose recorded.
2. Data minimisation (only approved IOC fields, never full raw case dump).
3. Source provenance (`source_module`, `source_case_ref`, `source_record_id`, `source_citation`).
4. SHA-256 checksum verified on import.
5. Audit event written on both export and import.
6. Transfers into Zone B (P2) occur strictly via offline media / manual operator import — never network push.

## 4. Target Monorepo Directory Structure

```text
tnpolice-ciip/
├── AGENTS.md
├── IMPLEMENTATION_PLAN.md
├── README.md
├── docker-compose.yml              # Profiles: core, p1-capture, p3-connectors, llm (ollama)
├── config/
│   └── rules/
│       ├── website_risk_v1.yaml    # P1 configurable website risk weights
│       ├── payment_risk_v1.yaml    # P1 16 payment red-flag rules
│       ├── fraud_categories.yaml   # Shared 21 categories (P1 + P3)
│       ├── forbidden_actions.yaml  # P3 25 policy guard rules
│       ├── legal_advisory.yaml     # P2 on-request-only advisory refs (Legal Cell verified)
│       ├── indicator_patterns.yaml # Regex/normalization rules
│       └── VERSION
├── packages/
│   └── shared-contracts/
│       ├── indicators.json         # Shared indicator vocabulary enum
│       └── disclaimers.json        # Official mandatory disclaimers (en + ta)
├── services/
│   └── api/
│       ├── pyproject.toml
│       ├── alembic.ini
│       ├── migrations/
│       │   └── sql/001_phase1_core_schema.sql
│       ├── app/
│       │   ├── main.py             # Unified dev gateway (respects ZONE_MODE env)
│       │   ├── core/               # Auth, RBAC, 30m lock, SHA-256, audit chain, LLM gateway, IOC index
│       │   ├── modules/
│       │   │   ├── patrol/         # P1 router + services (ingest, extract, correlate, capture, score, notice, monitor)
│       │   │   ├── investigate/    # P2 router + services (loopback guard, intake, parsers, ocr, sql-rag, docgen, anonymiser)
│       │   │   └── honeypot/       # P3 router + services (guard, connectors, ecommerce, 4-agent workflow, profiling, export)
│       │   └── seed.py             # Synthetic demo data only
│       └── tests/                  # Unit, RBAC, trigger immutability, guard, refusal, integration
├── apps/
│   ├── web/                        # React 19 + TS + Vite + Tailwind v4 + shadcn/ui + PWA
│   │   ├── public/
│   │   │   ├── manifest.webmanifest
│   │   │   ├── sw.js               # Safe SW: caches shell ONLY, NEVER /api/*
│   │   │   └── icons/
│   │   └── src/
│   │       ├── core/               # AuthProvider, LockOverlay, AppShell, i18n (en/ta), IndicatorSearch, HQDashboard
│   │       ├── components/ui/      # Accessible TN Police themed shadcn-style primitives
│   │       ├── modules/
│   │       │   ├── patrol/         # P1 Web + Mobile triage screens
│   │       │   ├── investigate/    # P2 Loopback Desktop UI + Remote-Zone Status Notice
│   │       │   └── honeypot/       # P3 Web 3-pane + Mobile Kill-Switch/Chat screens
│   │       └── lib/                # API client, formatters (Intl), URL state helpers
│   └── p2-desktop/                 # Tauri offline workstation config (adapted from tnpolice-02/desktop)
├── mocksites/                      # Authorised test storefronts (site_a.html, site_b.html)
└── docs/                           # This documentation suite
```

## 5. Local Development Port Allocation

| Service | Host:Port | Notes |
|---|---|---|
| TN-CIIP Unified API (Core + P1 + P3; P2 loopback-guarded) | `127.0.0.1:8080` | Separate from sibling P1 `8000`, P2 `8002`, P3 `8003` |
| TN-CIIP P2 Standalone Air-Gapped API (optional split process) | `127.0.0.1:8082` | `ZONE_MODE=P2_OFFLINE` |
| TN-CIIP Unified Web & Mobile PWA | `127.0.0.1:5175` | Proxies `/api` to `127.0.0.1:8080` |
| PostgreSQL 16 (`pgvector/pgvector:pg16`) | `127.0.0.1:5432` | Docker Compose profile |
| Local Ollama LLM (optional) | `127.0.0.1:11434` | Falls back to deterministic mode with honest `NOT_RUN_OFFLINE` badge when absent |
