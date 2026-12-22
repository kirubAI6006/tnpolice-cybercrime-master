# TN-CIIP — Web & Mobile PWA UX Specification

**Document ID:** `TN-CIIP-UX-001`  
**Version:** 1.0  
**Basis:** `Final_Cybercrime_Intelligence_Platform_Requirements_Antigravity.md` §13 & §21, `brd.md` §16–17, `TN-S4C` §5

## 1. Responsive Breakpoint Architecture

| Viewport | Class | Primary Navigation | Layout Behavior |
|---|---|---|---|
| **Mobile (`320px–767px`)** | Phone (PWA) | Fixed bottom Command Navy bar (5 items max + safe-area padding) + compact top bar | Single column; tables → stacked ledger cards; P3 → 3-tab sub-switcher (`List` / `Chat` / `Controls`); `>=44px` touch targets; zero horizontal scroll |
| **Tablet (`768px–1023px`)** | Tablet / Fold | Collapsible compact rail or top horizontal tabs | 2-column KPIs/cards; full tables with `min-w-0` wrapping; drawers full-height |
| **Desktop (`>=1024px`)** | Workstation | Persistent Navy left sidebar (`248px`) with brass active indicator + compact top bar | Full multi-pane command views (e.g. P3 simultaneous 3-pane inbox, P1 split dossier/evidence, P2 chat + citation drawer) |

## 2. Mobile Bottom Navigation (Max 5 Tabs, Role-Aware)

1. **Home** (`/`) — Unified Command Feed / Priority Alerts & Pending Approvals
2. **Patrol** (`/patrol`) — P1 Queue, Triage Cards, Evidence Screenshots, Alerts
3. **Honeypot** (`/honeypot`) — P3 Live Inbox, Instant Crimson **PAUSE/KILL**, Takeover
4. **Search** (`/search`) — Authorised Cross-Module IOC Search (phone/UPI/domain/IP)
5. **More** (`/more`) — Language (`EN | தமிழ்`), Lock Screen, P2 Zone B Status, Admin/Audit (role-gated), Logout

*(P2 raw case evidence & chat are intentionally **not** exposed on remote mobile bottom nav — per §21.4 & NC-3.)*

## 3. Complete Route & Screen Allocation Matrix

| Route | Module | Desktop Web | Mobile PWA (`<768px`) | P2 Local (`127.0.0.1`) | Allowed Roles |
|---|---|---|---|---|---|
| `/login` | Core | Full | Full | Full | Public |
| `/` | Core | HQ Command Dashboard (KPIs, Alerts, Module Health, Disclaimer) | Priority Alert & Approval Feed | Local Case Launcher | All authenticated |
| `/search` | Core | Cross-Module Indicator Search | Mobile IOC Lookup | Local Case Cross-Link | Patrol, IO, Supervisor, Legal |
| `/admin/audit` | Core | Append-Only Audit Log + Chain Verifier + Export | Read-only recent summary | Local P2 Audit Only | Admin, Supervisor |
| `/admin/users` | Core | User & Role Management | Hidden / Read-only status | Local P2 Users Only | Admin |
| `/admin/config` | Core | YAML Scoring/Policy Versions & Model Registry | Hidden | Local Model Info | Admin, Legal (policy) |
| `/patrol` | P1 | Overview + Recharts Risk Breakdown + Queue | Swipe/tap Triage Cards | — | Patrol, IO, Supervisor, Legal |
| `/patrol/import` | P1 | NCRP XLSX/CSV Upload + Column Map + Summary | View import history only | — | Patrol, Supervisor |
| `/patrol/complaints/:id` | P1 | Complaint + Highlighted Indicator Spans | Stacked Detail | — | Patrol, IO, Supervisor |
| `/patrol/domains/:id` | P1 | Domain Dossier + Capture Screenshot + Payment Flags + Score Decomposition | Mobile Evidence Card | — | Patrol, IO, Supervisor |
| `/patrol/verify` | P1 | HITL Verification Console (Accept/Reject/Modify/Remarks) | Triage + Remarks + Flag for Web* | — | Patrol, Supervisor |
| `/patrol/notices` | P1 | Sec 79(3)(b) Draft Builder (locked unless `CONFIRMED`) | View Approved Drafts only | — | Supervisor, Legal, Patrol (draft view) |
| `/patrol/monitor` | P1 | Periodic Domain Change Alerts + CSV/XLSX Export | Change Alerts Feed | — | Patrol, Supervisor |
| `/investigate` | P2 | Shows **Zone B Air-Gap Notice** if remote host; Full Case List if `127.0.0.1` local mode | **Zone B Air-Gap Status Notice Only** (no raw evidence!) | Full Case CRUD + Folder Bind | IO (Admin gets 403 on case ops) |
| `/investigate/:id` | P2 | Loopback only | Blocked remotely | Inventory + SHA-256 + Parse + OCR + Analytics + Docs | IO only |
| `/investigate/:id/chat` | P2 | Loopback only | Blocked remotely | Bilingual Tamil/English Grounded Chat + Citations + Advisory Legal | IO only |
| `/honeypot` | P3 | 3-Pane Command Inbox (List / Thread / Guard & Controls) | 3-Tab Sub-Switcher + Persistent **KILL** Bar | — | IO, Supervisor, Legal |
| `/honeypot/cases` | P3 | Sanctioned Cases + Pre-Engagement Approval Gate | View + Approval Status | — | IO, Supervisor |
| `/honeypot/connectors` | P3 | Truthful Connector Status Matrix + Mocksites Runner | Stacked Status Cards | — | IO, Supervisor, Admin (creds separate) |
| `/honeypot/correlations` | P3 | Cross-Platform Exact vs Fuzzy Match Review | Mobile Accept/Reject Cards | — | IO, Supervisor |
| `/honeypot/profiles/:handle` | P3 | Evidence-Linked Suspect Profile + Contradictions + PDF/CSV Export | Mobile Profile Card | — | IO, Supervisor, Legal |

*\*Strict gate per BD-04 / `brd.md` §7.5: final classification lock & Sec 79(3)(b) notice generation require Web desktop step-up verification; mobile handles triage, remarks, and flagging.*

## 4. PWA & Offline Security Controls (§21.4)

- `public/manifest.webmanifest`: `name: "TN-CIIP CyberShield"`, `display: "standalone"`, `theme_color: "#0B1F3A"`, `background_color: "#F6F5F0"`, vector/PNG icons (192, 512, maskable).
- `public/sw.js`: Network-only for all `/api/*` and WebSocket paths — **zero sensitive response caching** in CacheStorage or IndexedDB. Caches app shell static assets only.
- Lost connectivity: Shows explicit offline banner with timestamp; disables outbound P3 send button and never silently queues messages for delayed dispatch.
- Push notifications (design rule): Payload contains opaque event ID & type only (`"New P1 HIGH alert"` / `"P3 escalation"`), zero suspect identifiers, phones, UPIs, or case numbers on lock screens.
- URL state reflection: All tabs, filters, active case/conversation IDs sync to query params (`?tab=&q=&status=`).
- Bilingual labels: Every nav item, button, status badge, disclaimer, and error uses `i18next` (`en` + `ta`).
