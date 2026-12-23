import React, { useEffect, useState } from "react";
import { Link } from "react-router";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  FolderLock,
  GitFork,
  MessageSquareWarning,
  Radar,
  Scale,
  Search,
} from "lucide-react";
import { apiFetch } from "../lib/api";
import { CYBER_CATEGORIES, RAG_STYLE, type RagTone } from "../lib/categories";
import { useAuth } from "./AuthContext";
import { Panel, StatusBadge } from "../components/ui/Primitives";

interface Summary {
  role: string;
  zone_mode: string;
  kpis: {
    p1_complaints: number;
    p1_pending_verify: number;
    p1_high_critical: number;
    p1_notices: number;
    p1_alerts: number;
    p3_active_conversations: number;
    p3_pending_correlations: number;
    cross_module_iocs: number;
    audit_events: number;
    audit_chain_valid: boolean;
  };
  connectors_summary: { platform: string; status: string; reason: string }[];
  priority_alerts: { id: string; module: string; severity: string; title: string; summary: string; created_at: string }[];
  p2_zone_status: string;
  disclaimer: string;
}

interface StationMetric {
  station_id: string;
  station_name: string;
  district: string;
  cases_open: number;
  tasks_overdue: number;
  tasks_escalated: number;
  forms_submitted: number;
  forms_approved: number;
  notifications_unread: number;
  critical_alerts: number;
  verification_status: string;
}

export function DashboardPage() {
  const { t, user } = useAuth();
  const [data, setData] = useState<Summary | null>(null);
  const [health, setHealth] = useState<any>(null);
  const [stationMetrics, setStationMetrics] = useState<StationMetric[]>([]);
  const [openConsults, setOpenConsults] = useState(0);
  const [citizenQueue, setCitizenQueue] = useState(0);
  const [ragFilter, setRagFilter] = useState<"all" | RagTone>("all");

  useEffect(() => {
    apiFetch<Summary>("/api/core/dashboard/summary").then(setData).catch(() => {});
    apiFetch<any>("/api/core/health").then(setHealth).catch(() => {});
    apiFetch<{ stations: StationMetric[] }>("/api/core/stations/metrics")
      .then((r) => setStationMetrics(r.stations || []))
      .catch(() => {});
    apiFetch<{ consultations: { status: string }[] }>("/api/core/consultations")
      .then((r) => setOpenConsults((r.consultations || []).filter((c) => c.status === "OPEN").length))
      .catch(() => {});
    apiFetch<{ submissions: any[] }>("/api/core/citizen-submissions")
      .then((r) => setCitizenQueue((r.submissions || []).length))
      .catch(() => {});
  }, []);

  const k = data?.kpis;
  const totalOverdue = stationMetrics.reduce((acc, s) => acc + s.tasks_overdue, 0);
  const totalCrit = stationMetrics.reduce((acc, s) => acc + s.critical_alerts, 0);
  const totalOpenCases = stationMetrics.reduce((acc, s) => acc + s.cases_open, 0);
  const totalApprovedForms = stationMetrics.reduce((acc, s) => acc + s.forms_approved, 0);

  const kpiCards: { label: string; val: number | string; rag: RagTone; to: string; hint: string }[] = [
    { label: "High / Critical Domains", val: k?.p1_high_critical ?? "—", rag: (k?.p1_high_critical || 0) > 0 ? "red" : "green", to: "/patrol", hint: "P1 Patrol" },
    { label: "Overdue SLA Tasks", val: totalOverdue, rag: totalOverdue > 0 ? "red" : "green", to: "/stations?tab=tasks", hint: "Stations SLA" },
    { label: "Pending HITL Verify", val: k?.p1_pending_verify ?? "—", rag: (k?.p1_pending_verify || 0) > 0 ? "amber" : "green", to: "/patrol", hint: "Two-person gate" },
    { label: "Open Legal Consults", val: openConsults, rag: openConsults > 0 ? "amber" : "green", to: "/governance?tab=consults", hint: "Governance" },
    { label: "Pending Correlations", val: k?.p3_pending_correlations ?? "—", rag: (k?.p3_pending_correlations || 0) > 0 ? "amber" : "green", to: "/honeypot", hint: "P3 Honeypot" },
    { label: "Open Station Cases", val: totalOpenCases, rag: "green", to: "/stations?tab=cases", hint: `Approved forms: ${totalApprovedForms}` },
  ];

  const filteredCats = ragFilter === "all" ? CYBER_CATEGORIES : CYBER_CATEGORIES.filter((c) => c.rag === ragFilter);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-[#0B1F3A] text-balance">TN-CIIP Command Overview</h1>
          <p className="text-[13px] text-[#4B5563]">
            Signed in as <strong>{user?.full_name}</strong> · {user?.station_name} · Complete cross-phase operational snapshot
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge label={k?.audit_chain_valid === false ? "HASH_MISMATCH" : "AUDIT CHAIN VALID"} tone={k?.audit_chain_valid === false ? "critical" : "ok"} />
          <StatusBadge label={`CRITICAL ALERTS: ${totalCrit}`} tone={totalCrit > 0 ? "critical" : "ok"} />
          <StatusBadge label={`CITIZEN QUEUE: ${citizenQueue}`} tone={citizenQueue > 0 ? "warn" : "ok"} />
          {health?.dev_sqlite_test_mode && <StatusBadge label="DEV SQLITE DEMO" tone="warn" />}
        </div>
      </div>

      {/* RAG KPI Grid (Red / Amber / Green) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        {kpiCards.map((c) => (
          <Link
            key={c.label}
            to={c.to}
            className={`bg-white border border-[#DDD9CE] ${RAG_STYLE[c.rag].cardTop} rounded-[8px] p-3.5 hover:bg-[#FAF9F5] transition-colors`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold uppercase text-[#4B5563]">{c.hint}</span>
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${RAG_STYLE[c.rag].dot}`} aria-hidden="true" />
            </div>
            <div className="text-[26px] font-bold text-[#0B1F3A] tabular-nums mt-1">{c.val}</div>
            <div className="text-[12px] font-medium text-[#111827] leading-snug">{c.label}</div>
          </Link>
        ))}
      </div>

      {/* Cybercrime Category RAG Mapping Table (Desktop) + Cards (Mobile) */}
      <Panel
        title="Cybercrime Categories & Screen Mapping (RAG Severity)"
        subtitle="Click any module link to jump directly to the mapped investigation screen. Legal sections require Legal Cell review."
        action={
          <div className="flex flex-wrap gap-1">
            {(["all", "red", "amber", "green"] as const).map((rf) => (
              <button
                key={rf}
                type="button"
                onClick={() => setRagFilter(rf)}
                className={`min-h-[30px] px-2.5 rounded-[6px] border text-[11px] font-bold uppercase ${
                  ragFilter === rf
                    ? "bg-[#0B1F3A] text-white border-[#0B1F3A]"
                    : rf === "red"
                    ? "bg-[#FEF2F2] text-[#9B1C1C] border-[#FECACA]"
                    : rf === "amber"
                    ? "bg-[#FEFCE8] text-[#854D0E] border-[#FDE68A]"
                    : rf === "green"
                    ? "bg-[#F0FDF4] text-[#166534] border-[#BBF7D0]"
                    : "bg-white text-[#0B1F3A] border-[#DDD9CE]"
                }`}
              >
                {rf === "all" ? "All" : rf}
              </button>
            ))}
          </div>
        }
      >
        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[#DDD9CE] bg-[#FAF9F5] text-[11px] uppercase text-[#4B5563]">
                <th className="py-2 px-3">Category</th>
                <th className="py-2 px-3">RAG Status</th>
                <th className="py-2 px-3">Sample Vol.</th>
                <th className="py-2 px-3">Next Action</th>
                <th className="py-2 px-3">Legal Mapping</th>
                <th className="py-2 px-3">Mapped Screens</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDEAE0]">
              {filteredCats.map((cat) => (
                <tr key={cat.key} className={`hover:bg-[#FAF9F5] ${RAG_STYLE[cat.rag].rowBorder}`}>
                  <td className="py-2.5 px-3 font-semibold text-[#0B1F3A]">{cat.label}</td>
                  <td className="py-2.5 px-3">
                    <span className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${RAG_STYLE[cat.rag].badge}`}>
                      <span className={`w-2 h-2 rounded-full ${RAG_STYLE[cat.rag].dot}`} aria-hidden="true" />
                      {cat.ragLabel}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-bold tabular-nums text-[#0B1F3A]">{cat.sampleCount}</td>
                  <td className="py-2.5 px-3 text-[12px] text-[#4B5563]">{cat.actionHint}</td>
                  <td className="py-2.5 px-3 text-[12px] text-[#854D0E] font-medium">{cat.legalStatus}</td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <Link to={cat.primaryRoute} className="text-[12px] font-semibold text-[#0B1F3A] hover:underline">
                        {cat.primaryModule} →
                      </Link>
                      <Link to={cat.secondaryRoute} className="text-[11px] text-[#4B5563] hover:underline">
                        {cat.secondaryModule}
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Stacked Cards */}
        <div className="md:hidden space-y-2">
          {filteredCats.map((cat) => (
            <div key={cat.key} className={`rounded-[6px] border border-[#DDD9CE] bg-white p-3 space-y-1.5 ${RAG_STYLE[cat.rag].rowBorder}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[13px] text-[#0B1F3A]">{cat.label}</span>
                <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold ${RAG_STYLE[cat.rag].badge}`}>
                  {cat.rag.toUpperCase()}
                </span>
              </div>
              <p className="text-[12px] text-[#4B5563]">{cat.actionHint}</p>
              <div className="flex flex-wrap gap-3 text-[12px] pt-1">
                <Link to={cat.primaryRoute} className="font-semibold text-[#0B1F3A] underline">{cat.primaryModule} →</Link>
                <Link to={cat.secondaryRoute} className="text-[#4B5563] underline">{cat.secondaryModule}</Link>
              </div>
            </div>
          ))}
        </div>
      </Panel>

      {/* Station SLA Summary Table */}
      <Panel
        title="Station Operations Snapshot (TPL-TN-CCPS)"
        subtitle="Live synthetic station metrics — click Stations to manage tasks, SLA escalations, and 13 versioned forms"
        action={<Link to="/stations?tab=metrics" className="text-[12px] font-semibold text-[#0B1F3A] hover:underline">Open Stations →</Link>}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[#DDD9CE] bg-[#FAF9F5] text-[11px] uppercase text-[#4B5563]">
                <th className="py-2 px-3">Station ID</th>
                <th className="py-2 px-3">District</th>
                <th className="py-2 px-3">Open Cases</th>
                <th className="py-2 px-3">Overdue SLA</th>
                <th className="py-2 px-3">Forms Sub/App</th>
                <th className="py-2 px-3">Unread Inbox</th>
                <th className="py-2 px-3">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDEAE0]">
              {stationMetrics.length === 0 ? (
                <tr><td colSpan={7} className="py-3 px-3 text-[#4B5563]">No station metrics loaded for current role.</td></tr>
              ) : (
                stationMetrics.map((m) => (
                  <tr key={m.station_id} className="hover:bg-[#FAF9F5]">
                    <td className="py-2 px-3 font-mono font-bold text-[#0B1F3A]">
                      <Link to="/stations?tab=cases" className="hover:underline">{m.station_id}</Link>
                    </td>
                    <td className="py-2 px-3">{m.district}</td>
                    <td className="py-2 px-3 tabular-nums font-semibold">{m.cases_open}</td>
                    <td className="py-2 px-3 tabular-nums">
                      <span className={`inline-flex rounded border px-2 py-0.5 text-[11px] font-bold ${m.tasks_overdue > 0 ? RAG_STYLE.red.badge : RAG_STYLE.green.badge}`}>
                        {m.tasks_overdue}
                      </span>
                    </td>
                    <td className="py-2 px-3 tabular-nums">{m.forms_submitted} / {m.forms_approved}</td>
                    <td className="py-2 px-3 tabular-nums">{m.notifications_unread}</td>
                    <td className="py-2 px-3"><StatusBadge label={m.verification_status} tone={m.verification_status === "VERIFIED" ? "ok" : "warn"} /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Priority Alert Feed */}
        <Panel title="Priority Alerts & Pending Actions" subtitle="Unified feed scoped to your role" className="lg:col-span-2">
          {!data?.priority_alerts?.length ? (
            <p className="text-[13px] text-[#4B5563]">No pending priority alerts.</p>
          ) : (
            <ul className="divide-y divide-[#EDEAE0]">
              {data.priority_alerts.map((al) => (
                <li key={al.id} className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge label={al.severity} />
                      <span className="text-[11px] font-semibold text-[#4B5563] uppercase">{al.module}</span>
                      <span className="font-semibold text-[14px] text-[#0B1F3A] break-words">{al.title}</span>
                    </div>
                    <p className="text-[13px] text-[#4B5563] mt-0.5">{al.summary}</p>
                  </div>
                  <Link
                    to={al.module === "PATROL" ? "/patrol" : "/honeypot"}
                    className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#0B1F3A] hover:underline shrink-0"
                  >
                    Open <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {/* Quick Module & Trust Zone Navigation */}
        <Panel title="Quick Access & Trust Zones" subtitle="Strict deployment separation (NC-3)">
          <div className="space-y-2 text-[13px]">
            <Link to="/stations?tab=tasks" className="flex items-start gap-2.5 p-2 rounded-[6px] border border-[#DDD9CE] hover:bg-[#FAF9F5]">
              <Building2 className="w-4 h-4 text-[#0B1F3A] shrink-0 mt-0.5" aria-hidden="true" />
              <div><div className="font-semibold text-[#0B1F3A]">Stations & SLA Ops</div><div className="text-[11px] text-[#4B5563]">Metrics · 13 Forms · Alerts</div></div>
            </Link>
            <Link to="/workbench?tab=graph" className="flex items-start gap-2.5 p-2 rounded-[6px] border border-[#DDD9CE] hover:bg-[#FAF9F5]">
              <GitFork className="w-4 h-4 text-[#0B1F3A] shrink-0 mt-0.5" aria-hidden="true" />
              <div><div className="font-semibold text-[#0B1F3A]">5-View Workbench</div><div className="text-[11px] text-[#4B5563]">Timeline · Entities · KB</div></div>
            </Link>
            <Link to="/governance?tab=consults" className="flex items-start gap-2.5 p-2 rounded-[6px] border border-[#DDD9CE] hover:bg-[#FAF9F5]">
              <Scale className="w-4 h-4 text-[#0B1F3A] shrink-0 mt-0.5" aria-hidden="true" />
              <div><div className="font-semibold text-[#0B1F3A]">Governance & Public Feed</div><div className="text-[11px] text-[#4B5563]">Consults · Validation · Experts</div></div>
            </Link>
            <Link to="/kaval-ops?tab=audit-matrix" className="flex items-start gap-2.5 p-2 rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] hover:bg-[#DCFCE7]">
              <AlertTriangle className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" aria-hidden="true" />
              <div><div className="font-semibold text-[#166534]">Kaval Ops (Tracks 1–3) & Audit</div><div className="text-[11px] text-[#166534]">6-Agent · Rules · BNSS · Stores A/B</div></div>
            </Link>
            <Link to="/patrol" className="flex items-start gap-2.5 p-2 rounded-[6px] border border-[#DDD9CE] hover:bg-[#FAF9F5]">
              <Radar className="w-4 h-4 text-[#0B1F3A] shrink-0 mt-0.5" aria-hidden="true" />
              <div><div className="font-semibold text-[#0B1F3A]">Zone A · P1 Cyber Patrol</div><div className="text-[11px] text-[#4B5563]">Controlled egress · Passive</div></div>
            </Link>
            <Link to="/investigate" className="flex items-start gap-2.5 p-2 rounded-[6px] border border-[#E7D3A3] bg-[#FDF8EC] hover:bg-[#FAF0D7]">
              <FolderLock className="w-4 h-4 text-[#854D0E] shrink-0 mt-0.5" aria-hidden="true" />
              <div><div className="font-semibold text-[#854D0E]">Zone B · P2 Offline CoWork</div><div className="text-[11px] text-[#854D0E]">Loopback 127.0.0.1 only</div></div>
            </Link>
            <Link to="/honeypot" className="flex items-start gap-2.5 p-2 rounded-[6px] border border-[#DDD9CE] hover:bg-[#FAF9F5]">
              <MessageSquareWarning className="w-4 h-4 text-[#9B1C1C] shrink-0 mt-0.5" aria-hidden="true" />
              <div><div className="font-semibold text-[#0B1F3A]">Zone C · P3 Honeypots</div><div className="text-[11px] text-[#4B5563]">25 Policy Guard blocks</div></div>
            </Link>
            <Link to="/search" className="flex items-center gap-2 text-[#0B1F3A] font-semibold pt-1 hover:underline">
              <Search className="w-4 h-4" aria-hidden="true" /> Cross-Module IOC Search
            </Link>
          </div>
        </Panel>
      </div>

      {/* Honest P3 Connector Summary */}
      <Panel title="Authorised Platform Connectors (Truthful Status · NC-12)" subtitle="Unconfigured APIs never appear connected">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {(data?.connectors_summary || []).map((cn) => (
            <div key={cn.platform} className="border border-[#DDD9CE] rounded-[6px] p-3 flex flex-col gap-1.5 bg-[#FAF9F5]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[13px] text-[#0B1F3A]">{cn.platform.replace(/_/g, " ")}</span>
                <StatusBadge label={cn.status} />
              </div>
              <p className="text-[12px] text-[#4B5563]">{cn.reason}</p>
            </div>
          ))}
        </div>
      </Panel>

      <div className="flex items-start gap-2 rounded-[6px] border border-[#DDD9CE] bg-white p-3 text-[12px] text-[#4B5563] lg:hidden">
        <AlertTriangle className="w-4 h-4 text-[#B47B1A] shrink-0 mt-0.5" aria-hidden="true" />
        <span>{t("disclaimer")}</span>
      </div>
    </div>
  );
}
