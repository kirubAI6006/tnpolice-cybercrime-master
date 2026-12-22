# TN-CIIP — Tamil Nadu Police Design System

**Document ID:** `TN-CIIP-DS-001`  
**Version:** 1.0  
**Direction:** Authoritative operational command ledger grounded in **Tamil Nadu Police Official Uniform & Crest Colors**. Calm, crisp, high-contrast for 8-hour shift legibility on both desktop control rooms and field mobile phones (`320px–1440px+`).  
**Anti-Slop Guarantee:** Zero purple/violet, zero decorative gradients/glows, zero glassmorphism blobs, zero emoji as UI icons, zero uppercase eyebrow clutter, zero unnecessary entrance animations.

---

## 1. Three-Layer Token Architecture

### Layer 1: Primitive Tokens (Tamil Nadu Police Palette)
| Token | Hex | Official Origin |
|---|---|---|
| `--tnp-navy-950` | `#071528` | Deep ceremonial dress navy (hover/pressed dark) |
| `--tnp-navy-900` | `#0B1F3A` | **Official Police Dress Navy** (primary brand) |
| `--tnp-navy-800` | `#132F56` | Active/hover navy surface |
| `--tnp-navy-100` | `#E6ECF4` | Soft navy info tint |
| `--tnp-crimson-700` | `#7F1D1D` | Deep crest crimson (hover danger) |
| `--tnp-crimson-600` | `#9B1C1C` | **Official TN Police Crest Crimson** (kill-switch/critical/danger ONLY) |
| `--tnp-crimson-50` | `#FEF2F2` | Danger alert tint |
| `--tnp-brass-700` | `#926212` | High-contrast brass text on light |
| `--tnp-brass-600` | `#B47B1A` | **Uniform Brass / Khaki Gold** (crest accent, active indicator) |
| `--tnp-brass-400` | `#D4A23C` | Light gold strip / active mobile tab highlight on Navy |
| `--tnp-brass-50` | `#FDF8EC` | Highlighted advisory/review row tint |
| `--tnp-khaki-100` | `#EDEAE0` | Subtle muted panel surface |
| `--tnp-khaki-50` | `#F6F5F0` | **Warm Khaki Parchment Canvas** (app background) |
| `--tnp-white` | `#FFFFFF` | Ledger card & data table surface |
| `--tnp-slate-300` | `#DDD9CE` | Khaki-slate hairline border |
| `--tnp-ink-900` | `#111827` | Primary body ink (`>15:1` contrast on white) |
| `--tnp-ink-600` | `#4B5563` | Secondary/meta ink (`>7:1` contrast on white) |
| `--tnp-green-800` | `#166534` | Verified / Benign / Hash OK (`>6.5:1`) |
| `--tnp-green-50` | `#F0FDF4` | Verified surface tint |
| `--tnp-amber-800` | `#854D0E` | Needs Verification / Medium Risk / Low OCR |
| `--tnp-amber-50` | `#FEFCE8` | Warning surface tint |
| `--tnp-blue-800` | `#1E40AF` | Neutral Info / Citation / Under Monitoring |
| `--tnp-blue-50` | `#EFF6FF` | Info surface tint |

### Layer 2: Semantic Tokens (`@theme` / `:root`)
```css
:root {
  --bg-canvas: var(--tnp-khaki-50);
  --bg-surface: var(--tnp-white);
  --bg-subtle: var(--tnp-khaki-100);
  --bg-command: var(--tnp-navy-900);
  --fg-primary: var(--tnp-ink-900);
  --fg-secondary: var(--tnp-ink-600);
  --fg-on-command: var(--tnp-white);
  --border-default: var(--tnp-slate-300);
  --accent-authority: var(--tnp-brass-600);
  --accent-strip: var(--tnp-brass-400);
  --status-critical: var(--tnp-crimson-600);
  --status-critical-bg: var(--tnp-crimson-50);
  --status-ok: var(--tnp-green-800);
  --status-ok-bg: var(--tnp-green-50);
  --status-warn: var(--tnp-amber-800);
  --status-warn-bg: var(--tnp-amber-50);
  --status-info: var(--tnp-blue-800);
  --status-info-bg: var(--tnp-blue-50);
  --focus-ring: var(--tnp-navy-900);
}
```
`<meta name="theme-color" content="#0B1F3A" />` matches command header & mobile chrome.

### Layer 3: Component Tokens
- **Top Authority Strip:** `3px solid var(--accent-strip)` above header (subtle uniform braid signature).
- **Primary Button:** bg `--tnp-navy-900`, hover `--tnp-navy-800`, text `#FFFFFF`, min height `44px` on touch / `36px` on dense desktop (`lg:`).
- **Secondary Button:** bg `#FFFFFF`, border `1px solid --tnp-slate-300`, text `--tnp-ink-900`, hover bg `--tnp-khaki-50`.
- **Kill-Switch / Destructive Button:** bg `--tnp-crimson-600`, hover `--tnp-crimson-700`, text `#FFFFFF`. Reserved exclusively for P3 **PAUSE/KILL AI**, Stop Engagement, Revoke, Reject-permanent.
- **Brass Badge / Active Nav Marker:** `3px` left border (desktop sidebar) or `2px` top bar (mobile bottom tab) in `--tnp-brass-400`.
- **Focus Ring:** `2px solid --focus-ring` with `2px` offset via `:focus-visible` (never stripped).

## 2. Typography (Offline-Safe & Bilingual `en` + `ta`)

- **UI Primary:** `"Atkinson Hyperlegible", "Inter", "Noto Sans Tamil", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`
- **Tamil Script Rule:** Bundle `Noto Sans Tamil` locally inside `apps/web/public/fonts/` (no external CDN dependency — satisfies NC-2 / air-gap P2). Tamil body minimum `15px`, line-height `1.6`.
- **Monospace (hashes, IDs, UPI, phones, IP, timestamps):** `"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace` with `font-variant-numeric: tabular-nums`.
- **Scale:** `12px` (meta) · `13px` (table dense) · `14px` (controls) · `15px` (body/Tamil) · `18px` (panel heading) · `22px` (page title) · `28px` (KPI numerals).
- **Heading wrap:** `text-wrap: balance`. Ellipsis `…`, curly quotes where prose. `translate="no"` on hashes, case numbers, IDs, indicators.

## 3. Spacing, Layout & Radius

- Base grid: `4px` (`4 / 8 / 12 / 16 / 24 / 32px`).
- Radius: `6px` controls/inputs/badges · `8px` cards/panels/dialogs · `9999px` status dots only.
- Shadows: none on flat ledger cards (1px `--tnp-slate-300` hairline defines structure); subtle elevation strictly on `<dialog>` modals and sticky mobile bars.
- Max nesting: 2 bordered containers deep. Equal left/right content edges.

## 4. Status → Tone Mapping (Icon + Text + Color, Never Color Alone)

| Statuses | Tone | Colors | Icon (Lucide, `aria-hidden="true"`) |
|---|---|---|---|
| `NEW`, `UNKNOWN`, `PENDING`, `READY`, `QUEUED`, `NOT_FOUND` | neutral | `#374151` / `#F3F4F6` | `Circle` / `Clock` |
| `PREVIOUSLY_REPORTED`, `SUSPECTED`, `MEDIUM`, `NEEDS_OCR`, `LOW_CONFIDENCE`, `WARNING`, `RESTRICTED`, `PENDING_APPROVAL`, `CLAIMED` | warn | `#854D0E` / `#FEFCE8` | `AlertTriangle` |
| `BLACKLISTED_CONFIRMED`, `HIGH`, `CRITICAL`, `ERROR`, `HASH_MISMATCH`, `FAILED`, `REJECTED`, `KILLED` | critical | `#9B1C1C` / `#FEF2F2` | `ShieldAlert` |
| `WHITELISTED`, `LOW`, `CONFIRMED`, `BENIGN_FALSE_POSITIVE`, `PARSED`, `HASH_OK`, `VERIFIED`, `CONNECTED` | ok | `#166534` / `#F0FDF4` | `ShieldCheck` |
| `UNDER_MONITORING`, `NOT_ASSESSED`, `NOT_RUN_OFFLINE`, `ADVISORY`, `INFERRED`, `OBSERVED` | info | `#1E40AF` / `#EFF6FF` | `Info` / `Eye` |

## 5. Core Reusable Components

1. **CommandHeader**: `3px` brass strip, Navy `#0B1F3A` bar, TN Police custom geometric Shield SVG mark (not an emoji), app name + bilingual subtitle, active Zone pill (`ZONE A · B · C`), `EN | தமிழ்` instant switch, session lock button, user/role chip.
2. **ZoneBanner**: Explicit persistent strip inside P2 (`ZONE B · LOOPBACK ONLY · ZERO EGRESS`) and global subtle disclaimer footer (`AI outputs are decision support — verify with original evidence`).
3. **CitationChip**: Clickable pill `[Case · File · Row/Page]` (+ `OCR 87%` warning tone when below threshold). Opens source record drawer.
4. **HashBadge**: Monospace first-12 SHA-256 + one-tap copy button with `aria-live="polite"` feedback.
5. **ConfirmDialog**: Native HTML `<dialog>` (`showModal()`) with `overscroll-behavior: contain` and mandatory audit reason field for Kill-Switch, Stop Engagement, Reject, Delete, Revoke.
6. **DataTable**: Dense tabular rows with `tabular-nums` on `>=768px`; automatic stacked label/value ledger cards on `<768px` (zero horizontal page scroll).
7. **StatusBadge**: Always dot/icon + crisp text label.
8. **LockOverlay**: 30-min inactivity lock concealing all case content until password re-auth.
9. **EmptyState / RefusalCard**: Actionable guidance or exact P2 refusal copy (`"The stored records do not contain this information."` / Tamil equivalent).

## 6. Motion & Accessibility Rules

- Only `background-color`, `border-color`, `color`, `opacity`, `transform` transitions (`150ms ease`). Never `transition: all`.
- Full `@media (prefers-reduced-motion: reduce)` disabling non-essential motion.
- Keyboard-first: skip link (`Skip to main content`), Escape closes dialogs/drawers, visible `:focus-visible` outlines, logical `<h1>`–`<h6>` hierarchy, explicit `<label htmlFor>`, `aria-label` on icon buttons, `aria-live="polite"` for toasts/status changes.
- Safe areas: `env(safe-area-inset-top/bottom/left/right)` on fixed mobile bars.
- `touch-action: manipulation`, no `user-scalable=no`.
