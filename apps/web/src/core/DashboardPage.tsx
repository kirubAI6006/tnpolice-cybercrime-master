import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  ChevronDown,
  FolderLock,
  Play,
  Radar,
  Scale,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { apiFetch } from "../lib/api";
import { CYBER_CATEGORIES, RAG_STYLE, type RagTone } from "../lib/categories";
import { useAuth } from "./AuthContext";
import { Button, CountUp, Panel, StatusBadge } from "../components/ui/Primitives";

interface Summary {
  kpis: {
    p1_pending_verify: number;
    p1_high_critical: number;
    p3_pending_correlations: number;
    audit_chain_valid: boolean;
  };
  connectors_summary: { platform: string; status: string; reason: string }[];
  priority_alerts: { id: string; module: string; severity: string; title: string; summary: string }[];
}

interface StationMetric {
  station_id: string;
  district: string;
  cases_open: number;
  tasks_overdue: number;
  forms_submitted: number;
  forms_approved: number;
  verification_status: string;
}

const PRIMARY_ACTIONS = [
  {
    to: "/stations?tab=cases",
    title: "Station Cases & Tasks",
    desc: "Open assigned cases, police forms, and overdue follow-ups.",
    icon: Building2,
    accent: "bg-[#0B1F3A] text-[#D4A23C]",
  },
  {
    to: "/financial",
    title: "Trace Stolen Money",
    desc: "Follow victim funds across banks, UPI, ATMs, and crypto.",
    icon: Scale,
    accent: "bg-[#047857] text-white",
  },
  {
    to: "/patrol",
    title: "Check Suspicious Websites",
    desc: "Inspect flagged scam links and approve takedown notices.",
    icon: Radar,
    accent: "bg-[#0F766E] text-white",
  },
  {
    to: "/investigate",
    title: "Ask AI About Case Files",
    desc: "Ask questions in English or Tamil with exact file citations.",
    icon: FolderLock,
    accent: "bg-[#926212] text-white",
  },
];

const WORKFLOW_STEPS = [
  { step: 1, title: "Receive", desc: "Import complaint", to: "/patrol?tab=import" },
  { step: 2, title: "Organise", desc: "Assign station case", to: "/stations?tab=cases" },
  { step: 3, title: "Review", desc: "Search phones & links", to: "/search" },
  { step: 4, title: "Examine Files", desc: "Bank & call records", to: "/investigate" },
  { step: 5, title: "Trace Money", desc: "Follow every hop", to: "/financial" },
  { step: 6, title: "Follow Up", desc: "Track bank replies", to: "/stations?tab=tasks" },
  { step: 7, title: "Verify Facts", desc: "Check timeline", to: "/workbench" },
  { step: 8, title: "Draft Report", desc: "Prepare summary", to: "/investigate?tab=docs" },
  { step: 9, title: "Approve", desc: "Supervisor review", to: "/governance" },
];

export function DashboardPage() {
  const { t, user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<Summary | null>(null);
  const [stationMetrics, setStationMetrics] = useState<StationMetric[]>([]);
  const [openConsults, setOpenConsults] = useState(0);
  const [quickQuery, setQuickQuery] = useState("");
  const [showQuickStart, setShowQuickStart] = useState(() => sessionStorage.getItem("tnciip_quickstart") !== "hidden");
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [ragFilter, setRagFilter] = useState<"all" | RagTone>("all");

  useEffect(() => {
    apiFetch<Summary>("/api/core/dashboard/summary").then(setData).catch(() => {});
    apiFetch<{ stations: StationMetric[] }>("/api/core/stations/metrics")
      .then((r) => setStationMetrics(r.stations || []))
      .catch(() => {});
    apiFetch<{ consultations: { status: string }[] }>("/api/core/consultations")
      .then((r) => setOpenConsults((r.consultations || []).filter((c) => c.status === "OPEN").length))
      .catch(() => {});
  }, []);

  const k = data?.kpis;
  const totalOverdue = stationMetrics.reduce((acc, s) => acc + s.tasks_overdue, 0);
  const totalOpenCases = stationMetrics.reduce((acc, s) => acc + s.cases_open, 0);
  const filteredCats = ragFilter === "all" ? CYBER_CATEGORIES : CYBER_CATEGORIES.filter((c) => c.rag === ragFilter);

  const onQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const term = quickQuery.trim();
    navigate(term ? `/search?q=${encodeURIComponent(term)}` : "/search");
  };

  return (
    <div className="space-y-5">
      {/* 1. Calm Hero Panel: Greeting + Instant Search + Unified 4-Cell KPI Strip */}
      <section className="bg-white border border-[#E4E0D4] rounded-[16px] overflow-hidden">
        <div className="p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-[22px] sm:text-[26px] font-bold text-[#0B1F3A] tracking-tight">
                Welcome, {user?.full_name || "Officer"}
              </h1>
              <p className="text-[13.5px] text-[#4B5563] mt-0.5">
                {user?.station_name} · Search any phone, UPI ID, or website below, or pick a task.
              </p>
            </div>
            <StatusBadge
              label={k?.audit_chain_valid === false ? "LOG CHECK FAILED" : "ACTIVITY LOG VERIFIED"}
              tone={k?.audit_chain_valid === false ? "critical" : "ok"}
            />
          </div>

          {/* Instant Search Bar right on Home */}
          <form onSubmit={onQuickSearch} className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <label htmlFor="home-quick-search" className="sr-only">Search phone number, UPI ID, account or website</label>
              <input
                id="home-quick-search"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Type a phone number, UPI ID, bank account, or suspicious website…"
                className="w-full pl-10 pr-3 min-h-[46px] text-[14.5px]"
              />
            </div>
            <Button type="submit" className="sm:px-6">
              Search
            </Button>
          </form>
        </div>

        {/* Unified 4-Cell KPI Strip (inspired by CaseDashboardView) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-[#EDEAE0] border-t border-[#EDEAE0] bg-[#FAF9F5]">
          {[
            { label: "Open Station Cases", val: totalOpenCases, to: "/stations?tab=cases", tone: "text-[#0B1F3A]" },
            { label: "Overdue Follow-ups", val: totalOverdue, to: "/stations?tab=tasks", tone: totalOverdue > 0 ? "text-[#9B1C1C]" : "text-[#166534]" },
            { label: "Websites to Check", val: k?.p1_pending_verify ?? null, to: "/patrol", tone: (k?.p1_pending_verify || 0) > 0 ? "text-[#926212]" : "text-[#166534]" },
            { label: "Legal Advice Open", val: openConsults, to: "/governance?tab=consults", tone: openConsults > 0 ? "text-[#926212]" : "text-[#166534]" },
          ].map((item) => (
            <Link key={item.label} to={item.to} className="px-4 py-3.5 hover:bg-white transition-colors block">
              <div className="text-[11.5px] font-semibold text-[#6B7280]">{item.label}</div>
              <div className={`text-[24px] font-bold tabular-nums leading-tight mt-0.5 ${item.tone}`}>
                {item.val === null ? "—" : <CountUp value={item.val} />}
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 2. Dismissible 3-Step Quick Start (directly inspired by CaseDashboardView) */}
      {showQuickStart && (
        <section className="bg-white border border-[#E4E0D4] rounded-[16px] overflow-hidden anim-fade-in">
          <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3">
            <div className="flex items-center gap-2 text-[13.5px] font-bold text-[#0B1F3A]">
              <Sparkles className="w-4 h-4 text-[#B47B1A] shrink-0" aria-hidden="true" />
              <span>How to use this app in 3 simple steps</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => window.dispatchEvent(new CustomEvent("tnciip:start-tour"))}
              >
                <Play className="w-3.5 h-3.5 text-[#926212]" aria-hidden="true" />
                Guided Tour
              </Button>
              <button
                type="button"
                aria-label="Hide quick start guide"
                onClick={() => {
                  sessionStorage.setItem("tnciip_quickstart", "hidden");
                  setShowQuickStart(false);
                }}
                className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[#6B7280] hover:bg-[#EDEAE0] hover:text-[#0B1F3A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 border-t border-[#EDEAE0] bg-[#FAF9F5] p-3.5 sm:px-5">
            <div className="rounded-[12px] border border-[#E4E0D4] bg-white p-3">
              <div className="text-[12.5px] font-bold text-[#926212]">1. Open a Case or Search</div>
              <p className="text-[12px] text-[#4B5563] mt-1 leading-snug">
                Search any phone, UPI, or link above — or open <strong>Station Cases</strong>.
              </p>
            </div>
            <div className="rounded-[12px] border border-[#E4E0D4] bg-white p-3">
              <div className="text-[12.5px] font-bold text-[#926212]">2. Trace Money or Ask AI</div>
              <p className="text-[12px] text-[#4B5563] mt-1 leading-snug">
                Follow stolen money step by step, or ask questions in English / தமிழ்.
              </p>
            </div>
            <div className="rounded-[12px] border border-[#E4E0D4] bg-white p-3">
              <div className="text-[12.5px] font-bold text-[#926212]">3. Review &amp; Draft Letters</div>
              <p className="text-[12px] text-[#4B5563] mt-1 leading-snug">
                AI only suggests — an officer always confirms before any notice or report.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* 3. 4 Large Primary Action Cards */}
      <section aria-label="Main tasks">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {PRIMARY_ACTIONS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="group bg-white border border-[#E4E0D4] rounded-[16px] p-4 sm:p-5 flex items-center gap-4 hover:border-[#D4A23C] transition-all"
              >
                <span className={`w-12 h-12 rounded-[14px] ${item.accent} inline-flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105`}>
                  <Icon className="w-6 h-6" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[15.5px] font-bold text-[#0B1F3A] group-hover:text-[#926212] transition-colors">
                    {item.title}
                  </div>
                  <p className="text-[13px] text-[#4B5563] mt-0.5 leading-snug">{item.desc}</p>
                </div>
                <ArrowRight className="w-5 h-5 text-[#9CA3AF] shrink-0 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-[#0B1F3A]" aria-hidden="true" />
              </Link>
            );
          })}
        </div>
      </section>

      {/* 4. Priority Alerts (only what needs attention right now) */}
      <Panel title="Priority Alerts" subtitle="High-priority items assigned to your role">
        {!data?.priority_alerts?.length ? (
          <p className="text-[13px] text-[#4B5563]">No urgent alerts right now.</p>
        ) : (
          <ul className="divide-y divide-[#EDEAE0]">
            {data.priority_alerts.map((al) => (
              <li key={al.id} className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge label={al.severity} />
                    <span className="font-semibold text-[14px] text-[#0B1F3A] break-words">{al.title}</span>
                  </div>
                  <p className="text-[12.5px] text-[#4B5563] mt-0.5">{al.summary}</p>
                </div>
                <Link
                  to={al.module === "PATROL" ? "/patrol" : "/honeypot"}
                  className="inline-flex items-center gap-1 text-[13px] font-bold text-[#0B1F3A] hover:text-[#926212] shrink-0"
                >
                  Open <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {/* 5. Single Collapsible "More Details" (9-Step Flow, Stations, Crime Matrix, Connections) */}
      <div className="bg-white border border-[#E4E0D4] rounded-[16px] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowMoreDetails((v) => !v)}
          aria-expanded={showMoreDetails}
          className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9F5]"
        >
          <div>
            <div className="text-[14.5px] font-bold text-[#0B1F3A]">More Details &amp; Supervisor Tables</div>
            <div className="text-[12px] text-[#4B5563]">
              {showMoreDetails ? "Hide extra tables to keep Home simple" : "9-step investigation guide, station workload, crime categories & system connections"}
            </div>
          </div>
          <ChevronDown className={`w-5 h-5 text-[#4B5563] shrink-0 transition-transform duration-200 ${showMoreDetails ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>

        {showMoreDetails && (
          <div className="px-4 sm:px-5 pb-5 pt-3 border-t border-[#EDEAE0] space-y-6 anim-fade-in">
            {/* 9-Step Guide */}
            <div>
              <h3 className="text-[14px] font-bold text-[#0B1F3A] mb-2">9-Step Investigation Flow</h3>
              <div className="flex gap-2 overflow-x-auto pb-1 scroll-thin">
                {WORKFLOW_STEPS.map((s) => (
                  <Link
                    key={s.step}
                    to={s.to}
                    className="group shrink-0 w-[134px] rounded-[12px] border border-[#E4E0D4] bg-[#FAF9F5] hover:bg-white hover:border-[#D4A23C] p-3 transition-all"
                  >
                    <span className="w-6 h-6 rounded-full bg-[#0B1F3A] text-[#D4A23C] text-[11px] font-bold inline-flex items-center justify-center">
                      {s.step}
                    </span>
                    <div className="text-[13px] font-bold text-[#0B1F3A] mt-2">{s.title}</div>
                    <div className="text-[11.5px] text-[#4B5563]">{s.desc}</div>
                  </Link>
                ))}
              </div>
            </div>

            {/* Station Summary */}
            {stationMetrics.length > 0 && (
              <div>
                <h3 className="text-[14px] font-bold text-[#0B1F3A] mb-2">Station Workload</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {stationMetrics.map((m) => (
                    <Link key={m.station_id} to="/stations?tab=cases" className="rounded-[12px] border border-[#E4E0D4] bg-[#FAF9F5] hover:bg-white p-3 block">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[13.5px] text-[#0B1F3A]">{m.district} Cyber Station</span>
                        <StatusBadge label={m.verification_status} tone={m.verification_status === "VERIFIED" ? "ok" : "warn"} />
                      </div>
                      <div className="text-[12px] text-[#4B5563] mt-1">
                        Open Cases: <strong>{m.cases_open}</strong> · Overdue: <strong className={m.tasks_overdue > 0 ? "text-[#9B1C1C]" : "text-[#166534]"}>{m.tasks_overdue}</strong> · Approved Forms: <strong>{m.forms_approved}/{m.forms_submitted}</strong>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Crime Categories */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <h3 className="text-[14px] font-bold text-[#0B1F3A]">Crime Categories by Urgency</h3>
                <div className="flex flex-wrap gap-1.5">
                  {(["all", "red", "amber", "green"] as const).map((rf) => (
                    <button
                      key={rf}
                      type="button"
                      onClick={() => setRagFilter(rf)}
                      className={`min-h-[30px] px-3 rounded-full border text-[11px] font-bold uppercase ${
                        ragFilter === rf ? "bg-[#0B1F3A] text-white border-[#0B1F3A]" : "bg-white text-[#0B1F3A] border-[#DDD9CE]"
                      }`}
                    >
                      {rf === "all" ? "All" : rf === "red" ? "Urgent" : rf === "amber" ? "Watch" : "Routine"}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {filteredCats.map((cat) => (
                  <Link
                    key={cat.key}
                    to={cat.primaryRoute}
                    className={`rounded-[12px] border border-[#E4E0D4] bg-[#FAF9F5] hover:bg-white p-3 block ${RAG_STYLE[cat.rag].rowBorder}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[13px] text-[#0B1F3A]">{cat.label}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${RAG_STYLE[cat.rag].badge}`}>
                        {cat.rag === "red" ? "URGENT" : cat.rag === "amber" ? "WATCH" : "ROUTINE"}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#4B5563] mt-1">{cat.actionHint}</p>
                  </Link>
                ))}
              </div>
            </div>

            {/* External Connectors */}
            <div>
              <h3 className="text-[14px] font-bold text-[#0B1F3A] mb-2">External Platform Connections</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {(data?.connectors_summary || []).map((cn) => (
                  <div key={cn.platform} className="border border-[#E4E0D4] rounded-[12px] p-3 bg-[#FAF9F5]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[12.5px] text-[#0B1F3A]">{cn.platform.replace(/_/g, " ")}</span>
                      <StatusBadge label={cn.status} />
                    </div>
                    <p className="text-[11.5px] text-[#4B5563] mt-1">{cn.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Disclaimer */}
      <div className="flex items-start gap-2 rounded-[12px] border border-[#E4E0D4] bg-white p-3 text-[12px] text-[#4B5563] lg:hidden">
        <AlertTriangle className="w-4 h-4 text-[#B47B1A] shrink-0 mt-0.5" aria-hidden="true" />
        <span>{t("disclaimer")}</span>
      </div>
    </div>
  );
}
