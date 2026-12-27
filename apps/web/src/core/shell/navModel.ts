import React from "react";
import {
  Bell,
  BookUser,
  Building2,
  FileSearch,
  FolderLock,
  GitFork,
  LayoutDashboard,
  MessageSquare,
  MessageSquareWarning,
  Radar,
  Scale,
  Search,
  ShieldCheck,
} from "lucide-react";

export type CountTone = "red" | "amber" | "green" | "slate";

export interface NavChild {
  to: string;
  label: string;
  count?: number;
  tone?: "red" | "amber";
}

export interface NavItem {
  to: string;
  label: string;
  short: string;
  count?: number;
  countTone?: CountTone;
  icon: React.ComponentType<{ className?: string }>;
  restricted?: boolean;
  children?: NavChild[];
}

export interface NavGroup {
  group: string;
  items: NavItem[];
}

export interface MenuCounts {
  stationsCases: number;
  tasksOverdue: number;
  p1Pending: number;
  p3Active: number;
  crossIocs: number;
  auditEvents: number;
  openConsults: number;
  kbRefs: number;
  citizenSubs: number;
  finAlerts: number;
}

export function buildNavGroups(role: string, c: MenuCounts, unreadMsgs: number, notifUnread: number): NavGroup[] {
  const isAdmin = role === "ADMIN";
  return [
    {
      group: "Command Centre",
      items: [
        { to: "/", label: "Command Dashboard", short: "Dashboard", icon: LayoutDashboard },
        { to: "/m4", label: "M4 Case Intelligence", short: "Case Intel", icon: FileSearch },
      ],
    },
    {
      group: "Intelligence",
      items: [
        {
          to: "/patrol",
          label: "Cyber Patrolling",
          short: "Patrol",
          count: c.p1Pending || undefined,
          countTone: "amber",
          icon: Radar,
          restricted: isAdmin,
          children: [
            { to: "/patrol?tab=queue", label: "Domains & HITL Gate", count: c.p1Pending || undefined, tone: "amber" },
            { to: "/patrol?tab=patrol", label: "6-Agent Patrol Run" },
            { to: "/patrol?tab=import", label: "NCRP Intake & CSV" },
            { to: "/patrol?tab=rules", label: "Scoring Rules" },
            { to: "/patrol?tab=notices", label: "Notices §79(3)(b)" },
          ],
        },
        { to: "/search", label: "Indicator Registry", short: "IOC Search", count: c.crossIocs || undefined, countTone: "slate", icon: Search, restricted: isAdmin },
        {
          to: "/kaval-ops",
          label: "Kaval Ops Suite",
          short: "Kaval Ops",
          icon: ShieldCheck,
          children: [
            { to: "/kaval-ops?tab=patrol", label: "6-Agent Patrol" },
            { to: "/kaval-ops?tab=rules", label: "Scoring Rules" },
            { to: "/kaval-ops?tab=bnss", label: "BNSS §94/106" },
            { to: "/kaval-ops?tab=simulator", label: "Persona Simulator" },
            { to: "/kaval-ops?tab=stores", label: "Test Stores A/B" },
            { to: "/kaval-ops?tab=audit-matrix", label: "Audit Scorecard" },
          ],
        },
      ],
    },
    {
      group: "Investigations",
      items: [
        {
          to: "/stations",
          label: "Stations & Cases",
          short: "Stations",
          count: c.stationsCases || undefined,
          countTone: c.tasksOverdue > 0 ? "red" : "green",
          icon: Building2,
          children: [
            { to: "/stations?tab=metrics", label: "Station Metrics" },
            { to: "/stations?tab=stations", label: "Master Config" },
            { to: "/stations?tab=cases", label: "Cases & 13 Forms", count: c.stationsCases || undefined },
            { to: "/stations?tab=tasks", label: "Tasks & SLA", count: c.tasksOverdue || undefined, tone: "red" },
            { to: "/stations?tab=notifications", label: "Inbox & Alerts", count: notifUnread || undefined, tone: "amber" },
            { to: "/stations?tab=template", label: "Common Template" },
          ],
        },
        { to: "/financial", label: "Money Trail Intelligence", short: "Money Trail", count: c.finAlerts, countTone: "red", icon: Scale, restricted: isAdmin },
        {
          to: "/workbench",
          label: "5-View Workbench",
          short: "Workbench",
          count: c.kbRefs || undefined,
          countTone: "slate",
          icon: GitFork,
          restricted: isAdmin,
          children: [
            { to: "/workbench?tab=matrix", label: "Offence & Gaps" },
            { to: "/workbench?tab=timeline", label: "Timeline" },
            { to: "/workbench?tab=graph", label: "Entity Graph" },
            { to: "/workbench?tab=money", label: "Money Trail" },
            { to: "/workbench?tab=infra", label: "Infra & Location" },
            { to: "/workbench?tab=kb", label: "Knowledge Base", count: c.kbRefs || undefined },
          ],
        },
        {
          to: "/investigate",
          label: "AI Investigation CoWork",
          short: "CoWork",
          icon: FolderLock,
          restricted: role !== "INVESTIGATING_OFFICER",
          children: [
            { to: "/investigate?tab=chat", label: "Chat, Intake & OCR" },
            { to: "/investigate?tab=records", label: "Parsed Records" },
            { to: "/investigate?tab=analytics", label: "Analytics" },
            { to: "/investigate?tab=cowork", label: "CoWork & Legal" },
            { to: "/investigate?tab=docs", label: "Document Generation" },
          ],
        },
      ],
    },
    {
      group: "Controlled Engagement",
      items: [
        {
          to: "/honeypot",
          label: "Interactive Honeypots",
          short: "Honeypot",
          count: c.p3Active || undefined,
          countTone: "amber",
          icon: MessageSquareWarning,
          restricted: !["INVESTIGATING_OFFICER", "SUPERVISOR", "LEGAL_CELL"].includes(role),
        },
      ],
    },
    {
      group: "Collaboration",
      items: [
        { to: "/directory", label: "Police & Nodal Directory", short: "Directory", icon: BookUser },
        { to: "/messages", label: "Internal Messages", short: "Messages", count: unreadMsgs || undefined, countTone: "amber", icon: MessageSquare },
        {
          to: "/governance",
          label: "Legal, Forensics & Citizen",
          short: "Governance",
          count: c.openConsults || undefined,
          countTone: "amber",
          icon: Scale,
          children: [
            { to: "/governance?tab=consults", label: "Legal / Forensic", count: c.openConsults || undefined, tone: "amber" },
            { to: "/governance?tab=validation", label: "AI Validation" },
            { to: "/governance?tab=citizen", label: "Citizen & Feed", count: c.citizenSubs || undefined },
            { to: "/governance?tab=experts", label: "Expert Directory" },
          ],
        },
      ],
    },
    {
      group: "Reports & Governance",
      items: [
        {
          to: "/admin",
          label: "Audit Chain & Admin",
          short: "Audit",
          count: c.auditEvents || undefined,
          countTone: "green",
          icon: ShieldCheck,
          restricted: !["ADMIN", "SUPERVISOR", "LEGAL_CELL", "AUDITOR"].includes(role),
        },
        { to: "/about", label: "Public Citizen Portal", short: "Public Portal", icon: Bell },
      ],
    },
  ];
}

export const COUNT_TONE_CLASS: Record<CountTone, string> = {
  red: "bg-[#9B1C1C] text-white",
  amber: "bg-[#D4A23C] text-[#0B1F3A]",
  green: "bg-[#1F7A45] text-white",
  slate: "bg-white/15 text-white",
};
