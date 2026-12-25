# Navigation Audit, Information Architecture & Visual States

**Date:** 25 December 2026  
**Scope:** TN-CIIP Global Navigation, Collapsible Sidebar, Breadcrumbs, Module Accents, Page-Level Tabs & Help Launcher

---

## 1. Navigation Inventory (All 16 Verified SPA Routes — 0 Broken / 0 Orphan)

| Route | Page | Operational Section | Zone / Accent | Status | Allowed Roles | Help Slug |
|---|---|---|---|---|---|---|
| `/` | Command Dashboard | Command Centre | Navy (`#2563EB`) | **Available** | All authenticated | `platform-introduction` |
| `/m4` | M4 Case Intelligence | Command Centre | Navy (`#2563EB`) | **Available** | All authenticated | `financial-trail` |
| `/patrol` | P1 Cyber Patrolling | Intelligence (P1) | Teal (`#0F766E`) | **Available** | Non-Admin | `cyber-patrolling` |
| `/search` | Indicator Registry (IOC) | Intelligence (P1) | Teal (`#0F766E`) | **Available** | Non-Admin | `cyber-patrolling` |
| `/kaval-ops` | Kaval Ops Suite (T1–T3) | Intelligence (P1) | Teal (`#0F766E`) | **Available** | All authenticated | `cyber-patrolling` |
| `/stations` | Stations, Cases & 13 Forms | Investigations (P2) | Indigo (`#4F46E5`) | **Available** | All (Admin metadata-only) | `case-management` |
| `/financial` | Money Trail Intelligence | Investigations (P2) | Emerald (`#047857`) | **Available** | IO, Sup, Analyst, Legal | `financial-trail` |
| `/workbench` | 5-View Workbench & Custody | Investigations (P2) | Violet (`#6D28D9`) | **Available** | IO, Sup, Analyst, Legal | `digital-evidence-forensics` |
| `/investigate` | AI Investigation Chat & CoWork | Investigations (P2) | Indigo (`#4F46E5`) | **Available** (Demo online flag active) | IO (`403` Admin) | `ai-assistant` |
| `/honeypot` | P3 Interactive Honeypots | Controlled Engagement (P3) | Amber (`#B45309`) | **Available** (Synthetic demo) | IO, Sup, Legal (`403` Admin/Patrol) | `honeypot-engagement` |
| `/directory` | Police & Nodal Directory | Collaboration | Blue-Grey (`#475569`) | **Available** | All authenticated | `case-management` |
| `/messages` | Internal Coordination Messages | Collaboration | Blue-Grey (`#475569`) | **Available** | All authenticated | `case-management` |
| `/governance` | Legal, Forensics & Citizen Triage | Collaboration | Slate (`#334155`) | **Available** | All authenticated | `reports-court-preparation` |
| `/admin` | Audit Chain, Flags & Administration | Reports & Governance | Slate (`#334155`) | **Available** | Admin, Sup, Legal, Auditor | `user-roles-security` |
| `/about` | Public Citizen Portal | Reports & Governance | Slate (`#334155`) | **Available** | Public / All | `platform-introduction` |
| `/help` | Help & Learning Centre (12 Categories) | Help & Learning (Header Left of Profile) | Blue (`#1D4ED8`) | **Available** | All authenticated | `platform-introduction` |

---

## 2. Visual Hierarchy & Accessibility Improvements Implemented
1. **Collapsible Desktop Sidebar:** `PanelLeftClose` / `PanelLeftOpen` toggle switches smoothly between `w-[264px]` expanded and `w-[68px]` icon-only collapsed mode while preserving active left-border accents and native tooltips.
2. **Restrained Module Accents (`navRegistry.ts`):** Consistent WCAG-AA accents separate Command Centre, P1 Intelligence, P2 Investigations, Financial Trail, Digital Evidence, P3 Controlled Engagement, Collaboration, Governance, and Help.
3. **Live Breadcrumb & Contextual Help Strip:** Every screen renders `Section › Current Page` + Zone Pill + one-click contextual `Help Guide` (`/help?category=<slug>`) at top of `<main>`.
4. **High-Contrast Segmented Page Tabs (`.tab-strip`):** Distinct container surface (`#EDEAE0/72`), crisp inactive white buttons, unmistakably filled active state (`#0B1F3A`), visible keyboard `focus-visible` gold ring (`#D4A23C`), and horizontal scroll on tablet/mobile.
5. **Header Placement:** `CircleHelp` Help & Learning launcher positioned immediately to the **left of the User Profile** control across all screens.
6. **Zero Sensitive Leaks & Zero Dead Links:** Menu badges use only numeric operational counts; no victim names, accounts, or phone numbers appear in navigation labels.
