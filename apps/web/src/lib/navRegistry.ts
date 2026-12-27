/**
 * Structured Navigation Registry & Restrained Module Accent Tokens (WCAG 2.2 AA).
 * Single source of truth for breadcrumbs, zone badges, contextual help slugs, and module accents.
 */

export interface RouteNavMeta {
  path: string;
  section: string;
  title: string;
  zoneLabel: string;
  accentHex: string;
  helpSlug: string;
}

export const MODULE_ACCENTS = {
  command: "#2563EB",      // Command Centre (Navy / Blue)
  intelligence: "#0F766E", // P1 Intelligence (Teal)
  investigations: "#1B3F70", // P2 Investigations (Navy)
  financial: "#047857",    // Financial Trail (Emerald)
  telecom: "#0E7490",      // Telecom (Cyan)
  evidence: "#8A5A12",     // Digital Evidence (Bronze)
  engagement: "#B45309",   // P3 Controlled Engagement (Amber)
  collaboration: "#475569", // Collaboration (Blue-Grey)
  governance: "#334155",   // Reports & Governance (Slate)
  help: "#1D4ED8",         // Help & Learning (Distinct Blue)
} as const;

export const ROUTE_META: Record<string, RouteNavMeta> = {
  "/": { path: "/", section: "Overview", title: "Home Dashboard", zoneLabel: "HOME", accentHex: MODULE_ACCENTS.command, helpSlug: "platform-introduction" },
  "/m4": { path: "/m4", section: "Overview", title: "Case Overview & Reports", zoneLabel: "OVERVIEW", accentHex: MODULE_ACCENTS.command, helpSlug: "financial-trail" },
  "/patrol": { path: "/patrol", section: "Online Patrol (P1)", title: "Check Suspicious Websites", zoneLabel: "PATROL · P1", accentHex: MODULE_ACCENTS.intelligence, helpSlug: "cyber-patrolling" },
  "/search": { path: "/search", section: "Overview", title: "Search Phone / UPI / Link", zoneLabel: "SEARCH", accentHex: MODULE_ACCENTS.intelligence, helpSlug: "cyber-patrolling" },
  "/kaval-ops": { path: "/kaval-ops", section: "Online Patrol (P1)", title: "Operations & Readiness", zoneLabel: "OPS SUITE", accentHex: MODULE_ACCENTS.intelligence, helpSlug: "cyber-patrolling" },
  "/stations": { path: "/stations", section: "Case Investigation (P2)", title: "Station Cases & Tasks", zoneLabel: "STATIONS", accentHex: MODULE_ACCENTS.investigations, helpSlug: "case-management" },
  "/financial": { path: "/financial", section: "Case Investigation (P2)", title: "Trace Stolen Money", zoneLabel: "MONEY TRAIL", accentHex: MODULE_ACCENTS.financial, helpSlug: "financial-trail" },
  "/workbench": { path: "/workbench", section: "Case Investigation (P2)", title: "Timeline & Link Graph", zoneLabel: "WORKBENCH", accentHex: MODULE_ACCENTS.evidence, helpSlug: "digital-evidence-forensics" },
  "/investigate": { path: "/investigate", section: "Case Investigation (P2)", title: "Case Files & AI Assistant", zoneLabel: "OFFLINE · P2", accentHex: MODULE_ACCENTS.investigations, helpSlug: "ai-assistant" },
  "/honeypot": { path: "/honeypot", section: "Approved Decoys (P3)", title: "Controlled Honeypots", zoneLabel: "HONEYPOT · P3", accentHex: MODULE_ACCENTS.engagement, helpSlug: "honeypot-engagement" },
  "/directory": { path: "/directory", section: "Team & Support", title: "Police & Bank Contacts", zoneLabel: "CONTACTS", accentHex: MODULE_ACCENTS.collaboration, helpSlug: "case-management" },
  "/messages": { path: "/messages", section: "Team & Support", title: "Officer Messages", zoneLabel: "MESSAGES", accentHex: MODULE_ACCENTS.collaboration, helpSlug: "case-management" },
  "/governance": { path: "/governance", section: "Team & Support", title: "Legal & Citizen Desk", zoneLabel: "LEGAL DESK", accentHex: MODULE_ACCENTS.governance, helpSlug: "reports-court-preparation" },
  "/admin": { path: "/admin", section: "Audit & Public", title: "Activity Log & Admin", zoneLabel: "AUDIT", accentHex: MODULE_ACCENTS.governance, helpSlug: "user-roles-security" },
  "/about": { path: "/about", section: "Audit & Public", title: "Public Citizen Portal", zoneLabel: "PUBLIC", accentHex: MODULE_ACCENTS.governance, helpSlug: "platform-introduction" },
  "/help": { path: "/help", section: "Help & Learning", title: "Help & Visual Guides", zoneLabel: "HELP", accentHex: MODULE_ACCENTS.help, helpSlug: "platform-introduction" },
};

export function resolveRouteMeta(pathname: string): RouteNavMeta {
  if (ROUTE_META[pathname]) return ROUTE_META[pathname];
  const hit = Object.values(ROUTE_META).find((m) => m.path !== "/" && pathname.startsWith(m.path));
  return hit || ROUTE_META["/"];
}
