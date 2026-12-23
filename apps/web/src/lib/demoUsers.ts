/**
 * Unified Demo User Catalogue grouped by Operational Category.
 * Used by both LoginPage and Top-Right Profile Switcher so reviewers/auditors
 * can inspect WORKING vs RESTRICTED screens across every role cleanly.
 * Password for every synthetic demo account: ChangeMe-Demo-2026
 */
export interface DemoAccountDef {
  email: string;
  label: string;
  fullName: string;
  role: string;
  category: "Patrol & Intel" | "Investigation (Station)" | "Supervisory & Command" | "Honeypot & Profiling" | "Legal & Audit" | "System Admin";
  station: string;
  accessSummary: string;
  ragAllowed: string[];
  ragRestricted: string[];
  badge: string;
}

export const DEMO_PASSWORD_VALUE = "ChangeMe-Demo-2026";

export const DEMO_ACCOUNTS_CATALOG: DemoAccountDef[] = [
  {
    email: "patrol@demo.local",
    label: "Patrol Analyst (P1)",
    fullName: "SI Kavitha Rajan",
    role: "PATROL_ANALYST",
    category: "Patrol & Intel",
    station: "SYN-TN-CHN-01",
    badge: "TN-CCW-1042",
    accessSummary: "P1 Patrol, Citizen Triage, Advisory Drafts",
    ragAllowed: ["P1 Patrol", "Stations", "Workbench", "Public Advisories"],
    ragRestricted: ["P2 Air-Gap", "P3 Honeypot", "Admin Config"],
  },
  {
    email: "chn.io@demo.local",
    label: "Station A IO (Chennai)",
    fullName: "SI Arjun K",
    role: "INVESTIGATING_OFFICER",
    category: "Investigation (Station)",
    station: "SYN-TN-CHN-01",
    badge: "SYN-CHN-101",
    accessSummary: "SYN-TN-CHN-01 Cases/Forms/Tasks ONLY",
    ragAllowed: ["CHN Cases", "5-View Workbench", "BNSS §94/106"],
    ragRestricted: ["Madurai Cases (403)", "Legal Answer (403)", "Admin"],
  },
  {
    email: "mdu.io@demo.local",
    label: "Station B IO (Madurai)",
    fullName: "SI Meena S",
    role: "INVESTIGATING_OFFICER",
    category: "Investigation (Station)",
    station: "SYN-TN-MDU-01",
    badge: "SYN-MDU-201",
    accessSummary: "SYN-TN-MDU-01 Cases/Forms/Tasks ONLY",
    ragAllowed: ["MDU Cases", "MDU Tasks", "5-View Workbench"],
    ragRestricted: ["Chennai Cases (403)", "Legal Answer (403)", "Admin"],
  },
  {
    email: "io.karthik@demo.local",
    label: "Kaval IO Karthik (T1)",
    fullName: "Insp. Karthik Subramanian",
    role: "INVESTIGATING_OFFICER",
    category: "Investigation (Station)",
    station: "SYN-TN-CHN-01",
    badge: "TN-CCW-4418",
    accessSummary: "Full P2 Offline, P3 Honeypot, BNSS §94/106",
    ragAllowed: ["P2 CoWork", "P3 Honeypot", "BNSS Drafts", "Kaval Ops"],
    ragRestricted: ["Madurai Cases (403)", "Admin Flags"],
  },
  {
    email: "chn.sup@demo.local",
    label: "CHN Supervisor (Scoped)",
    fullName: "DSP Ramesh P",
    role: "SUPERVISOR",
    category: "Supervisory & Command",
    station: "SYN-TN-CHN-01",
    badge: "SYN-CHN-SUP",
    accessSummary: "Approve CHN Forms, Escalate SLA (No MDU)",
    ragAllowed: ["CHN Approve", "SLA Escalate", "P1 HITL Confirm"],
    ragRestricted: ["Madurai Cases (403)", "Admin Flags"],
  },
  {
    email: "supervisor@demo.local",
    label: "State DSP Supervisor",
    fullName: "DSP Muruganandam V",
    role: "SUPERVISOR",
    category: "Supervisory & Command",
    station: "CHN + MDU Scope",
    badge: "TN-CCW-0091",
    accessSummary: "Multi-station Approve, P3 Kill-Switch, Publish",
    ragAllowed: ["CHN + MDU", "P3 Kill-Switch", "Advisories", "Audit"],
    ragRestricted: ["Station Provision (Admin)"],
  },
  {
    email: "io@demo.local",
    label: "Honeypot / P2 Officer",
    fullName: "Insp. Karthik (CCW South)",
    role: "INVESTIGATING_OFFICER",
    category: "Honeypot & Profiling",
    station: "SYN-TN-CHN-01",
    badge: "TN-CCW-2081",
    accessSummary: "P3 Conversations, Store A/B, P2 Evidence",
    ragAllowed: ["P3 Honeypot", "Store A/B", "Persona Sim", "P2 CoWork"],
    ragRestricted: ["MDU Cases (403)", "Approve Own Form (403)"],
  },
  {
    email: "legal@demo.local",
    label: "Legal Cell Reviewer",
    fullName: "Adv. Priya Narayanan",
    role: "LEGAL_CELL",
    category: "Legal & Audit",
    station: "STATE_WIDE_VIEW",
    badge: "TN-LEG-0014",
    accessSummary: "Cited Consult Answers, Form/Advisory Approve",
    ragAllowed: ["Legal Answer", "KB Publish", "State View", "Audit"],
    ragRestricted: ["P3 Kill-Switch", "Station Provision"],
  },
  {
    email: "auditor@demo.local",
    label: "External / State Auditor",
    fullName: "Auditor Selvam R (Read-Only)",
    role: "AUDITOR",
    category: "Legal & Audit",
    station: "AUDIT_SCOPE",
    badge: "TN-AUD-0007",
    accessSummary: "Read-Only Audit Chain, Metrics & Compliance",
    ragAllowed: ["Audit Matrix", "Metrics", "KB Read"],
    ragRestricted: ["Write/Edit (403)", "P2 Raw Evidence (403)"],
  },
  {
    email: "admin@demo.local",
    label: "System Admin (Restricted)",
    fullName: "System Admin (TN-IT)",
    role: "ADMIN",
    category: "System Admin",
    station: "CONFIG_ONLY",
    badge: "TN-IT-0001",
    accessSummary: "Stations Config, Feature Flags, Audit Counts",
    ragAllowed: ["Provision TN", "Templates", "Feature Flags", "Audit"],
    ragRestricted: ["Case Content (403)", "P2 Evidence (403)", "P1/P3 Ops"],
  },
  {
    email: "admin.meena@demo.local",
    label: "Kaval Admin Meena (T1)",
    fullName: "DSP Meena Sundaram",
    role: "ADMIN",
    category: "System Admin",
    station: "CONFIG_ONLY",
    badge: "TN-CCW-1092",
    accessSummary: "Audit Export, Anonymiser, Flags (No Case Read)",
    ragAllowed: ["Audit Export", "Anonymiser", "Templates", "Flags"],
    ragRestricted: ["Case Content (403)", "P2 Chat (403)", "P2 Parse (403)"],
  },
];

export const DEMO_CATEGORIES = [
  "Patrol & Intel",
  "Investigation (Station)",
  "Supervisory & Command",
  "Honeypot & Profiling",
  "Legal & Audit",
  "System Admin",
] as const;
