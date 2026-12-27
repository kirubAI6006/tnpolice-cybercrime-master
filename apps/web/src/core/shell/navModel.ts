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

export interface NavItem {
  to: string;
  label: string;
  labelTa: string;
  short: string;
  count?: number;
  countTone?: CountTone;
  icon: React.ComponentType<{ className?: string }>;
  restricted?: boolean;
}

export interface NavModel {
  primary: NavItem[];
  more: NavItem[];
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

export function buildNavModel(role: string, c: MenuCounts, unreadMsgs: number): NavModel {
  const isAdmin = role === "ADMIN";
  return {
    primary: [
      { to: "/", label: "Home", labelTa: "முகப்பு", short: "Home", icon: LayoutDashboard },
      { to: "/search", label: "Search", labelTa: "தேடல்", short: "Search", count: c.crossIocs || undefined, countTone: "slate", icon: Search, restricted: isAdmin },
      {
        to: "/stations",
        label: "Cases & Tasks",
        labelTa: "வழக்குகள்",
        short: "Cases",
        count: c.tasksOverdue > 0 ? c.tasksOverdue : c.stationsCases || undefined,
        countTone: c.tasksOverdue > 0 ? "red" : "green",
        icon: Building2,
      },
      { to: "/financial", label: "Money Trail", labelTa: "பணப் பாதை", short: "Money", count: c.finAlerts, countTone: "red", icon: Scale, restricted: isAdmin },
      { to: "/patrol", label: "Website Patrol", labelTa: "இணைய ரோந்து", short: "Patrol", count: c.p1Pending || undefined, countTone: "amber", icon: Radar, restricted: isAdmin },
      { to: "/investigate", label: "AI Case Assistant", labelTa: "AI உதவி", short: "Ask AI", icon: FolderLock, restricted: role !== "INVESTIGATING_OFFICER" },
    ],
    more: [
      { to: "/workbench", label: "Timeline & Links", labelTa: "காலவரிசை & தொடர்பு", short: "Timeline", icon: GitFork, restricted: isAdmin },
      { to: "/honeypot", label: "Honeypots", labelTa: "கட்டுப்படுத்தப்பட்ட வலையமைப்பு", short: "Honeypot", count: c.p3Active || undefined, countTone: "amber", icon: MessageSquareWarning, restricted: !["INVESTIGATING_OFFICER", "SUPERVISOR", "LEGAL_CELL"].includes(role) },
      { to: "/messages", label: "Messages", labelTa: "செய்திகள்", short: "Messages", count: unreadMsgs || undefined, countTone: "amber", icon: MessageSquare },
      { to: "/directory", label: "Police & Bank Contacts", labelTa: "தொடர்பு எண்கள்", short: "Contacts", icon: BookUser },
      { to: "/governance", label: "Legal & Citizen Desk", labelTa: "சட்ட உதவி", short: "Legal", count: c.openConsults || undefined, countTone: "amber", icon: Scale },
      { to: "/m4", label: "Case Summary (M4)", labelTa: "வழக்கு சுருக்கம்", short: "Summary", icon: FileSearch },
      { to: "/kaval-ops", label: "Operations Suite", labelTa: "செயல்பாடுகள்", short: "Ops", icon: ShieldCheck },
      { to: "/admin", label: "Activity Log & Admin", labelTa: "தணிக்கை & நிர்வாகம்", short: "Audit", count: c.auditEvents || undefined, countTone: "green", icon: ShieldCheck, restricted: !["ADMIN", "SUPERVISOR", "LEGAL_CELL", "AUDITOR"].includes(role) },
      { to: "/about", label: "Public Citizen Portal", labelTa: "பொதுமக்கள் போர்டல்", short: "Public", icon: Bell },
    ],
  };
}

export const COUNT_TONE_CLASS: Record<CountTone, string> = {
  red: "bg-[#9B1C1C] text-white",
  amber: "bg-[#D4A23C] text-[#0B1F3A]",
  green: "bg-[#1F7A45] text-white",
  slate: "bg-white/15 text-white",
};
