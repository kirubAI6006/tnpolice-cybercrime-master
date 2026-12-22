import React, { useEffect, useState } from "react";
import { Link } from "react-router";
import { AlertTriangle, ArrowRight, FolderLock, MessageSquareWarning, Radar, Search, ShieldCheck } from "lucide-react";
import { apiFetch } from "../lib/api";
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

export function DashboardPage() {
  const { t, user } = useAuth();
  const [data, setData] = useState<Summary | null>(null);
  const [health, setHealth] = useState<any>(null);

  useEffect(() => {
    apiFetch<Summary>("/api/core/dashboard/summary").then(setData).catch(() => {});
    fetch("/api/core/health").then((r) => r.json()).then(setHealth).catch(() => {});
  }, []);

  const k = data?.kpis;
  const kpiCards = [
    { label: "NCRP Complaints (P1)", val: k?.p1_complaints ?? "—", to: "/patrol", accent: "border-t-[#0B1F3A]" },
    { label: "Pending HITL Verify", val: k?.p1_pending_verify ?? "—", to: "/patrol", accent: "border-t-[#B47B1A]" },
    { label: "High / Critical Domains", val: k?.p1_high_critical ?? "—", to: "/patrol", accent: "border-t-[#9B1C1C]" },
    { label: "Active Honeypots (P3)", val: k?.p3_active_conversations ?? "—", to: "/honeypot", accent: "border-t-[#0B1F3A]" },
    { label: "Pending Correlations", val: k?.p3_pending_correlations ?? "—", to: "/honeypot", accent: "border-t-[#B47B1A]" },
    { label: "Cross-Module IOCs", val: k?.cross_module_iocs ?? "—", to: "/search", accent: "border-t-[#1E40AF]" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-[#0B1F3A] text-balance">Command Overview</h1>
          <p className="text-[13px] text-[#4B5563]">
            Signed in as {user?.full_name} · {user?.station_name}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge label={k?.audit_chain_valid === false ? "HASH_MISMATCH" : "AUDIT CHAIN VALID"} tone={k?.audit_chain_valid === false ? "critical" : "ok"} />
          {health?.ollama?.status && (
            <StatusBadge label={`LLM: ${health.ollama.status}`} tone={health.ollama.status === "CONNECTED" ? "ok" : "info"} />
          )}
          {health?.dev_sqlite_test_mode && (
            <StatusBadge label="DEV SQLITE MODE" tone="warn" />
          )}
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        {kpiCards.map((c) => (
          <Link
            key={c.label}
            to={c.to}
            className={`bg-white border border-[#DDD9CE] border-t-[3px] ${c.accent} rounded-[8px] p-3.5 hover:bg-[#FAF9F5]`}
          >
            <div className="text-[12px] font-medium text-[#4B5563] leading-snug">{c.label}</div>
            <div className="text-[26px] font-bold text-[#0B1F3A] tabular-nums mt-1">{c.val}</div>
          </Link>
        ))}
      </div>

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

        {/* Zone & Trust Boundary Status */}
        <Panel title="Trust Zone Status" subtitle="Strict deployment separation (NC-3)">
          <div className="space-y-3 text-[13px]">
            <Link to="/patrol" className="flex items-start gap-2.5 p-2.5 rounded-[6px] border border-[#DDD9CE] hover:bg-[#FAF9F5]">
              <Radar className="w-4.5 h-4.5 text-[#0B1F3A] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <div className="font-semibold text-[#0B1F3A]">Zone A · P1 Cyber Patrolling</div>
                <div className="text-[12px] text-[#4B5563]">Controlled egress · Passive capture only</div>
              </div>
            </Link>
            <Link to="/investigate" className="flex items-start gap-2.5 p-2.5 rounded-[6px] border border-[#E7D3A3] bg-[#FDF8EC] hover:bg-[#FAF0D7]">
              <FolderLock className="w-4.5 h-4.5 text-[#854D0E] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <div className="font-semibold text-[#854D0E]">Zone B · P2 Investigation CoWork</div>
                <div className="text-[12px] text-[#854D0E]">Air-gapped · Loopback 127.0.0.1 only · Blocked on mobile</div>
              </div>
            </Link>
            <Link to="/honeypot" className="flex items-start gap-2.5 p-2.5 rounded-[6px] border border-[#DDD9CE] hover:bg-[#FAF9F5]">
              <MessageSquareWarning className="w-4.5 h-4.5 text-[#9B1C1C] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <div className="font-semibold text-[#0B1F3A]">Zone C · P3 Interactive Honeypots</div>
                <div className="text-[12px] text-[#4B5563]">25 Policy Guard blocks · Official APIs only</div>
              </div>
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
