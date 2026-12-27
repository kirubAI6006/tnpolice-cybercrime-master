import React, { useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router";
import {
  Bell,
  BookUser,
  Building2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CircleHelp,
  FileSearch,
  FolderLock,
  GitFork,
  Globe,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  MessageSquareWarning,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Radar,
  Scale,
  Search,
  ShieldCheck,
  Sun,
  User,
  WifiOff,
  X,
} from "lucide-react";
import { apiFetch, IS_STATIC_DEMO } from "../lib/api";
import { DEMO_ACCOUNTS_CATALOG, DEMO_CATEGORIES, DEMO_PASSWORD_VALUE } from "../lib/demoUsers";
import { resolveRouteMeta } from "../lib/navRegistry";
import { useAuth } from "./AuthContext";
import { Button, TnpShieldMark } from "../components/ui/Primitives";

interface HeaderNotif {
  notif_id: string;
  station_id: string;
  severity: string;
  category: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, locked, lang, setLang, t, login, lock, unlock, logout } = useAuth();
  const [switchingUser, setSwitchingUser] = useState<string | null>(null);
  const [unlockPw, setUnlockPw] = useState("");
  const [unlockErr, setUnlockErr] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [notifs, setNotifs] = useState<HeaderNotif[]>([]);
  const [notifUnread, setNotifUnread] = useState(0);
  const [menuCounts, setMenuCounts] = useState({
    stationsCases: 0,
    tasksOverdue: 0,
    p1Pending: 0,
    p3Active: 0,
    crossIocs: 0,
    auditEvents: 0,
    openConsults: 0,
    kbRefs: 0,
    citizenSubs: 0,
    finAlerts: 1,
  });
  const [online, setOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [autoLockMins, setAutoLockMins] = useState<number>(30);
  const [textSize, setTextSize] = useState<"normal" | "large">(() => (localStorage.getItem("tnciip_text_size") === "large" ? "large" : "normal"));
  const [themeMode, setThemeMode] = useState<"light" | "dark">(() => (localStorage.getItem("tnciip_theme") === "dark" ? "dark" : "light"));
  const [showAllUsers, setShowAllUsers] = useState(false);
  const [istClock, setIstClock] = useState<string>("");
  const headerActionsRef = React.useRef<HTMLDivElement>(null);
  const loc = useLocation();
  const navigate = useNavigate();
  const routeMeta = resolveRouteMeta(loc.pathname);
  const currentAccount = DEMO_ACCOUNTS_CATALOG.find((a) => a.email === user?.username);
  const userDesignation = currentAccount?.label || user?.role.replace(/_/g, " ") || "Officer";
  const userInitials = (user?.full_name || "OF")
    .replace(/^(SI|Insp\.|DSP|Adv\.|Admin|Auditor)\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("") || "OF";
  const shortRolePill = user?.role === "ADMIN" ? "Admin" : user?.role === "SUPERVISOR" ? "Supervisor" : user?.role === "LEGAL_CELL" ? "Legal" : "Officer";

  React.useEffect(() => {
    document.documentElement.style.fontSize = textSize === "large" ? "112%" : "100%";
    localStorage.setItem("tnciip_text_size", textSize);
  }, [textSize]);

  React.useEffect(() => {
    document.documentElement.setAttribute("data-theme", themeMode);
    localStorage.setItem("tnciip_theme", themeMode);
  }, [themeMode]);

  React.useEffect(() => {
    const onShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setProfileOpen(false);
        navigate("/search");
      }
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, [navigate]);

  React.useEffect(() => {
    const fmt = () =>
      new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(new Date()) + " IST";
    setIstClock(fmt());
    const id = window.setInterval(() => setIstClock(fmt()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const refreshNotifs = React.useCallback(() => {
    apiFetch<{ unread_count: number; notifications: HeaderNotif[] }>("/api/core/notifications")
      .then((r) => {
        setNotifs(r.notifications || []);
        setNotifUnread(r.unread_count || 0);
      })
      .catch(() => {});
  }, []);

  React.useEffect(() => {
    apiFetch<{ unread_count: number }>("/api/core/messages/unread")
      .then((r) => setUnread(r.unread_count))
      .catch(() => {});
    refreshNotifs();
    apiFetch<{ kpis?: { p1_pending_verify?: number; p3_active_conversations?: number; cross_module_iocs?: number; audit_events?: number } }>("/api/core/dashboard/summary")
      .then((r) => {
        const k = r.kpis;
        if (!k) return;
        setMenuCounts((prev) => ({
          ...prev,
          p1Pending: k.p1_pending_verify || 0,
          p3Active: k.p3_active_conversations || 0,
          crossIocs: k.cross_module_iocs || 0,
          auditEvents: k.audit_events || 0,
        }));
      })
      .catch(() => {});
    apiFetch<{ stations?: { cases_open: number; tasks_overdue: number }[] }>("/api/core/stations/metrics")
      .then((r) => {
        const sts = r.stations || [];
        setMenuCounts((prev) => ({
          ...prev,
          stationsCases: sts.reduce((s, x) => s + x.cases_open, 0),
          tasksOverdue: sts.reduce((s, x) => s + x.tasks_overdue, 0),
        }));
      })
      .catch(() => {});
    apiFetch<{ consultations?: { status: string }[] }>("/api/core/consultations")
      .then((r) => setMenuCounts((prev) => ({ ...prev, openConsults: (r.consultations || []).filter((c) => c.status === "OPEN").length })))
      .catch(() => {});
    apiFetch<{ count?: number }>("/api/core/knowledge-base")
      .then((r) => setMenuCounts((prev) => ({ ...prev, kbRefs: r.count || 0 })))
      .catch(() => {});
    apiFetch<{ submissions?: any[] }>("/api/core/citizen-submissions")
      .then((r) => setMenuCounts((prev) => ({ ...prev, citizenSubs: (r.submissions || []).length })))
      .catch(() => {});
    setProfileOpen(false);
    setNotifOpen(false);
  }, [loc.pathname, refreshNotifs]);

  React.useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (headerActionsRef.current && !headerActionsRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
        setNotifOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setProfileOpen(false);
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  React.useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  if (locked) {
    return (
      <div className="min-h-screen bg-[#0B1F3A] flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-white rounded-[8px] border border-[#DDD9CE] overflow-hidden">
          <div className="authority-strip" />
          <form
            className="p-6 space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setUnlockErr("");
              try {
                await unlock(unlockPw);
                setUnlockPw("");
              } catch {
                setUnlockErr("Incorrect password. Please try again.");
              }
            }}
          >
            <div className="flex items-center gap-3">
              <TnpShieldMark className="w-10 h-10 shrink-0" />
              <div>
                <h1 className="text-[17px] font-bold text-[#0B1F3A]">{t("lockedTitle")}</h1>
                <p className="text-[12px] text-[#4B5563]">{user?.username}</p>
              </div>
            </div>
            <p className="text-[13px] text-[#4B5563]">{t("lockedDesc")}</p>
            <div>
              <label htmlFor="unlock-pw" className="block text-[13px] font-semibold mb-1">
                Password
              </label>
              <input
                id="unlock-pw"
                type="password"
                autoComplete="current-password"
                value={unlockPw}
                onChange={(e) => setUnlockPw(e.target.value)}
                className="w-full min-h-[44px] rounded-[6px] border border-[#DDD9CE] px-3"
                required
              />
              {unlockErr && <p className="text-[12px] text-[#9B1C1C] mt-1" role="alert">{unlockErr}</p>}
            </div>
            <Button type="submit" className="w-full">
              <Lock className="w-4 h-4" aria-hidden="true" />
              {t("unlock")}
            </Button>
          </form>
        </div>
      </div>
    );
  }

  const navGroups: {
    group: string;
    items: {
      to: string;
      label: string;
      tag: string;
      count?: number;
      countTone?: "red" | "amber" | "green" | "slate";
      icon: React.ComponentType<{ className?: string }>;
      show: boolean;
      restricted?: boolean;
      children?: { to: string; label: string; count?: number; tone?: "red" | "amber" }[];
    }[];
  }[] = [
    {
      group: "Command Centre",
      items: [
        { to: "/", label: "Command Dashboard", tag: "CMD", icon: LayoutDashboard, show: true },
        { to: "/m4", label: "M4 Case Intelligence", tag: "M4·S9", icon: FileSearch, show: true },
      ],
    },
    {
      group: "Intelligence (P1)",
      items: [
        {
          to: "/patrol",
          label: "P1 Cyber Patrolling",
          tag: "ZONE-A",
          count: menuCounts.p1Pending || undefined,
          countTone: "amber",
          icon: Radar,
          show: true,
          restricted: user?.role === "ADMIN",
          children: [
            { to: "/patrol?tab=queue", label: "Domains & HITL Gate", count: menuCounts.p1Pending || undefined, tone: "amber" },
            { to: "/patrol?tab=patrol", label: "6-Agent Patrol Run" },
            { to: "/patrol?tab=import", label: "NCRP Intake & CSV" },
            { to: "/patrol?tab=rules", label: "Scoring Rules (37+16)" },
            { to: "/patrol?tab=notices", label: "Notices §79(3)(b)" },
          ],
        },
        {
          to: "/search",
          label: "Indicator Registry (IOC)",
          tag: "IOC",
          count: menuCounts.crossIocs || undefined,
          countTone: "slate",
          icon: Search,
          show: true,
          restricted: user?.role === "ADMIN",
        },
        {
          to: "/kaval-ops",
          label: "Kaval Ops Suite",
          tag: "T1–T3",
          icon: ShieldCheck,
          show: true,
          children: [
            { to: "/kaval-ops?tab=patrol", label: "6-Agent Patrol (T2)" },
            { to: "/kaval-ops?tab=rules", label: "Scoring Rules (T2)" },
            { to: "/kaval-ops?tab=bnss", label: "BNSS §94/106 (T1)" },
            { to: "/kaval-ops?tab=simulator", label: "Persona Sim (T3)" },
            { to: "/kaval-ops?tab=stores", label: "Test Stores A/B (T3)" },
            { to: "/kaval-ops?tab=audit-matrix", label: "Audit Scorecard" },
          ],
        },
      ],
    },
    {
      group: "Investigations (P2)",
      items: [
        {
          to: "/stations",
          label: "Stations & Case Registry",
          tag: "§32",
          count: menuCounts.stationsCases || undefined,
          countTone: menuCounts.tasksOverdue > 0 ? "red" : "green",
          icon: Building2,
          show: true,
          children: [
            { to: "/stations?tab=metrics", label: "Station Metrics" },
            { to: "/stations?tab=stations", label: "Master Config" },
            { to: "/stations?tab=cases", label: "Cases & 13 Forms", count: menuCounts.stationsCases || undefined },
            { to: "/stations?tab=tasks", label: "Tasks & SLA", count: menuCounts.tasksOverdue || undefined, tone: "red" },
            { to: "/stations?tab=notifications", label: "Inbox & Alerts", count: notifUnread || undefined, tone: "amber" },
            { to: "/stations?tab=template", label: "Common Template" },
          ],
        },
        {
          to: "/financial",
          label: "Money Trail Intelligence",
          tag: "FR-FIN",
          count: menuCounts.finAlerts,
          countTone: "red",
          icon: Scale,
          show: true,
          restricted: user?.role === "ADMIN",
        },
        {
          to: "/workbench",
          label: "5-View Workbench & Custody",
          tag: "P2-WB",
          count: menuCounts.kbRefs || undefined,
          countTone: "slate",
          icon: GitFork,
          show: true,
          restricted: user?.role === "ADMIN",
          children: [
            { to: "/workbench?tab=matrix", label: "Offence & Gaps (E)" },
            { to: "/workbench?tab=timeline", label: "Timeline (A)" },
            { to: "/workbench?tab=graph", label: "Entity Graph (B)" },
            { to: "/workbench?tab=money", label: "Money Trail (C)" },
            { to: "/workbench?tab=infra", label: "Infra & Loc (D)" },
            { to: "/workbench?tab=kb", label: "Knowledge Base", count: menuCounts.kbRefs || undefined },
          ],
        },
        {
          to: "/investigate",
          label: "P2 AI Investigation & CoWork",
          tag: "ZONE-B",
          icon: FolderLock,
          show: true,
          restricted: user?.role !== "INVESTIGATING_OFFICER",
          children: [
            { to: "/investigate?tab=chat", label: "Chat, Intake & OCR" },
            { to: "/investigate?tab=records", label: "Parsed Records" },
            { to: "/investigate?tab=analytics", label: "Analytics & ±Window" },
            { to: "/investigate?tab=cowork", label: "CoWork & Legal (FR-10)" },
            { to: "/investigate?tab=docs", label: "DocGen §94/106" },
          ],
        },
      ],
    },
    {
      group: "Controlled Engagement (P3)",
      items: [
        {
          to: "/honeypot",
          label: "P3 Interactive Honeypots",
          tag: "ZONE-C",
          count: menuCounts.p3Active || undefined,
          countTone: "amber",
          icon: MessageSquareWarning,
          show: true,
          restricted: !["INVESTIGATING_OFFICER", "SUPERVISOR", "LEGAL_CELL"].includes(user?.role || ""),
        },
      ],
    },
    {
      group: "Collaboration",
      items: [
        { to: "/directory", label: "Police & Nodal Directory", tag: "DIR", icon: BookUser, show: true },
        {
          to: "/messages",
          label: "Internal Messages",
          tag: "MSG",
          count: unread || undefined,
          countTone: "amber",
          icon: MessageSquare,
          show: true,
        },
        {
          to: "/governance",
          label: "Legal, Forensics & Citizen",
          tag: "GOV",
          count: menuCounts.openConsults || undefined,
          countTone: "amber",
          icon: Scale,
          show: true,
          children: [
            { to: "/governance?tab=consults", label: "Legal / Forensic", count: menuCounts.openConsults || undefined, tone: "amber" },
            { to: "/governance?tab=validation", label: "AI Validation" },
            { to: "/governance?tab=citizen", label: "Citizen & Feed", count: menuCounts.citizenSubs || undefined },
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
          tag: "AUDIT",
          count: menuCounts.auditEvents || undefined,
          countTone: "green",
          icon: ShieldCheck,
          show: true,
          restricted: !["ADMIN", "SUPERVISOR", "LEGAL_CELL", "AUDITOR"].includes(user?.role || ""),
        },
        { to: "/about", label: "Public Citizen Portal", tag: "PUBLIC", icon: Bell, show: true },
      ],
    },
  ];

  // Mobile bottom nav: max 5 tabs (Home, Patrol, Honeypot, Search, More) — P2 raw evidence omitted from mobile bottom bar
  const mobileTabs = [
    { to: "/", label: t("navHome"), icon: LayoutDashboard },
    { to: "/patrol", label: "Patrol", icon: Radar },
    { to: "/honeypot", label: "Honeypot", icon: MessageSquareWarning },
    { to: "/search", label: "Search", icon: Search },
  ];

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#F6F5F0]">
      <a href="#main-content" className="skip-link">
        {t("skipToMain")}
      </a>

      {/* Global Top Authority Strip */}
      <div className="authority-strip shrink-0" />

      {/* Demo / Static Preview Banner */}
      <div className="bg-[#FDF8EC] border-b border-[#E7D3A3] px-3 py-1 text-center text-[11px] font-semibold text-[#854D0E] tracking-wide">
        {IS_STATIC_DEMO
          ? "STATIC PREVIEW (GitHub Pages) · Client synthetic demo only — live API/DB stays on-premise (NC-3)"
          : t("demoBanner")}
      </div>

      {!online && (
        <div className="bg-[#9B1C1C] text-white px-4 py-2 text-[13px] flex items-center justify-center gap-2" role="status">
          <WifiOff className="w-4 h-4" aria-hidden="true" />
          <span>{t("offlineNote")}</span>
        </div>
      )}

      <div className="flex flex-1 min-w-0">
        {/* Desktop Sidebar (>= lg, collapsible) */}
        <aside className={`hidden lg:flex lg:flex-col shrink-0 bg-[#0B1F3A] text-white border-r border-[#132F56] transition-all duration-200 ${sidebarCollapsed ? "lg:w-[68px]" : "lg:w-[258px]"}`}>
          <div className={`p-3.5 border-b border-[#1A355C] flex items-center ${sidebarCollapsed ? "justify-center" : "justify-between gap-2"}`}>
            {!sidebarCollapsed && (
              <div className="flex items-center gap-2.5 min-w-0">
                <TnpShieldMark className="w-9 h-9 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[15px] font-bold tracking-tight text-white">{t("brand")}</div>
                  <div className="text-[10px] text-[#CBD5E1] leading-snug truncate">TN Police Cyber Crime Wing</div>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="p-1.5 rounded-[6px] text-[#CBD5E1] hover:bg-[#132F56] hover:text-white shrink-0"
            >
              {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" aria-hidden="true" /> : <PanelLeftClose className="w-4 h-4" aria-hidden="true" />}
            </button>
          </div>

          <nav className="flex-1 py-2 space-y-3 overflow-y-auto" aria-label="Primary">
            {navGroups.map((grp) => {
              const visible = grp.items.filter((i) => i.show);
              if (!visible.length) return null;
              return (
                <div key={grp.group}>
                  {!sidebarCollapsed && (
                    <div className="px-4 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                      {grp.group}
                    </div>
                  )}
                  <div className="space-y-0.5">
                    {visible.map((item) => {
                      const Icon = item.icon;
                      const active = item.to === "/" ? loc.pathname === "/" : loc.pathname.startsWith(item.to);
                      const meta = resolveRouteMeta(item.to);
                      const cntCls =
                        item.countTone === "red"
                          ? "bg-[#9B1C1C] text-white"
                          : item.countTone === "amber"
                          ? "bg-[#B47B1A] text-white"
                          : item.countTone === "green"
                          ? "bg-[#166534] text-white"
                          : "bg-[#1E3A5F] text-[#E2E8F0]";
                      return (
                        <div key={item.to}>
                          <NavLink
                            to={item.to}
                            title={`${item.label} (${item.tag})`}
                            style={active ? { borderLeftColor: meta.accentHex } : undefined}
                            className={`flex items-center ${sidebarCollapsed ? "justify-center px-2 py-2.5" : "justify-between gap-2 px-3.5 py-1.5"} text-[13px] font-medium border-l-[3px] ${
                              active
                                ? "bg-[#132F56] text-white font-semibold"
                                : "border-transparent text-[#CBD5E1] hover:bg-[#132F56]/60 hover:text-white"
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <Icon className={`w-4 h-4 shrink-0 ${active ? "text-[#D4A23C]" : "text-[#94A3B8]"}`} aria-hidden="true" />
                              {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                            </span>
                            {!sidebarCollapsed && (
                              <span className="flex items-center gap-1 shrink-0">
                                {item.count !== undefined && item.count > 0 && (
                                  <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold tabular-nums leading-none ${cntCls}`}>
                                    {item.count > 99 ? "99+" : item.count}
                                  </span>
                                )}
                                {item.restricted ? (
                                  <span className="px-1 py-0.5 rounded text-[8px] font-bold tracking-tight bg-[#7F1D1D] text-[#FECACA] border border-[#991B1B]" title="Restricted for current role — click to view Unauthorised screen">
                                    403
                                  </span>
                                ) : (
                                  <span className="px-1 py-0.5 rounded text-[8px] font-bold tracking-tight bg-[#08172B] text-[#D4A23C] border border-[#2B4B77]">
                                    {item.tag}
                                  </span>
                                )}
                              </span>
                            )}
                          </NavLink>
                          {!sidebarCollapsed && active && item.children && (
                            <div className="bg-[#08172B] py-1 pl-9 pr-2.5 space-y-0.5">
                              {item.children.map((ch) => {
                                const subActive = `${loc.pathname}${loc.search}` === ch.to;
                                return (
                                  <NavLink
                                    key={ch.to}
                                    to={ch.to}
                                    className={`flex items-center justify-between gap-1 py-1 px-2 rounded text-[11px] truncate ${
                                      subActive ? "text-[#D4A23C] font-semibold bg-[#132F56]" : "text-[#94A3B8] hover:text-white"
                                    }`}
                                  >
                                    <span className="truncate">{ch.label}</span>
                                    {ch.count !== undefined && ch.count > 0 && (
                                      <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold tabular-nums leading-none ${ch.tone === "red" ? "bg-[#9B1C1C] text-white" : ch.tone === "amber" ? "bg-[#B47B1A] text-white" : "bg-[#1E3A5F] text-white"}`}>
                                        {ch.count}
                                      </span>
                                    )}
                                  </NavLink>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </nav>

          <div className="p-3 border-t border-[#1A355C] space-y-2 text-[12px]">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={lock}
                className="flex-1 min-h-[36px] rounded-[6px] border border-[#2B4B77] text-[#E2E8F0] hover:bg-[#132F56] inline-flex items-center justify-center gap-1"
                aria-label={t("lockScreen")}
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Lock</span>
              </button>
              <button
                type="button"
                onClick={logout}
                className="flex-1 min-h-[36px] rounded-[6px] border border-[#7F1D1D] text-[#FECACA] hover:bg-[#9B1C1C] hover:text-white inline-flex items-center justify-center gap-1"
                aria-label={t("signOut")}
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Exit</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Bar */}
          <header className="sticky top-0 z-30 bg-[#0B1F3A] text-white border-b border-[#1A355C] px-3 sm:px-5 lg:px-6 py-2.5 flex items-center justify-between gap-2 safe-top">
            <div className="flex items-center gap-2 min-w-0">
              <TnpShieldMark className="w-8 h-8 shrink-0 lg:hidden" />
              <div className="min-w-0">
                <div className="text-[14px] lg:text-[15px] font-bold leading-tight truncate sm:hidden">{t("brand")} · TN Police</div>
                <div className="hidden sm:block text-[14px] lg:text-[15px] font-bold leading-tight truncate">{t("subtitle")}</div>
                <div className="text-[11px] text-[#D4A23C] font-medium truncate">
                  {user?.role.replace(/_/g, " ")}<span className="hidden sm:inline"> · Zones A/C Online · Zone B Loopback Only</span>
                </div>
              </div>
            </div>
            <div ref={headerActionsRef} className="relative flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Live IST Clock (Gokul Kaval Header Parity) */}
              {istClock && (
                <span className="hidden xl:inline-flex items-center px-2 py-1 rounded-[6px] border border-[#2B4B77] bg-[#08172B] font-mono text-[11px] text-[#93C5FD] tabular-nums">
                  {istClock}
                </span>
              )}

              {/* Quick IO / Admin Role Segmented Switcher (Gokul FR-1.2 & FR-1.3) */}
              <div
                role="group"
                aria-label="Quick role switcher"
                className="hidden xl:inline-flex items-center rounded-[6px] border border-[#2B4B77] bg-[#08172B] p-0.5 text-[11px] font-semibold"
              >
                {(
                  [
                    { email: "io@demo.local", short: "IO", match: user?.role === "INVESTIGATING_OFFICER" },
                    { email: "admin@demo.local", short: "Admin", match: user?.role === "ADMIN" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.email}
                    type="button"
                    disabled={switchingUser !== null}
                    onClick={async () => {
                      if (user?.username === opt.email) return;
                      setSwitchingUser(opt.email);
                      try {
                        await login(opt.email, DEMO_PASSWORD_VALUE);
                      } finally {
                        setSwitchingUser(null);
                      }
                    }}
                    className={`px-2 py-1 rounded-[4px] transition ${
                      opt.match ? "bg-[#D4A23C] text-[#0B1F3A] font-bold" : "text-[#CBD5E1] hover:text-white"
                    }`}
                  >
                    {opt.short}
                  </button>
                ))}
              </div>

              {/* Internal Messages link */}
              <NavLink
                to="/messages"
                aria-label={`Internal messages (${unread} unread)`}
                className="relative min-h-[38px] min-w-[38px] lg:min-h-[34px] lg:min-w-[34px] rounded-[6px] border border-[#2B4B77] text-white inline-flex items-center justify-center hover:bg-[#132F56]"
              >
                <MessageSquare className="w-4 h-4" aria-hidden="true" />
                {unread > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#B47B1A] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unread > 99 ? "99+" : unread}
                  </span>
                )}
              </NavLink>

              {/* Notification Alerts Bell + Dropdown */}
              <button
                type="button"
                onClick={() => {
                  const next = !notifOpen;
                  setNotifOpen(next);
                  setProfileOpen(false);
                  if (next) refreshNotifs();
                }}
                aria-expanded={notifOpen}
                aria-label={`Recent alerts and notifications (${notifUnread} unread)`}
                className="relative min-h-[38px] min-w-[38px] lg:min-h-[34px] lg:min-w-[34px] rounded-[6px] border border-[#2B4B77] text-white inline-flex items-center justify-center hover:bg-[#132F56]"
              >
                <Bell className="w-4 h-4" aria-hidden="true" />
                {notifUnread > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#9B1C1C] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {notifUnread > 99 ? "99+" : notifUnread}
                  </span>
                )}
              </button>

              {/* Language Switcher: Icon on mobile, label on sm+ */}
              <button
                type="button"
                onClick={() => setLang(lang === "en" ? "ta" : "en")}
                className="min-h-[38px] min-w-[38px] sm:min-w-0 sm:px-3 lg:min-h-[34px] rounded-[6px] border border-[#D4A23C]/70 text-[#FDF8EC] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#132F56]"
                aria-label={`Switch language between English and Tamil (current: ${lang === "en" ? "English" : "Tamil"})`}
                title={lang === "en" ? "Switch to தமிழ்" : "Switch to English"}
              >
                <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">{lang === "en" ? "தமிழ்" : "EN"}</span>
              </button>

              {/* Help & Learning Centre pill immediately LEFT of User Profile */}
              <NavLink
                to="/help"
                className="min-h-[38px] min-w-[38px] sm:min-w-0 sm:px-3 lg:min-h-[36px] rounded-[8px] border border-[#2B4B77] bg-[#132F56] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#1A3F73]"
                aria-label="Open Help and Learning Centre"
                title="Help & Learning Centre (12 Visual Categories)"
              >
                <CircleHelp className="w-4 h-4 text-[#D4A23C]" aria-hidden="true" />
                <span className="hidden sm:inline">Help</span>
              </NavLink>

              {/* Profile Pill (Matches Reference Layout: Initials Circle + Role + Caret + Hover Dossier) */}
              <div className="relative group/profilepill">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(!profileOpen);
                    setNotifOpen(false);
                  }}
                  aria-expanded={profileOpen}
                  aria-label="Open officer profile menu"
                  className={`min-h-[38px] lg:min-h-[38px] pl-1.5 pr-2.5 py-1 rounded-full inline-flex items-center gap-2 transition ${
                    profileOpen
                      ? "bg-[#FAF9F5] text-[#0B1F3A] ring-2 ring-[#D4A23C] border border-[#8A6D3B]"
                      : "bg-[#FAF9F5] text-[#0B1F3A] border border-[#D4A23C]/80 hover:ring-2 hover:ring-[#D4A23C]/60"
                  }`}
                >
                  <span className="w-7 h-7 rounded-full bg-[#EDE7D6] text-[#5C4920] font-bold text-[12px] inline-flex items-center justify-center shrink-0">
                    {userInitials}
                  </span>
                  <span className="hidden sm:inline text-[13px] font-bold text-[#0B1F3A]">
                    {shortRolePill}
                  </span>
                  {profileOpen ? (
                    <ChevronUp className="w-4 h-4 text-[#4B5563] shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#4B5563] shrink-0" aria-hidden="true" />
                  )}
                </button>

                {/* Hover Tooltip (when dropdown closed) showing Name, Designation, Badge & Scope */}
                {!profileOpen && (
                  <div
                    role="tooltip"
                    className="pointer-events-none opacity-0 invisible group-hover/profilepill:opacity-100 group-hover/profilepill:visible transition-opacity duration-150 absolute right-0 top-full mt-2 w-[270px] z-40 bg-white text-[#111827] border border-[#DDD9CE] rounded-[10px] shadow-lg p-3 text-left text-[12px]"
                  >
                    <div className="font-bold text-[#0B1F3A]">{user?.full_name}</div>
                    <div className="text-[11px] font-semibold text-[#B47B1A]">{userDesignation}</div>
                    <div className="text-[11px] text-[#4B5563] mt-0.5">{currentAccount?.station || user?.station_name} · Badge: {currentAccount?.badge || "TN-CCW"}</div>
                    {currentAccount && (
                      <div className="text-[11px] text-[#4B5563] border-t border-[#EDEAE0] mt-1.5 pt-1.5">{currentAccount.accessSummary}</div>
                    )}
                  </div>
                )}
              </div>

              {/* Alerts Dropdown Popover */}
              {notifOpen && (
                <div
                  role="dialog"
                  aria-label="Recent alerts"
                  className="fixed left-2 right-2 top-[68px] sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:absolute sm:w-[360px] z-50 bg-white text-[#111827] border border-[#DDD9CE] rounded-[8px] shadow-lg overflow-hidden"
                >
                  <div className="bg-[#0B1F3A] text-white px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <div className="text-[13px] font-bold">Recent Alerts ({notifUnread} unread)</div>
                    {notifUnread > 0 && (
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch("/api/core/notifications/read-all", { method: "POST" }).catch(() => {});
                          refreshNotifs();
                        }}
                        className="text-[11px] font-semibold text-[#D4A23C] hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-[320px] overflow-y-auto divide-y divide-[#EDEAE0]">
                    {notifs.length === 0 ? (
                      <p className="p-4 text-[12px] text-[#4B5563]">No recent station alerts.</p>
                    ) : (
                      notifs.slice(0, 8).map((n) => {
                        const sevCls =
                          n.severity === "CRITICAL"
                            ? "bg-[#FEF2F2] text-[#9B1C1C] border-[#FECACA]"
                            : n.severity === "WARN"
                            ? "bg-[#FEFCE8] text-[#854D0E] border-[#FDE68A]"
                            : "bg-[#F0FDF4] text-[#166534] border-[#BBF7D0]";
                        return (
                          <div key={n.notif_id} className={`p-3 text-[12px] space-y-1 ${n.is_read ? "opacity-70" : "bg-[#FAF9F5]"}`}>
                            <div className="flex items-center justify-between gap-2">
                              <span className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-bold ${sevCls}`}>
                                {n.severity}
                              </span>
                              <span className="font-mono text-[10px] text-[#4B5563]">{n.station_id}</span>
                            </div>
                            <div className="font-semibold text-[#0B1F3A]">{n.title}</div>
                            <p className="text-[11px] text-[#4B5563] leading-snug">{n.message}</p>
                            {!n.is_read && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiFetch(`/api/core/notifications/${n.notif_id}/read`, { method: "POST" }).catch(() => {});
                                  refreshNotifs();
                                }}
                                className="text-[11px] font-semibold text-[#0B1F3A] hover:underline"
                              >
                                Mark read
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                  <div className="border-t border-[#EDEAE0] bg-[#FAF9F5] px-3.5 py-2 flex items-center justify-between text-[12px]">
                    <NavLink
                      to="/stations?tab=notifications"
                      onClick={() => setNotifOpen(false)}
                      className="font-semibold text-[#0B1F3A] hover:underline"
                    >
                      View all station alerts →
                    </NavLink>
                    <button type="button" onClick={() => setNotifOpen(false)} className="text-[#4B5563] hover:text-[#111827]">
                      Close
                    </button>
                  </div>
                </div>
              )}

              {/* Officer Profile Dropdown (Exact Structured Layout) */}
              {profileOpen && (
                <div
                  role="dialog"
                  aria-label="Officer profile and settings"
                  className="fixed left-2 right-2 top-[68px] sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:absolute sm:w-[340px] z-50 bg-white text-[#111827] border border-[#E2DFD7] rounded-[14px] shadow-xl overflow-hidden max-h-[85vh] overflow-y-auto"
                >
                  {/* 1. Officer Identity Header */}
                  <div className="px-5 py-4 border-b border-[#EDEAE0]">
                    <div className="text-[15px] font-bold text-[#0B1F3A] leading-snug">{user?.full_name}</div>
                    <div className="text-[13px] text-[#4B5563] mt-0.5">
                      {userDesignation} · {currentAccount?.station || user?.station_name}
                    </div>
                    <div className="font-mono text-[12px] text-[#6B7280] mt-1">
                      Badge: {currentAccount?.badge || "TN-CCW-DEMO"}
                    </div>
                  </div>

                  {/* 2. ACTIVE MODE (Officer / Admin Segmented Toggle + All 11 Roles Accordion) */}
                  <div className="px-5 py-3.5 border-b border-[#EDEAE0] space-y-2.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                      ACTIVE MODE
                    </div>
                    <div className="inline-flex items-center rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-1 gap-1">
                      {(
                        [
                          { email: "io@demo.local", label: "Officer", match: user?.role !== "ADMIN" },
                          { email: "admin@demo.local", label: "Admin", match: user?.role === "ADMIN" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.email}
                          type="button"
                          disabled={switchingUser !== null}
                          onClick={async () => {
                            if (user?.username === opt.email) return;
                            setSwitchingUser(opt.email);
                            try {
                              await login(opt.email, DEMO_PASSWORD_VALUE);
                              setProfileOpen(false);
                              window.location.assign(window.location.pathname);
                            } finally {
                              setSwitchingUser(null);
                            }
                          }}
                          className={`px-3.5 py-1.5 rounded-[8px] text-[13px] font-semibold transition ${
                            opt.match
                              ? "bg-white text-[#0B1F3A] shadow-sm border border-[#CBD5E1]"
                              : "text-[#64748B] hover:text-[#0B1F3A]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <p className="text-[12px] text-[#64748B] leading-snug">
                      {user?.role === "ADMIN"
                        ? "Governance, audit chain & feature flags only (P2 restricted)."
                        : currentAccount?.accessSummary || "Full access to investigate cases & draft notices."}
                    </p>

                    <button
                      type="button"
                      onClick={() => setShowAllUsers(!showAllUsers)}
                      className="text-[11px] font-semibold text-[#1D4ED8] hover:underline inline-flex items-center gap-1"
                    >
                      <span>{showAllUsers ? "Hide other demo roles" : "Switch other demo officer (11 roles)"}</span>
                      {showAllUsers ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>

                    {showAllUsers && (
                      <div className="max-h-[190px] overflow-y-auto space-y-2 pt-1 pr-1">
                        {DEMO_CATEGORIES.map((cat) => {
                          const group = DEMO_ACCOUNTS_CATALOG.filter((a) => a.category === cat);
                          return (
                            <div key={cat}>
                              <div className="text-[10px] font-bold text-[#0B1F3A] uppercase mb-1">{cat}</div>
                              <div className="space-y-1">
                                {group.map((a) => {
                                  const isCurrent = user?.username === a.email;
                                  return (
                                    <button
                                      key={a.email}
                                      type="button"
                                      disabled={switchingUser !== null}
                                      onClick={async () => {
                                        if (isCurrent) return;
                                        setSwitchingUser(a.email);
                                        try {
                                          await login(a.email, DEMO_PASSWORD_VALUE);
                                          setProfileOpen(false);
                                          window.location.assign(window.location.pathname);
                                        } finally {
                                          setSwitchingUser(null);
                                        }
                                      }}
                                      className={`w-full text-left rounded-[6px] border px-2 py-1.5 text-[11px] ${
                                        isCurrent
                                          ? "border-[#0B1F3A] bg-[#E6ECF4]"
                                          : "border-[#EDEAE0] bg-[#FAF9F5] hover:bg-[#EDEAE0]"
                                      }`}
                                    >
                                      <div className="flex items-center justify-between gap-1">
                                        <span className="font-semibold text-[#0B1F3A] truncate">
                                          {switchingUser === a.email ? "Switching…" : `${a.fullName} — ${a.label}`}
                                        </span>
                                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0 ${isCurrent ? "bg-[#0B1F3A] text-white" : "bg-[#F0FDF4] text-[#166534] border border-[#BBF7D0]"}`}>
                                          {isCurrent ? "ACTIVE" : "SWITCH"}
                                        </span>
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* 3. Quick Actions List */}
                  <div className="py-2 border-b border-[#EDEAE0]">
                    <button
                      type="button"
                      onClick={() => { setProfileOpen(false); navigate("/search"); }}
                      className="w-full px-5 py-2.5 flex items-center gap-3 text-[13.5px] font-semibold text-[#0B1F3A] hover:bg-[#F8FAFC] text-left"
                    >
                      <Search className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
                      <span>Find Phone / Account (Ctrl+K)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setProfileOpen(false); navigate("/help?category=platform-introduction"); }}
                      className="w-full px-5 py-2.5 flex items-center gap-3 text-[13.5px] font-semibold text-[#0B1F3A] hover:bg-[#F8FAFC] text-left"
                    >
                      <Play className="w-4 h-4 text-[#8A6D3B] shrink-0" aria-hidden="true" />
                      <span>Start Guided Tour (7 Steps)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setProfileOpen(false); navigate("/help"); }}
                      className="w-full px-5 py-2.5 flex items-center gap-3 text-[13.5px] font-semibold text-[#0B1F3A] hover:bg-[#F8FAFC] text-left"
                    >
                      <CircleHelp className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
                      <span>Help Center &amp; Glossary</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setProfileOpen(false); navigate("/admin"); }}
                      className="w-full px-5 py-2.5 flex items-center gap-3 text-[13.5px] font-semibold text-[#0B1F3A] hover:bg-[#F8FAFC] text-left"
                    >
                      <ShieldCheck className="w-4 h-4 text-[#166534] shrink-0" aria-hidden="true" />
                      <span>System Audit &amp; Settings</span>
                    </button>
                  </div>

                  {/* 4. Preferences (Language, Text Size, Theme, Auto-lock) */}
                  <div className="px-5 py-3.5 border-b border-[#EDEAE0] space-y-3 text-[13px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#475569]">Language</span>
                      <div className="inline-flex items-center rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
                        <button
                          type="button"
                          onClick={() => setLang("en")}
                          className={`px-3 py-1 rounded-[8px] text-[12px] font-semibold ${lang === "en" ? "bg-white text-[#0B1F3A] shadow-sm border border-[#CBD5E1]" : "text-[#64748B]"}`}
                        >
                          EN
                        </button>
                        <button
                          type="button"
                          onClick={() => setLang("ta")}
                          className={`px-3 py-1 rounded-[8px] text-[12px] font-semibold ${lang === "ta" ? "bg-white text-[#0B1F3A] shadow-sm border border-[#CBD5E1]" : "text-[#64748B]"}`}
                        >
                          தமிழ்
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#475569]">Text Size</span>
                      <div className="inline-flex items-center rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
                        <button
                          type="button"
                          onClick={() => setTextSize("normal")}
                          className={`px-3 py-1 rounded-[8px] text-[12px] font-semibold ${textSize === "normal" ? "bg-white text-[#0B1F3A] shadow-sm border border-[#CBD5E1]" : "text-[#64748B]"}`}
                        >
                          Normal
                        </button>
                        <button
                          type="button"
                          onClick={() => setTextSize("large")}
                          className={`px-3 py-1 rounded-[8px] text-[12px] font-semibold ${textSize === "large" ? "bg-white text-[#0B1F3A] shadow-sm border border-[#CBD5E1]" : "text-[#64748B]"}`}
                        >
                          Large
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#475569]">Theme</span>
                      <div className="inline-flex items-center rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
                        <button
                          type="button"
                          onClick={() => setThemeMode("light")}
                          className={`px-2.5 py-1 rounded-[8px] text-[12px] font-semibold inline-flex items-center gap-1 ${themeMode === "light" ? "bg-white text-[#0B1F3A] shadow-sm border border-[#CBD5E1]" : "text-[#64748B]"}`}
                        >
                          <Sun className="w-3.5 h-3.5" aria-hidden="true" /> Light
                        </button>
                        <button
                          type="button"
                          onClick={() => setThemeMode("dark")}
                          className={`px-2.5 py-1 rounded-[8px] text-[12px] font-semibold inline-flex items-center gap-1 ${themeMode === "dark" ? "bg-white text-[#0B1F3A] shadow-sm border border-[#CBD5E1]" : "text-[#64748B]"}`}
                        >
                          <Moon className="w-3.5 h-3.5" aria-hidden="true" /> Dark
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="profile-autolock" className="font-medium text-[#475569]">Auto-lock</label>
                      <select
                        id="profile-autolock"
                        value={autoLockMins}
                        onChange={(e) => setAutoLockMins(Number(e.target.value))}
                        className="min-w-[140px] rounded-[10px] border border-[#CBD5E1] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#0B1F3A]"
                      >
                        <option value={5}>5 min</option>
                        <option value={15}>15 min</option>
                        <option value={30}>30 min</option>
                      </select>
                    </div>
                  </div>

                  {/* 5. Session Footer (Lock Screen & Sign Out) */}
                  <div className="py-2">
                    <button
                      type="button"
                      onClick={() => { setProfileOpen(false); lock(); }}
                      className="w-full px-5 py-2.5 flex items-center gap-3 text-[13.5px] font-semibold text-[#0B1F3A] hover:bg-[#F8FAFC] text-left"
                    >
                      <Lock className="w-4 h-4 text-[#475569] shrink-0" aria-hidden="true" />
                      <span>Lock Screen</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setProfileOpen(false); logout(); }}
                      className="w-full px-5 py-2.5 flex items-center gap-3 text-[13.5px] font-semibold text-[#9B1C1C] hover:bg-[#FEF2F2] text-left"
                    >
                      <LogOut className="w-4 h-4 text-[#9B1C1C] shrink-0" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </header>

          {/* Content */}
          <main id="main-content" className="flex-1 p-3 sm:p-4 lg:p-6 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto min-w-0">
            <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[#DDD9CE] bg-white px-3 py-1.5 text-[12px]">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="inline-block w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: routeMeta.accentHex }} aria-hidden="true" />
                <span className="text-[#4B5563] font-medium truncate">{routeMeta.section}</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" aria-hidden="true" />
                <span className="font-bold text-[#0B1F3A] truncate">{routeMeta.title}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide text-white"
                  style={{ backgroundColor: routeMeta.accentHex }}
                >
                  {routeMeta.zoneLabel}
                </span>
                <NavLink
                  to={`/help?category=${routeMeta.helpSlug}`}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                >
                  <CircleHelp className="w-3.5 h-3.5" aria-hidden="true" /> Guide
                </NavLink>
              </div>
            </nav>
            {children}
          </main>

          {/* Mandatory Decision-Support Footer */}
          <footer className="hidden lg:flex items-center gap-2 border-t border-[#DDD9CE] bg-white px-6 py-2.5 text-[12px] text-[#4B5563]">
            <FileSearch className="w-4 h-4 text-[#B47B1A] shrink-0" aria-hidden="true" />
            <span>{t("disclaimer")}</span>
          </footer>
        </div>
      </div>

      {/* Mobile Bottom Nav (< lg) */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0B1F3A] border-t border-[#D4A23C]/40 grid grid-cols-5 safe-bottom"
        aria-label="Mobile Navigation"
      >
        {mobileTabs.map((item) => {
          const Icon = item.icon;
          const active = item.to === "/" ? loc.pathname === "/" : loc.pathname.startsWith(item.to);
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={`min-h-[54px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold border-t-2 ${
                active ? "border-[#D4A23C] text-[#D4A23C]" : "border-transparent text-[#CBD5E1]"
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className="min-h-[54px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold border-t-2 border-transparent text-[#CBD5E1]"
          aria-label="Open more menu"
        >
          <Menu className="w-5 h-5" aria-hidden="true" />
          <span>{t("navMore")}</span>
        </button>
      </nav>

      {/* Mobile More Drawer */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-[#0B1F3A]/60 flex items-end"
          onClick={() => setMoreOpen(false)}
          onKeyDown={(e) => e.key === "Escape" && setMoreOpen(false)}
        >
          <div
            className="w-full max-h-[85dvh] overflow-y-auto overscroll-contain bg-white rounded-t-[12px] border-t-4 border-[#D4A23C] p-4 space-y-3 safe-bottom"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="font-bold text-[#0B1F3A]">{user?.full_name}</div>
                <div className="text-[12px] text-[#4B5563]">{user?.role.replace(/_/g, " ")} · {user?.station_name}</div>
              </div>
              <button type="button" onClick={() => setMoreOpen(false)} aria-label="Close menu" className="min-h-[44px] min-w-[44px] flex items-center justify-center">
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="grid gap-2">
              <NavLink to="/stations" onClick={() => setMoreOpen(false)} className="min-h-[44px] px-3 rounded-[6px] border border-[#DDD9CE] flex items-center gap-2 text-[14px] font-semibold text-[#0B1F3A]">
                <Building2 className="w-4 h-4" aria-hidden="true" />
                Stations (TN) · Metrics & SLA
              </NavLink>
              <NavLink to="/workbench" onClick={() => setMoreOpen(false)} className="min-h-[44px] px-3 rounded-[6px] border border-[#DDD9CE] flex items-center gap-2 text-[14px] font-semibold text-[#0B1F3A]">
                <GitFork className="w-4 h-4" aria-hidden="true" />
                Workbench (5-View & KB)
              </NavLink>
              <NavLink to="/governance" onClick={() => setMoreOpen(false)} className="min-h-[44px] px-3 rounded-[6px] border border-[#DDD9CE] flex items-center gap-2 text-[14px] font-semibold text-[#0B1F3A]">
                <Scale className="w-4 h-4" aria-hidden="true" />
                Governance (Consults & Feed)
              </NavLink>
              <NavLink to="/m4" onClick={() => setMoreOpen(false)} className="min-h-[44px] px-3 rounded-[6px] border border-[#DDD9CE] flex items-center gap-2 text-[14px] font-semibold text-[#0B1F3A]">
                <FileSearch className="w-4 h-4" aria-hidden="true" />
                M4 Case Intelligence
              </NavLink>
              <NavLink to="/kaval-ops" onClick={() => setMoreOpen(false)} className="min-h-[44px] px-3 rounded-[6px] border border-[#DDD9CE] flex items-center gap-2 text-[14px] font-semibold text-[#0B1F3A]">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                Kaval Ops (T1–T3 & Audit)
              </NavLink>
              <NavLink to="/financial" onClick={() => setMoreOpen(false)} className="min-h-[44px] px-3 rounded-[6px] border border-[#DDD9CE] flex items-center gap-2 text-[14px] font-semibold text-[#0B1F3A]">
                <Scale className="w-4 h-4" aria-hidden="true" />
                Financial Trail & Freeze (FR-FIN)
              </NavLink>
              <NavLink to="/directory" onClick={() => setMoreOpen(false)} className="min-h-[44px] px-3 rounded-[6px] border border-[#DDD9CE] flex items-center gap-2 text-[14px] font-semibold text-[#0B1F3A]">
                <BookUser className="w-4 h-4" aria-hidden="true" />
                {t("navDirectory")}
              </NavLink>
              <NavLink to="/about" onClick={() => setMoreOpen(false)} className="min-h-[44px] px-3 rounded-[6px] border border-[#DDD9CE] flex items-center gap-2 text-[14px] font-semibold text-[#0B1F3A]">
                <Bell className="w-4 h-4" aria-hidden="true" />
                Public Safety & Intake Portal
              </NavLink>
              <NavLink to="/messages" onClick={() => setMoreOpen(false)} className="min-h-[44px] px-3 rounded-[6px] border border-[#DDD9CE] flex items-center justify-between text-[14px] font-semibold text-[#0B1F3A]">
                <span className="flex items-center gap-2"><MessageSquare className="w-4 h-4" aria-hidden="true" /> {t("navMessages")}</span>
                {unread > 0 && <span className="px-2 py-0.5 rounded-full bg-[#9B1C1C] text-white text-[11px] font-bold">{unread}</span>}
              </NavLink>
              <NavLink to="/investigate" onClick={() => setMoreOpen(false)} className="min-h-[44px] px-3 rounded-[6px] border border-[#DDD9CE] flex items-center gap-2 text-[14px] font-semibold text-[#0B1F3A]">
                <FolderLock className="w-4 h-4" aria-hidden="true" />
                {t("navInvestigate")} (Air-Gap Status)
              </NavLink>
              {["ADMIN", "SUPERVISOR", "LEGAL_CELL"].includes(user?.role || "") && (
                <NavLink to="/admin" onClick={() => setMoreOpen(false)} className="min-h-[44px] px-3 rounded-[6px] border border-[#DDD9CE] flex items-center gap-2 text-[14px] font-semibold text-[#0B1F3A]">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  {t("navAdmin")}
                </NavLink>
              )}
              <Button variant="danger" onClick={logout} className="w-full">
                <LogOut className="w-4 h-4" aria-hidden="true" />
                {t("signOut")}
              </Button>
            </div>
            <p className="text-[11px] text-[#4B5563] pt-1">{t("disclaimer")}</p>
          </div>
        </div>
      )}
    </div>
  );
}
