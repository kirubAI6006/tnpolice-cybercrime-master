# TN-CIIP — Local Runbook & Operations Guide

## 1. Running Locally (Already Started in Current Session)

| Service | URL | Role |
|---|---|---|
| Backend API (Docs) | `http://127.0.0.1:8080/docs` | FastAPI modular monolith (`core`, `/api/a`, `/api/b`, `/api/c`) |
| Web & Mobile PWA | `http://127.0.0.1:5175` | Responsive React 19 UI (resize `< 768px` or open DevTools mobile view `390×844`) |

### Manual Restart Commands
```bash
# Backend
cd /Users/apple/projects/tnpolice-ciip/services/api
python3 -m uvicorn app.main:app --host 127.0.0.1 --port 8080

# Frontend
cd /Users/apple/projects/tnpolice-ciip/apps/web
npm run dev
```

### Isolated Site Capture (P1, Zone A only)
Each suspicious site is opened in its own throwaway browser container. That container has no route out except a filtering
proxy that refuses private addresses. If the sandbox is not ready the site is not opened; there is no fallback.

```bash
# Needs Docker or Podman on the machine running the API (the API must run on the host, not inside compose)
docker build -t tnciip-capture:1 services/capture-worker
export CAPTURE_SANDBOX_ENABLED=true   # only once passive capture is authorised (OD-03)
```
Then restart the backend and use **P1 > Domains > a site > Open in sandbox**. Grouped sites appear under **Patterns**.
Pattern rules, brand list and link weights: `config/rules/site_patterns_v1.yaml`. Evidence: `data/captures/<capture id>/`.
On an existing PostgreSQL database, run `alembic upgrade head` first. For a second kernel boundary, set `CAPTURE_OCI_RUNTIME=runsc` (gVisor).

Domain intelligence queries public DNS, the site's own certificate, and the official registry (RDAP), so the registry sees the lookup.
ASN, historical DNS and third-party blacklists are not collected.

## 2. Synthetic Demo Accounts (Password: `ChangeMe-Demo-2026`)

| Role | Email | Key Demo Flow |
|---|---|---|
| `SUPERVISOR` | `supervisor@demo.local` | HQ Command Dashboard, P1 Verify/Notice §79(3)(b), P3 Kill-Switch & Correlations, Audit Verify |
| `PATROL_ANALYST` | `patrol@demo.local` | P1 NCRP CSV/XLSX Import, Risk Chart, 16 Payment Flags, HITL Verify |
| `INVESTIGATING_OFFICER` | `io@demo.local` | **P2 Zone B Loopback CoWork** (CDR/IPDR/Bank parse, Tamil/English Chat, Citations, Refusal, Report PDF), P3 Inbox |
| `LEGAL_CELL` | `legal@demo.local` | Read-only review of P1 Notices, P3 Policy Guard, Audit |
| `ADMIN` | `admin@demo.local` | Users, Audit Chain Verify & CSV Export (**strictly blocked HTTP 403 from P2 chat/parse/docgen**) |

## 3. PostgreSQL 16 Production Deployment

1. Copy `.env` values (never commit real secrets).
2. Run `docker compose --profile llm up -d postgres api` (applies `001_phase1_core_schema.sql` with `pgcrypto`, `pg_trgm`, `pgvector`, and append-only triggers).
3. Set `DEV_SQLITE_TEST_MODE=false`.
4. Deploy **P2 (`ZONE_MODE=P2_OFFLINE`)** separately on air-gapped district workstation bound to `127.0.0.1:8082`.
