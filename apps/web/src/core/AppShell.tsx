import React, { useState } from "react";
import { NavLink, useLocation } from "react-router";
import {
  Bell,
  BookUser,
  Building2,
  FileSearch,
  FolderLock,
  GitFork,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  MessageSquareWarning,
  Radar,
  Scale,
  Search,
  ShieldCheck,
  WifiOff,
  X,
} from "lucide-react";
import { apiFetch, IS_STATIC_DEMO } from "../lib/api";
import { useAuth } from "./AuthContext";
import { Button, TnpShieldMark } from "../components/ui/Primitives";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, locked, lang, setLang, t, lock, unlock, logout } = useAuth();
  const [unlockPw, setUnlockPw] = useState("");
  const [unlockErr, setUnlockErr] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [online, setOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);
  const loc = useLocation();

  React.useEffect(() => {
    apiFetch<{ unread_count: number }>("/api/core/messages/unread")
      .then((r) => setUnread(r.unread_count))
      .catch(() => {});
  }, [loc.pathname]);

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

  const navItems: {
    to: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    show: boolean;
    children?: { to: string; label: string }[];
  }[] = [
    { to: "/", label: t("navHome"), icon: LayoutDashboard, show: true },
    {
      to: "/stations",
      label: "Stations (TN)",
      icon: Building2,
      show: true,
      children: [
        { to: "/stations?tab=metrics", label: "Station Metrics" },
        { to: "/stations?tab=stations", label: "Master Config" },
        { to: "/stations?tab=cases", label: "Cases & 13 Forms" },
        { to: "/stations?tab=tasks", label: "Tasks & SLA" },
        { to: "/stations?tab=notifications", label: "Inbox & Alerts" },
        { to: "/stations?tab=template", label: "Common Template" },
      ],
    },
    {
      to: "/workbench",
      label: "Workbench (5-View)",
      icon: GitFork,
      show: true,
      children: [
        { to: "/workbench?tab=matrix", label: "Offence & Gaps (E)" },
        { to: "/workbench?tab=timeline", label: "Timeline (A)" },
        { to: "/workbench?tab=graph", label: "Entity Graph (B)" },
        { to: "/workbench?tab=money", label: "Money Trail (C)" },
        { to: "/workbench?tab=infra", label: "Infra & Loc (D)" },
        { to: "/workbench?tab=kb", label: "Knowledge Base" },
      ],
    },
    {
      to: "/governance",
      label: "Governance (P7)",
      icon: Scale,
      show: true,
      children: [
        { to: "/governance?tab=consults", label: "Legal / Forensic" },
        { to: "/governance?tab=validation", label: "AI Validation" },
        { to: "/governance?tab=citizen", label: "Citizen & Feed" },
        { to: "/governance?tab=experts", label: "Expert Directory" },
      ],
    },
    { to: "/m4", label: "M4 Case Intel", icon: FileSearch, show: true },
    { to: "/patrol", label: t("navPatrol"), icon: Radar, show: user?.role !== "ADMIN" },
    { to: "/investigate", label: t("navInvestigate"), icon: FolderLock, show: true },
    { to: "/honeypot", label: t("navHoneypot"), icon: MessageSquareWarning, show: user?.role !== "ADMIN" && user?.role !== "PATROL_ANALYST" },
    { to: "/search", label: t("navSearch"), icon: Search, show: user?.role !== "ADMIN" },
    { to: "/directory", label: t("navDirectory"), icon: BookUser, show: true },
    { to: "/messages", label: t("navMessages"), icon: MessageSquare, show: true },
    { to: "/admin", label: t("navAdmin"), icon: ShieldCheck, show: ["ADMIN", "SUPERVISOR", "LEGAL_CELL"].includes(user?.role || "") },
    { to: "/about", label: "Public Portal", icon: Bell, show: true },
  ].filter((n) => n.show);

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
        {/* Desktop Sidebar (>= lg) */}
        <aside className="hidden lg:flex lg:flex-col lg:w-[248px] shrink-0 bg-[#0B1F3A] text-white border-r border-[#132F56]">
          <div className="p-4 border-b border-[#1A355C] flex items-center gap-3">
            <TnpShieldMark className="w-10 h-10 shrink-0" />
            <div className="min-w-0">
              <div className="text-[16px] font-bold tracking-tight text-white">{t("brand")}</div>
              <div className="text-[11px] text-[#CBD5E1] leading-snug truncate">TN Police Cyber Crime Wing</div>
            </div>
          </div>

          <nav className="flex-1 py-3 space-y-0.5 overflow-y-auto" aria-label="Primary">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.to === "/" ? loc.pathname === "/" : loc.pathname.startsWith(item.to);
              return (
                <div key={item.to}>
                  <NavLink
                    to={item.to}
                    className={`flex items-center gap-3 px-4 py-2 text-[13px] font-medium border-l-[3px] ${
                      active
                        ? "border-[#D4A23C] bg-[#132F56] text-white"
                        : "border-transparent text-[#CBD5E1] hover:bg-[#132F56]/60 hover:text-white"
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? "text-[#D4A23C]" : "text-[#94A3B8]"}`} aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                  {active && item.children && (
                    <div className="bg-[#08172B] py-1 pl-10 pr-3 space-y-0.5">
                      {item.children.map((ch) => {
                        const subActive = `${loc.pathname}${loc.search}` === ch.to;
                        return (
                          <NavLink
                            key={ch.to}
                            to={ch.to}
                            className={`block py-1 px-2 rounded text-[12px] truncate ${
                              subActive ? "text-[#D4A23C] font-semibold bg-[#132F56]" : "text-[#94A3B8] hover:text-white"
                            }`}
                          >
                            {ch.label}
                          </NavLink>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          <div className="p-3 border-t border-[#1A355C] space-y-2 text-[12px]">
            <div className="rounded-[6px] bg-[#132F56] px-3 py-2">
              <div className="font-semibold text-white truncate">{user?.full_name}</div>
              <div className="text-[#D4A23C] font-semibold text-[11px]">{user?.role.replace(/_/g, " ")}</div>
              <div className="text-[#CBD5E1] text-[11px] truncate">{user?.station_name} · {user?.district}</div>
            </div>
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
            <div className="flex items-center gap-2 shrink-0">
              <NavLink
                to="/messages"
                aria-label={`Internal messages (${unread} unread)`}
                className="relative min-h-[38px] min-w-[38px] lg:min-h-[34px] lg:min-w-[34px] rounded-[6px] border border-[#2B4B77] text-white inline-flex items-center justify-center hover:bg-[#132F56]"
              >
                <Bell className="w-4 h-4" aria-hidden="true" />
                {unread > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#9B1C1C] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unread > 99 ? "99+" : unread}
                  </span>
                )}
              </NavLink>
              <button
                type="button"
                onClick={() => setLang(lang === "en" ? "ta" : "en")}
                className="min-h-[38px] lg:min-h-[34px] px-3 rounded-[6px] border border-[#D4A23C]/70 text-[#FDF8EC] text-[12px] font-semibold hover:bg-[#132F56]"
                aria-label="Switch language between English and Tamil"
              >
                {lang === "en" ? "தமிழ்" : "EN"}
              </button>
              <button
                type="button"
                onClick={lock}
                className="lg:hidden min-h-[38px] min-w-[38px] rounded-[6px] border border-[#2B4B77] text-white inline-flex items-center justify-center"
                aria-label={t("lockScreen")}
              >
                <Lock className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </header>

          {/* Content */}
          <main id="main-content" className="flex-1 p-3 sm:p-4 lg:p-6 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto min-w-0">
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
