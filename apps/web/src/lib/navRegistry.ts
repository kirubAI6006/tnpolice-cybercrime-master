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
  investigations: "#4F46E5", // P2 Investigations (Indigo)
  financial: "#047857",    // Financial Trail (Emerald)
  telecom: "#0E7490",      // Telecom (Cyan)
  evidence: "#6D28D9",     // Digital Evidence (Violet)
  engagement: "#B45309",   // P3 Controlled Engagement (Amber)
  collaboration: "#475569", // Collaboration (Blue-Grey)
  governance: "#334155",   // Reports & Governance (Slate)
  help: "#1D4ED8",         // Help & Learning (Distinct Blue)
} as const;

export const ROUTE_META: Record<string, RouteNavMeta> = {
  "/": { path: "/", section: "Command Centre", title: "Command Dashboard", zoneLabel: "COMMAND", accentHex: MODULE_ACCENTS.command, helpSlug: "platform-introduction" },
  "/m4": { path: "/m4", section: "Command Centre", title: "M4 Case Intelligence", zoneLabel: "M4 · S9", accentHex: MODULE_ACCENTS.command, helpSlug: "financial-trail" },
  "/patrol": { path: "/patrol", section: "Intelligence (P1)", title: "P1 Cyber Patrolling", zoneLabel: "ZONE A · P1", accentHex: MODULE_ACCENTS.intelligence, helpSlug: "cyber-patrolling" },
  "/search": { path: "/search", section: "Intelligence (P1)", title: "Indicator Registry (IOC)", zoneLabel: "IOC INDEX", accentHex: MODULE_ACCENTS.intelligence, helpSlug: "cyber-patrolling" },
  "/kaval-ops": { path: "/kaval-ops", section: "Intelligence (P1)", title: "Kaval Ops Suite (T1–T3)", zoneLabel: "KAVAL OPS", accentHex: MODULE_ACCENTS.intelligence, helpSlug: "cyber-patrolling" },
  "/stations": { path: "/stations", section: "Investigations (P2)", title: "Stations, Cases & 13 Forms", zoneLabel: "STATION OPS", accentHex: MODULE_ACCENTS.investigations, helpSlug: "case-management" },
  "/financial": { path: "/financial", section: "Investigations (P2)", title: "Money Trail Intelligence", zoneLabel: "FINANCIAL TRAIL", accentHex: MODULE_ACCENTS.financial, helpSlug: "financial-trail" },
  "/workbench": { path: "/workbench", section: "Investigations (P2)", title: "5-View Workbench & Custody", zoneLabel: "WORKBENCH · P2", accentHex: MODULE_ACCENTS.evidence, helpSlug: "digital-evidence-forensics" },
  "/investigate": { path: "/investigate", section: "Investigations (P2)", title: "AI Investigation Chat & CoWork", zoneLabel: "ZONE B · P2", accentHex: MODULE_ACCENTS.investigations, helpSlug: "ai-assistant" },
  "/honeypot": { path: "/honeypot", section: "Controlled Engagement (P3)", title: "P3 Interactive Honeypots", zoneLabel: "ZONE C · P3", accentHex: MODULE_ACCENTS.engagement, helpSlug: "honeypot-engagement" },
  "/directory": { path: "/directory", section: "Collaboration", title: "Police & Nodal Directory", zoneLabel: "DIRECTORY", accentHex: MODULE_ACCENTS.collaboration, helpSlug: "case-management" },
  "/messages": { path: "/messages", section: "Collaboration", title: "Internal Coordination Messages", zoneLabel: "MESSAGES", accentHex: MODULE_ACCENTS.collaboration, helpSlug: "case-management" },
  "/governance": { path: "/governance", section: "Collaboration", title: "Legal, Forensics & Citizen Triage", zoneLabel: "GOVERNANCE · P7", accentHex: MODULE_ACCENTS.governance, helpSlug: "reports-court-preparation" },
  "/admin": { path: "/admin", section: "Reports & Governance", title: "Audit Chain, Flags & Administration", zoneLabel: "ADMIN · AUDIT", accentHex: MODULE_ACCENTS.governance, helpSlug: "user-roles-security" },
  "/about": { path: "/about", section: "Reports & Governance", title: "Public Citizen Portal", zoneLabel: "PUBLIC", accentHex: MODULE_ACCENTS.governance, helpSlug: "platform-introduction" },
  "/help": { path: "/help", section: "Help & Learning", title: "Help & Learning Centre (12 Categories)", zoneLabel: "HELP CENTRE", accentHex: MODULE_ACCENTS.help, helpSlug: "platform-introduction" },
};

export function resolveRouteMeta(pathname: string): RouteNavMeta {
  if (ROUTE_META[pathname]) return ROUTE_META[pathname];
  const hit = Object.values(ROUTE_META).find((m) => m.path !== "/" && pathname.startsWith(m.path));
  return hit || ROUTE_META["/"];
}
