import React, { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router";
import {
  Bell,
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  FileSearch,
  Globe,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Search,
  ShieldCheck,
  WifiOff,
  X,
} from "lucide-react";
import { apiFetch, IS_STATIC_DEMO } from "../lib/api";
import { DEMO_ACCOUNTS_CATALOG, DEMO_CATEGORIES, DEMO_PASSWORD_VALUE } from "../lib/demoUsers";
import { resolveRouteMeta } from "../lib/navRegistry";
import { useAuth } from "./AuthContext";
import { Button, Spinner, TnpShieldMark } from "../components/ui/Primitives";
import { buildNavModel, COUNT_TONE_CLASS, MenuCounts, NavItem } from "./shell/navModel";
import { GuidedTour } from "./shell/GuidedTour";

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

const isActivePath = (pathname: string, to: string) => {
  const base = to.split("?")[0];
  return base === "/" ? pathname === "/" : pathname.startsWith(base);
};

/* Anchored popover on >= sm, bottom sheet with backdrop on mobile */
function Popover({ label, onClose, width = "sm:w-[360px]", children }: { label: string; onClose: () => void; width?: string; children: React.ReactNode }) {
  return (
    <>
      <div className="sm:hidden fixed inset-0 z-40 bg-[#071528]/50 anim-fade-in" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-label={label}
        className={`fixed inset-x-0 bottom-0 z-50 max-h-[82dvh] rounded-t-[20px] pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:pb-0 sm:rounded-[14px] sm:inset-x-auto sm:bottom-auto sm:absolute sm:right-0 sm:top-full sm:mt-2 ${width} bg-white text-[#111827] border border-[#E4E0D4] shadow-[var(--shadow-3)] overflow-hidden flex flex-col [animation:sheet-in_320ms_var(--ease-out)] sm:[animation:pop-in_180ms_var(--ease-out)] sm:origin-top-right`}
      >
        <div className="sm:hidden mx-auto mt-2 mb-1 h-1.5 w-10 rounded-full bg-[#D3CFC2] shrink-0" aria-hidden="true" />
        {children}
      </div>
    </>
  );
}

function IconBtn({ children, badge, badgeTone = "amber", className = "", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { badge?: number; badgeTone?: "amber" | "red" }) {
  return (
    <button
      type="button"
      className={`relative h-10 w-10 shrink-0 rounded-full inline-flex items-center justify-center text-[#0B1F3A] hover:bg-[#EDEAE0] aria-expanded:bg-[#EDEAE0] ${className}`}
      {...rest}
    >
      {children}
      {!!badge && badge > 0 && (
        <span
          key={badge}
          className={`anim-badge absolute top-0.5 right-0 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums ring-2 ring-white ${
            badgeTone === "red" ? "bg-[#9B1C1C] text-white" : "bg-[#D4A23C] text-[#0B1F3A]"
          }`}
        >
          {badge > 99 ? "99+" : badge}
        </span>
      )}
    </button>
  );
}

function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-[10px] bg-[#EDEAE0] p-0.5">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          aria-pressed={value === o.v}
          onClick={() => onChange(o.v)}
          className={`px-3 h-8 rounded-[8px] text-[12px] font-semibold ${value === o.v ? "bg-white text-[#0B1F3A] shadow-[var(--shadow-1)]" : "text-[#4B5563] hover:text-[#0B1F3A]"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, locked, lang, setLang, t, login, lock, unlock, logout } = useAuth();
  const loc = useLocation();
  const navigate = useNavigate();
  const routeMeta = resolveRouteMeta(loc.pathname);

  const [unlockPw, setUnlockPw] = useState("");
  const [unlockErr, setUnlockErr] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [sidebarMoreOpen, setSidebarMoreOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const [showAllUsers, setShowAllUsers] = useState(false);
  const [switchingUser, setSwitchingUser] = useState<string | null>(null);
  const [unread, setUnread] = useState(0);
  const [notifs, setNotifs] = useState<HeaderNotif[]>([]);
  const [notifUnread, setNotifUnread] = useState(0);
  const [online, setOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("tnciip_sidebar") === "collapsed");
  const [bannerHidden, setBannerHidden] = useState(() => sessionStorage.getItem("tnciip_banner") === "hidden");
  const [textSize, setTextSize] = useState<"normal" | "large">(() => (localStorage.getItem("tnciip_text_size") === "large" ? "large" : "normal"));
  const [menuCounts, setMenuCounts] = useState<MenuCounts>({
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
  const actionsRef = useRef<HTMLDivElement>(null);

  const currentAccount = DEMO_ACCOUNTS_CATALOG.find((a) => a.email === user?.username);
  const userDesignation = currentAccount?.label || user?.role.replace(/_/g, " ") || "Officer";
  const initials =
    (user?.full_name || "OF")
      .replace(/^(SI|Insp\.|DSP|Adv\.|Admin|Auditor)\s+/i, "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || "")
      .join("") || "OF";

  const nav = useMemo(() => buildNavModel(user?.role || "", menuCounts, unread), [user?.role, menuCounts, unread]);
  const isMoreRouteActive = nav.more.some((m) => isActivePath(loc.pathname, m.to));

  useEffect(() => {
    if (isMoreRouteActive) setSidebarMoreOpen(true);
  }, [isMoreRouteActive]);

  useEffect(() => {
    document.documentElement.style.fontSize = textSize === "large" ? "112%" : "100%";
    localStorage.setItem("tnciip_text_size", textSize);
  }, [textSize]);
  useEffect(() => {
    localStorage.setItem("tnciip_sidebar", collapsed ? "collapsed" : "open");
  }, [collapsed]);

  useEffect(() => {
    const onStartTour = () => {
      setProfileOpen(false);
      setNotifOpen(false);
      setMoreOpen(false);
      setTourStep(0);
      setTourOpen(true);
    };
    window.addEventListener("tnciip:start-tour", onStartTour);
    return () => window.removeEventListener("tnciip:start-tour", onStartTour);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        navigate("/search");
      }
      if (e.key === "Escape") {
        setProfileOpen(false);
        setNotifOpen(false);
        setMoreOpen(false);
      }
    };
    const onDown = (e: MouseEvent) => {
      if (actionsRef.current && !actionsRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [navigate]);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  const refreshNotifs = React.useCallback(() => {
    apiFetch<{ unread_count: number; notifications: HeaderNotif[] }>("/api/core/notifications")
      .then((r) => {
        setNotifs(r.notifications || []);
        setNotifUnread(r.unread_count || 0);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    apiFetch<{ unread_count: number }>("/api/core/messages/unread").then((r) => setUnread(r.unread_count)).catch(() => {});
    refreshNotifs();
    apiFetch<{ kpis?: { p1_pending_verify?: number; p3_active_conversations?: number; cross_module_iocs?: number; audit_events?: number } }>("/api/core/dashboard/summary")
      .then((r) => {
        const k = r.kpis;
        if (!k) return;
        setMenuCounts((p) => ({ ...p, p1Pending: k.p1_pending_verify || 0, p3Active: k.p3_active_conversations || 0, crossIocs: k.cross_module_iocs || 0, auditEvents: k.audit_events || 0 }));
      })
      .catch(() => {});
    apiFetch<{ stations?: { cases_open: number; tasks_overdue: number }[] }>("/api/core/stations/metrics")
      .then((r) => {
        const s = r.stations || [];
        setMenuCounts((p) => ({ ...p, stationsCases: s.reduce((a, x) => a + x.cases_open, 0), tasksOverdue: s.reduce((a, x) => a + x.tasks_overdue, 0) }));
      })
      .catch(() => {});
    apiFetch<{ consultations?: { status: string }[] }>("/api/core/consultations")
      .then((r) => setMenuCounts((p) => ({ ...p, openConsults: (r.consultations || []).filter((c) => c.status === "OPEN").length })))
      .catch(() => {});
  }, [loc.pathname, refreshNotifs]);

  useEffect(() => {
    setProfileOpen(false);
    setNotifOpen(false);
    setMoreOpen(false);
  }, [loc.pathname]);

  useEffect(() => {
    document.body.style.overflow = moreOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [moreOpen]);

  const switchTo = async (email: string) => {
    if (user?.username === email) return;
    setSwitchingUser(email);
    try {
      await login(email, DEMO_PASSWORD_VALUE);
      window.location.assign(window.location.pathname);
    } finally {
      setSwitchingUser(null);
    }
  };

  /* ------------------------------------------------------------ Locked */
  if (locked) {
    return (
      <div className="min-h-[100dvh] bg-[#0B1F3A] flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-white rounded-[20px] overflow-hidden shadow-[var(--shadow-3)] anim-fade-up">
          <div className="authority-strip" />
          <form
            className="p-6 space-y-5"
            onSubmit={async (e) => {
              e.preventDefault();
              setUnlockErr("");
              setUnlocking(true);
              try {
                await unlock(unlockPw);
                setUnlockPw("");
              } catch {
                setUnlockErr("Incorrect password. Please try again.");
              } finally {
                setUnlocking(false);
              }
            }}
          >
            <div className="flex items-center gap-3">
              <TnpShieldMark className="w-12 h-12" />
              <div>
                <h1 className="text-[18px] font-bold text-[#0B1F3A]">{t("lockedTitle")}</h1>
                <p className="text-[12.5px] text-[#4B5563]">{user?.username}</p>
              </div>
            </div>
            <p className="text-[13px] text-[#4B5563]">{t("lockedDesc")}</p>
            <div>
              <label htmlFor="unlock-pw" className="field-label">
                Password
              </label>
              <input id="unlock-pw" type="password" autoComplete="current-password" autoFocus value={unlockPw} onChange={(e) => setUnlockPw(e.target.value)} className={`w-full ${unlockErr ? "field-error" : ""}`} required />
              {unlockErr && (
                <p className="text-[12px] text-[#9B1C1C] mt-1.5 anim-shake" role="alert">
                  {unlockErr}
                </p>
              )}
            </div>
            <Button type="submit" loading={unlocking} className="w-full">
              {!unlocking && <Lock className="w-4 h-4" aria-hidden="true" />}
              {t("unlock")}
            </Button>
          </form>
        </div>
      </div>
    );
  }

  /* 4 clear mobile tabs: Home, Search, Cases, More */
  const mobileTabs = [
    { to: "/", label: lang === "ta" ? "முகப்பு" : "Home", icon: LayoutDashboard },
    { to: "/search", label: lang === "ta" ? "தேடல்" : "Search", icon: Search },
    { to: "/stations", label: lang === "ta" ? "வழக்குகள்" : "Cases", icon: Building2 },
  ];
  const activeTabIdx = mobileTabs.findIndex((x) => isActivePath(loc.pathname, x.to));
  const sideW = collapsed ? "lg:w-[72px]" : "lg:w-[252px]";

  const renderSideLink = (item: NavItem) => {
    const Icon = item.icon;
    const active = isActivePath(loc.pathname, item.to);
    const lbl = lang === "ta" ? item.labelTa : item.label;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        title={collapsed ? lbl : undefined}
        className={`nav-link-item group flex items-center ${collapsed ? "justify-center h-11" : "justify-between gap-2 h-10 px-3"} rounded-[10px] text-[13.5px] font-medium ${
          active ? "is-active bg-white/12 text-white font-semibold" : "text-white/75 hover:bg-white/[0.06] hover:text-white"
        }`}
      >
        <span className="flex items-center gap-3 min-w-0">
          <Icon className={`w-[18px] h-[18px] shrink-0 transition-transform duration-200 group-hover:scale-110 ${active ? "text-[#D4A23C]" : "text-white/60"}`} />
          {!collapsed && <span className="truncate">{lbl}</span>}
        </span>
        {!collapsed && (
          <span className="flex items-center gap-1.5 shrink-0">
            {!!item.count && (
              <span key={item.count} className={`anim-badge px-1.5 min-w-[20px] h-5 rounded-full text-[10.5px] font-bold tabular-nums flex items-center justify-center ${COUNT_TONE_CLASS[item.countTone || "slate"]}`}>
                {item.count > 99 ? "99+" : item.count}
              </span>
            )}
            {item.restricted && <Lock className="w-3.5 h-3.5 text-[#F5B5B5]" aria-label="Restricted for your role" />}
          </span>
        )}
      </NavLink>
    );
  };

  return (
    <div className="min-h-[100dvh] bg-[#F6F5F0]">
      <a href="#main-content" className="skip-link">
        {t("skipToMain")}
      </a>

      {/* ======================= Desktop sidebar ======================= */}
      <aside className={`hidden lg:flex fixed inset-y-0 left-0 z-30 flex-col bg-[#0B1F3A] text-white transition-[width] duration-300 ease-[var(--ease-out)] ${sideW}`}>
        <div className="h-[var(--topbar-h)] shrink-0 flex items-center gap-3 px-4 border-b border-white/10">
          <TnpShieldMark className="w-9 h-9" />
          {!collapsed && (
            <div className="min-w-0 anim-fade-in">
              <div className="text-[15.5px] font-bold leading-none tracking-tight">{t("brand")}</div>
              <div className="text-[11px] text-[#D4A23C] mt-1 truncate">TN Police Cyber Crime</div>
            </div>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto scroll-thin py-4 px-2.5 space-y-4" aria-label="Primary">
          {/* 6 Core Items */}
          <div className="space-y-1">{nav.primary.map(renderSideLink)}</div>

          {/* Collapsible More Tools */}
          <div className="pt-3 border-t border-white/10">
            {!collapsed ? (
              <button
                type="button"
                onClick={() => setSidebarMoreOpen((v) => !v)}
                aria-expanded={sidebarMoreOpen}
                className="w-full h-9 px-3 rounded-[10px] flex items-center justify-between text-[12px] font-semibold uppercase tracking-[0.08em] text-white/55 hover:text-white hover:bg-white/[0.05]"
              >
                <span>{lang === "ta" ? "கூடுதல் கருவிகள்" : "More Tools"}</span>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${sidebarMoreOpen ? "rotate-180" : ""}`} />
              </button>
            ) : (
              <div className="mx-3 mb-2 h-px bg-white/10" />
            )}

            <div className={`sub-reveal ${sidebarMoreOpen || collapsed ? "open" : ""}`}>
              <div>
                <div className="space-y-0.5 mt-1">{nav.more.map(renderSideLink)}</div>
              </div>
            </div>
          </div>
        </nav>

        <div className="shrink-0 p-3 border-t border-white/10 space-y-1">
          <NavLink
            to="/help"
            title={collapsed ? "Help & Guides" : undefined}
            className={`flex items-center ${collapsed ? "justify-center h-10" : "gap-3 h-10 px-3"} rounded-[10px] text-[13px] font-medium text-white/75 hover:bg-white/[0.06] hover:text-white`}
          >
            <CircleHelp className="w-[18px] h-[18px] text-[#D4A23C] shrink-0" />
            {!collapsed && <span>{lang === "ta" ? "உதவி & வழிகாட்டி" : "Help & Guides"}</span>}
          </NavLink>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={`w-full h-10 rounded-[10px] flex items-center ${collapsed ? "justify-center" : "gap-3 px-3"} text-[13px] text-white/60 hover:bg-white/[0.06] hover:text-white`}
          >
            {collapsed ? <PanelLeftOpen className="w-[18px] h-[18px]" /> : <PanelLeftClose className="w-[18px] h-[18px]" />}
            {!collapsed && <span>Collapse</span>}
          </button>
        </div>
      </aside>

      {/* ============================ Main ============================ */}
      <div className={`flex min-h-[100dvh] flex-col transition-[padding] duration-300 ease-[var(--ease-out)] ${collapsed ? "lg:pl-[72px]" : "lg:pl-[252px]"}`}>
        {/* ----------------------------- Clean Topbar ----------------------------- */}
        <header className={`sticky top-0 ${profileOpen || notifOpen ? "z-50" : "z-30"} h-[var(--topbar-h)] safe-top box-content`}>
          <div className="absolute inset-0 bg-white/95 backdrop-blur-md border-b border-[#E4E0D4] pointer-events-none" aria-hidden="true" />
          <div className="relative h-full px-3 sm:px-5 lg:px-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <TnpShieldMark className="w-9 h-9 lg:hidden" />
              <div key={routeMeta.title} className="anim-fade-in text-[16px] sm:text-[18px] font-bold text-[#0B1F3A] leading-tight truncate">
                {routeMeta.title}
              </div>
            </div>

            <div ref={actionsRef} className="relative flex items-center gap-1 shrink-0">
              <IconBtn
                aria-expanded={notifOpen}
                aria-label={`Alerts (${notifUnread} unread)`}
                badge={notifUnread}
                badgeTone="red"
                onClick={() => {
                  const next = !notifOpen;
                  setNotifOpen(next);
                  setProfileOpen(false);
                  if (next) refreshNotifs();
                }}
              >
                <Bell className={`w-[19px] h-[19px] ${notifUnread ? "origin-top [animation:shake_900ms_ease-in-out_1]" : ""}`} />
              </IconBtn>

              <button
                type="button"
                aria-expanded={profileOpen}
                aria-label="Officer profile menu"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="ml-0.5 h-10 pl-1 pr-1 sm:pr-3 rounded-full inline-flex items-center gap-2 border border-[#E4E0D4] hover:border-[#D4A23C] aria-expanded:border-[#D4A23C] aria-expanded:bg-[#FDF8EC]"
              >
                <span className="w-8 h-8 rounded-full bg-[#0B1F3A] text-[#D4A23C] font-bold text-[12px] inline-flex items-center justify-center">{initials}</span>
                <span className="hidden sm:block text-left leading-tight max-w-[130px]">
                  <span className="block text-[12.5px] font-bold text-[#0B1F3A] truncate">{user?.full_name?.split(" ").slice(0, 2).join(" ")}</span>
                  <span className="block text-[10.5px] text-[#6B7280] truncate">{userDesignation}</span>
                </span>
                <ChevronDown className={`hidden sm:block w-4 h-4 text-[#6B7280] transition-transform duration-200 ${profileOpen ? "rotate-180" : ""}`} aria-hidden="true" />
              </button>

              {/* Alerts Popover */}
              {notifOpen && (
                <Popover label="Recent alerts" onClose={() => setNotifOpen(false)}>
                  <div className="px-4 py-3 flex items-center justify-between gap-2 border-b border-[#EDEAE0]">
                    <div className="text-[14px] font-bold text-[#0B1F3A]">
                      Alerts <span className="text-[12px] font-semibold text-[#6B7280]">· {notifUnread} unread</span>
                    </div>
                    {notifUnread > 0 && (
                      <button
                        type="button"
                        className="text-[12px] font-semibold text-[#0B1F3A] hover:underline inline-flex items-center gap-1"
                        onClick={async () => {
                          await apiFetch("/api/core/notifications/read-all", { method: "POST" }).catch(() => {});
                          refreshNotifs();
                        }}
                      >
                        <Check className="w-3.5 h-3.5" /> Mark all read
                      </button>
                    )}
                  </div>
                  <div className="overflow-y-auto overscroll-contain scroll-thin divide-y divide-[#F0EDE3]">
                    {notifs.length === 0 ? (
                      <p className="p-6 text-center text-[13px] text-[#6B7280]">No new alerts.</p>
                    ) : (
                      notifs.slice(0, 8).map((n, i) => {
                        const sev = n.severity === "CRITICAL" ? "bg-[#9B1C1C]" : n.severity === "WARN" ? "bg-[#D4A23C]" : "bg-[#1F7A45]";
                        return (
                          <div key={n.notif_id} style={{ animationDelay: `${i * 40}ms` }} className={`anim-fade-up px-4 py-3 flex gap-3 ${n.is_read ? "opacity-65" : "bg-[#FDFCF8]"}`}>
                            <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${sev}`} aria-label={n.severity} />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline justify-between gap-2">
                                <div className="text-[13px] font-semibold text-[#0B1F3A] truncate">{n.title}</div>
                                <span className="mono text-[10px] text-[#8B8A82] shrink-0">{n.station_id}</span>
                              </div>
                              <p className="text-[12px] text-[#4B5563] leading-snug mt-0.5">{n.message}</p>
                              {!n.is_read && (
                                <button
                                  type="button"
                                  className="text-[11.5px] font-semibold text-[#926212] hover:underline mt-1"
                                  onClick={async () => {
                                    await apiFetch(`/api/core/notifications/${n.notif_id}/read`, { method: "POST" }).catch(() => {});
                                    refreshNotifs();
                                  }}
                                >
                                  Mark read
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                  <NavLink to="/stations?tab=notifications" onClick={() => setNotifOpen(false)} className="shrink-0 border-t border-[#EDEAE0] bg-[#FAF9F5] px-4 py-3 text-[13px] font-semibold text-[#0B1F3A] hover:bg-[#F1EFE7] flex items-center justify-between">
                    View all station alerts <ChevronRight className="w-4 h-4" />
                  </NavLink>
                </Popover>
              )}

              {/* Profile Popover */}
              {profileOpen && (
                <Popover label="Officer profile and settings" width="sm:w-[340px]" onClose={() => setProfileOpen(false)}>
                  <div className="overflow-y-auto overscroll-contain scroll-thin">
                    <div className="px-5 py-4 flex items-center gap-3 border-b border-[#EDEAE0] bg-[#FAF9F5]">
                      <span className="w-12 h-12 rounded-full bg-[#0B1F3A] text-[#D4A23C] font-bold text-[16px] inline-flex items-center justify-center shrink-0">{initials}</span>
                      <div className="min-w-0">
                        <div className="text-[15px] font-bold text-[#0B1F3A] truncate">{user?.full_name}</div>
                        <div className="text-[12.5px] text-[#4B5563] truncate">
                          {userDesignation} · {currentAccount?.station || user?.station_name}
                        </div>
                        <div className="mono text-[11.5px] text-[#8B8A82]">Badge {currentAccount?.badge || "TN-CCW-DEMO"}</div>
                      </div>
                    </div>

                    <div className="px-5 py-3.5 border-b border-[#EDEAE0] space-y-2.5">
                      <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#6B7280]">Switch Demo Role</div>
                      <button type="button" onClick={() => setShowAllUsers((v) => !v)} className="text-[12.5px] font-semibold text-[#0B1F3A] hover:underline inline-flex items-center gap-1" aria-expanded={showAllUsers}>
                        Choose another officer ({DEMO_ACCOUNTS_CATALOG.length})
                        <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${showAllUsers ? "rotate-180" : ""}`} />
                      </button>
                      <div className={`sub-reveal ${showAllUsers ? "open" : ""}`}>
                        <div>
                          <div className="max-h-[210px] overflow-y-auto scroll-thin space-y-2.5 pt-1">
                            {DEMO_CATEGORIES.map((cat) => (
                              <div key={cat}>
                                <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#8B8A82] mb-1">{cat}</div>
                                <div className="space-y-1">
                                  {DEMO_ACCOUNTS_CATALOG.filter((a) => a.category === cat).map((a) => {
                                    const cur = user?.username === a.email;
                                    return (
                                      <button
                                        key={a.email}
                                        type="button"
                                        tabIndex={showAllUsers ? 0 : -1}
                                        disabled={switchingUser !== null}
                                        onClick={() => switchTo(a.email)}
                                        className={`w-full text-left rounded-[10px] border px-3 py-2 text-[12.5px] flex items-center justify-between gap-2 ${cur ? "border-[#0B1F3A] bg-[#E6ECF4]" : "border-[#E4E0D4] hover:bg-[#F6F5F0]"}`}
                                      >
                                        <span className="truncate font-semibold text-[#0B1F3A]">{switchingUser === a.email ? "Switching…" : `${a.fullName} — ${a.label}`}</span>
                                        {cur ? <Check className="w-4 h-4 text-[#0B1F3A] shrink-0" /> : switchingUser === a.email ? <Spinner className="w-4 h-4" /> : null}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="px-5 py-3.5 border-b border-[#EDEAE0] space-y-3 text-[13px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[#374151]">Language</span>
                        <Segmented label="Language" value={lang} onChange={(v) => setLang(v as "en" | "ta")} options={[{ v: "en", label: "EN" }, { v: "ta", label: "தமிழ்" }]} />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[#374151]">Text size</span>
                        <Segmented label="Text size" value={textSize} onChange={setTextSize} options={[{ v: "normal", label: "Normal" }, { v: "large", label: "Large" }]} />
                      </div>
                    </div>

                    <div className="py-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          setNotifOpen(false);
                          setMoreOpen(false);
                          setTourStep(0);
                          setTourOpen(true);
                        }}
                        className="w-full px-5 h-11 flex items-center gap-3 text-[13.5px] font-medium text-[#0B1F3A] hover:bg-[#F6F5F0] text-left"
                      >
                        <Play className="w-4 h-4 text-[#926212]" /> Start guided tour (7 steps)
                      </button>
                      {[
                        { icon: CircleHelp, label: "Help & visual guides", to: "/help" },
                        { icon: ShieldCheck, label: "Activity log & settings", to: "/admin" },
                      ].map((r) => (
                        <button
                          key={r.to}
                          type="button"
                          onClick={() => {
                            setProfileOpen(false);
                            navigate(r.to);
                          }}
                          className="w-full px-5 h-11 flex items-center gap-3 text-[13.5px] font-medium text-[#0B1F3A] hover:bg-[#F6F5F0] text-left"
                        >
                          <r.icon className="w-4 h-4 text-[#926212]" /> {r.label}
                        </button>
                      ))}
                      <button type="button" onClick={() => { setProfileOpen(false); lock(); }} className="w-full px-5 h-11 flex items-center gap-3 text-[13.5px] font-medium text-[#0B1F3A] hover:bg-[#F6F5F0] text-left">
                        <Lock className="w-4 h-4 text-[#4B5563]" /> Lock screen
                      </button>
                      <button type="button" onClick={() => { setProfileOpen(false); logout(); }} className="w-full px-5 h-11 flex items-center gap-3 text-[13.5px] font-semibold text-[#9B1C1C] hover:bg-[#FEF2F2] text-left">
                        <LogOut className="w-4 h-4" /> Sign out
                      </button>
                    </div>
                  </div>
                </Popover>
              )}
            </div>
          </div>
        </header>

        {!online && (
          <div className="bg-[#9B1C1C] text-white px-4 py-2 text-[13px] flex items-center justify-center gap-2 anim-fade-in" role="status">
            <WifiOff className="w-4 h-4" aria-hidden="true" />
            <span>{t("offlineNote")}</span>
          </div>
        )}

        {/* ----------------------------- Content ----------------------------- */}
        <main id="main-content" className="flex-1 w-full max-w-[1360px] mx-auto min-w-0 px-3 sm:px-5 lg:px-6 pt-4 pb-[calc(var(--bottomnav-h)+1.5rem)] lg:pb-8">
          {!bannerHidden && (
            <div className="mb-4 flex items-start gap-2 rounded-[12px] bg-[#FDF8EC] border border-[#EBD9A8] px-3.5 py-2 text-[12px] font-medium text-[#6B4A0C] anim-fade-in">
              <span className="flex-1 leading-snug">{IS_STATIC_DEMO ? "Demo preview using sample data only — no real victim or police records." : t("demoBanner")}</span>
              <button
                type="button"
                aria-label="Dismiss notice"
                className="shrink-0 -mr-1 -mt-0.5 w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[#F3E6BF]"
                onClick={() => {
                  sessionStorage.setItem("tnciip_banner", "hidden");
                  setBannerHidden(true);
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div key={loc.pathname} className="page-enter">
            {children}
          </div>
        </main>

        <footer className="hidden lg:flex items-center gap-2 border-t border-[#E4E0D4] bg-white px-6 py-3 text-[12px] text-[#4B5563]">
          <FileSearch className="w-4 h-4 text-[#B47B1A] shrink-0" aria-hidden="true" />
          <span>{t("disclaimer")}</span>
        </footer>
      </div>

      {/* ======================= 4-Tab Mobile Bottom Nav ======================= */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E4E0D4] safe-bottom" aria-label="Mobile navigation">
        <div className="relative grid grid-cols-4 h-[var(--bottomnav-h)]">
          {activeTabIdx >= 0 && (
            <span
              aria-hidden="true"
              className="nav-indicator absolute top-0 h-[3px] w-1/4 px-[22px]"
              style={{ transform: `translateX(${activeTabIdx * 100}%)` }}
            >
              <span className="block h-full w-full rounded-b-full bg-[#D4A23C]" />
            </span>
          )}
          {mobileTabs.map((tab, i) => {
            const Icon = tab.icon;
            const active = i === activeTabIdx;
            return (
              <NavLink key={tab.to} to={tab.to} className={`flex flex-col items-center justify-center gap-0.5 text-[11.5px] font-semibold ${active ? "text-[#0B1F3A]" : "text-[#6B7280]"}`}>
                <span className={`w-12 h-7 rounded-full inline-flex items-center justify-center transition-all duration-300 ease-[var(--ease-spring)] ${active ? "bg-[#0B1F3A] text-[#D4A23C] scale-100" : "scale-95"}`}>
                  <Icon className="w-[19px] h-[19px]" />
                </span>
                <span>{tab.label}</span>
              </NavLink>
            );
          })}
          <button type="button" onClick={() => setMoreOpen(true)} aria-label="Open more menu" aria-expanded={moreOpen} className="flex flex-col items-center justify-center gap-0.5 text-[11.5px] font-semibold text-[#6B7280]">
            <span className="w-12 h-7 rounded-full inline-flex items-center justify-center scale-95">
              <Menu className="w-[19px] h-[19px]" />
            </span>
            <span>{t("navMore")}</span>
          </button>
        </div>
      </nav>

      {/* ========================= Mobile More Sheet ========================= */}
      {moreOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex items-end" role="dialog" aria-modal="true" aria-label="All tools">
          <div className="absolute inset-0 bg-[#071528]/60 anim-fade-in" onClick={() => setMoreOpen(false)} aria-hidden="true" />
          <div className="relative w-full max-h-[86dvh] overflow-y-auto overscroll-contain scroll-thin bg-[#F6F5F0] rounded-t-[24px] safe-bottom [animation:sheet-in_360ms_var(--ease-out)]">
            <div className="sticky top-0 z-10 bg-[#F6F5F0] pt-2 pb-3 px-4">
              <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#D3CFC2]" aria-hidden="true" />
              <div className="flex items-center justify-between gap-3">
                <div className="font-bold text-[16px] text-[#0B1F3A]">{lang === "ta" ? "அனைத்து கருவிகள்" : "All Tools"}</div>
                <button type="button" onClick={() => setMoreOpen(false)} aria-label="Close menu" className="w-10 h-10 rounded-full bg-white border border-[#E4E0D4] inline-flex items-center justify-center shrink-0">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="px-4 pb-5 space-y-5">
              {[
                { title: lang === "ta" ? "முக்கிய கருவிகள்" : "Core Tools", items: nav.primary },
                { title: lang === "ta" ? "கூடுதல் கருவிகள்" : "More Tools", items: nav.more },
              ].map((grp) => (
                <section key={grp.title}>
                  <h2 className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#6B7280] mb-2 px-1">{grp.title}</h2>
                  <div className="grid grid-cols-3 gap-2">
                    {grp.items.map((item) => {
                      const Icon = item.icon;
                      const active = isActivePath(loc.pathname, item.to);
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          className={`relative min-h-[82px] rounded-[14px] border p-2 flex flex-col items-center justify-center gap-1.5 text-center text-[12px] font-semibold ${
                            active ? "bg-[#0B1F3A] border-[#0B1F3A] text-white" : "bg-white border-[#E4E0D4] text-[#0B1F3A] active:bg-[#EDEAE0]"
                          }`}
                        >
                          <Icon className={`w-[22px] h-[22px] ${active ? "text-[#D4A23C]" : "text-[#926212]"}`} />
                          <span className="leading-tight">{item.short}</span>
                          {!!item.count && <span className={`absolute top-1.5 right-1.5 px-1.5 min-w-[18px] h-[18px] rounded-full text-[10px] font-bold flex items-center justify-center ${COUNT_TONE_CLASS[item.countTone === "slate" || !item.countTone ? "amber" : item.countTone]}`}>{item.count > 99 ? "99+" : item.count}</span>}
                          {item.restricted && <Lock className="absolute top-2 left-2 w-3 h-3 text-[#9B1C1C]" aria-label="Restricted" />}
                        </NavLink>
                      );
                    })}
                  </div>
                </section>
              ))}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <Button variant="secondary" onClick={() => setLang(lang === "en" ? "ta" : "en")}>
                  <Globe className="w-4 h-4" /> {lang === "en" ? "தமிழ்" : "English"}
                </Button>
                <Button variant="secondary" onClick={() => { setMoreOpen(false); navigate("/help"); }}>
                  <CircleHelp className="w-4 h-4" /> Help
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================= Interactive Guided Tour ========================= */}
      <GuidedTour open={tourOpen} stepIndex={tourStep} onStepChange={setTourStep} onClose={() => setTourOpen(false)} />
    </div>
  );
}
