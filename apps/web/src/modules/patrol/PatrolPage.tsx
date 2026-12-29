import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Bot, CircleHelp, Download, FileCheck2, Globe, Play, RefreshCw, ShieldAlert, Sliders, Upload } from "lucide-react";
import { apiDownload, apiFetch, getClientSurface } from "../../lib/api";
import { useAuth } from "../../core/AuthContext";
import { Button, EmptyState, HashBadge, Panel, StatusBadge } from "../../components/ui/Primitives";
import { PatternsTab, SiteCapturePanel } from "./SiteCapture";

type PatrolTab = "queue" | "patrol" | "import" | "indicators" | "patterns" | "graph" | "notices" | "rules" | "alerts";

export function PatrolPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") as PatrolTab) || "queue";
  const setTab = (t: PatrolTab) => setParams({ tab: t }, { replace: true });

  const [domains, setDomains] = useState<any[]>([]);
  const [complaints, setComplaints] = useState<any[]>([]);
  const [indicators, setIndicators] = useState<any[]>([]);
  const [iocFilter, setIocFilter] = useState("");
  const [graph, setGraph] = useState<{ nodes: any[]; edges: any[] }>({ nodes: [], edges: [] });
  const [notices, setNotices] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [selected, setSelected] = useState<any | null>(null);
  const [remarks, setRemarks] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [importing, setImporting] = useState(false);
  const [patrolRun, setPatrolRun] = useState<any | null>(null);
  const [patrolRunning, setPatrolRunning] = useState(false);
  const [rulesCfg, setRulesCfg] = useState<any | null>(null);
  const [savingRules, setSavingRules] = useState(false);

  const isMobileSurface = getClientSurface() === "MOBILE_PWA";

  const loadAll = async () => {
    try {
      const [d, c, n, a, ind, g, rl] = await Promise.all([
        apiFetch<any>("/api/a/domains"),
        apiFetch<any>("/api/a/complaints"),
        apiFetch<any>("/api/a/notices"),
        apiFetch<any>("/api/a/monitor/alerts"),
        apiFetch<any>("/api/a/indicators"),
        apiFetch<any>("/api/a/graph"),
        apiFetch<any>("/api/a/rules").catch(() => null),
      ]);
      setDomains(d.domains || []);
      setComplaints(c.complaints || []);
      setNotices(n.notices || []);
      setAlerts(a.alerts || []);
      setIndicators(ind.indicators || []);
      setGraph(g || { nodes: [], edges: [] });
      if (rl) setRulesCfg(rl);
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const runSixAgentPatrol = async () => {
    setPatrolRunning(true);
    setErr("");
    setMsg("");
    try {
      const res = await apiFetch<any>("/api/a/patrol/run", { method: "POST" });
      setPatrolRun(res);
      setMsg("6-Agent Cyber Patrol Pipeline completed with audit trail entry.");
      await loadAll();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setPatrolRunning(false);
    }
  };

  const saveScoringRules = async () => {
    if (!rulesCfg) return;
    setSavingRules(true);
    setErr("");
    setMsg("");
    try {
      const res = await apiFetch<any>("/api/a/rules", {
        method: "PUT",
        body: JSON.stringify(rulesCfg),
      });
      setMsg(`Scoring rules saved & ${res.recalculated_domains} domain(s) recalculated (M≥${res.thresholds.medium}, H≥${res.thresholds.high}, C≥${res.thresholds.critical}).`);
      await loadAll();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setSavingRules(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openDetail = async (id: string) => {
    setMsg("");
    setErr("");
    try {
      const detail = await apiFetch<any>(`/api/a/domains/${id}`);
      setSelected(detail);
      setRemarks(detail.reviewer_remarks || "");
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const enrichSelected = async () => {
    if (!selected) return;
    setErr("");
    setMsg("");
    try {
      const res = await apiFetch<any>(`/api/a/domains/${selected.id}/enrich`, { method: "POST" });
      setMsg(`Passive DNS check completed: ${res.domain.dns_ip}`);
      await openDetail(selected.id);
      await loadAll();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const runMonitor = async () => {
    setErr("");
    setMsg("");
    try {
      const r = await apiFetch<any>("/api/a/monitor/run", { method: "POST" });
      setMsg(`Monitor checked ${r.domains_checked} high-risk domain(s); created ${r.alerts_created} alert(s).`);
      await loadAll();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const submitVerify = async (decision: string) => {
    if (!selected) return;
    setErr("");
    setMsg("");
    try {
      const res = await apiFetch<any>(`/api/a/domains/${selected.id}/verify`, {
        method: "POST",
        body: JSON.stringify({ decision, category: selected.ai_category, remarks }),
      });
      setMsg(res.gate_note || `Review recorded: ${decision}`);
      await openDetail(selected.id);
      await loadAll();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const draftNotice = async (domainId: string) => {
    setErr("");
    setMsg("");
    try {
      const n = await apiFetch<any>("/api/a/notices/generate", {
        method: "POST",
        body: JSON.stringify({ domain_id: domainId }),
      });
      setMsg(`Draft Section 79(3)(b) notice generated for ${n.domain_fqdn} (SHA-256 ${n.sha256.slice(0, 12)}…)`);
      await loadAll();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const onUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setErr("");
    setMsg("");
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await apiFetch<any>("/api/a/imports", { method: "POST", body: fd });
      setMsg(`Imported ${res.filename}: ${res.rows_accepted} accepted, ${res.rows_duplicate} duplicates, ${res.rows_rejected} rejected.`);
      await loadAll();
    } catch (ex: any) {
      setErr(ex.message);
    } finally {
      setImporting(false);
    }
  };

  const riskChartData = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "NOT_ASSESSED"].map((lvl) => ({
    level: lvl.replace("_", " "),
    count: domains.filter((d) => d.risk_level === lvl).length,
  }));

  const filteredIndicators = indicators.filter((i) => {
    if (!iocFilter.trim()) return true;
    const t = iocFilter.toLowerCase();
    return i.normalized_value.toLowerCase().includes(t) || i.indicator_type.toLowerCase().includes(t) || i.ncrp_ref.toLowerCase().includes(t);
  });

  // Compute deterministic circular SVG layout for Infra Graph
  const W = 720;
  const H = 360;
  const cx = W / 2;
  const cy = H / 2;
  const posMap: Record<string, { x: number; y: number }> = {};
  graph.nodes.forEach((n, idx) => {
    const angle = (2 * Math.PI * idx) / Math.max(1, graph.nodes.length) - Math.PI / 2;
    const r = n.kind === "DOMAIN" ? 105 : 148;
    posMap[n.id] = { x: cx + r * Math.cos(angle) * 1.45, y: cy + r * Math.sin(angle) };
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[22px] font-bold text-[#0B1F3A]">P1 · Cyber Patrolling & Digital Intelligence</h1>
          <p className="text-[13px] text-[#4B5563]">Zone A · Passive capture · Human verification mandatory before Sec 79(3)(b) draft</p>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <Link to="/help?cat=cyber-patrolling" className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 rounded-[6px] border border-[#CBD5E1] bg-white text-[12px] font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF]">
            <CircleHelp className="w-3.5 h-3.5" aria-hidden="true" /> P1 Guide
          </Link>
          <Button variant="secondary" size="sm" onClick={() => apiDownload("/api/a/export?format=csv", "tnciip_patrol.csv")}>
            <Download className="w-4 h-4" aria-hidden="true" /> CSV
          </Button>
          <Button variant="secondary" size="sm" onClick={() => apiDownload("/api/a/export?format=xlsx", "tnciip_patrol.xlsx")}>
            <Download className="w-4 h-4" aria-hidden="true" /> XLSX
          </Button>
        </div>
      </div>

      <div className="tab-strip" role="tablist">
        {(
          [
            ["queue", `Domains (${domains.length})`],
            ["patrol", "6-Agent Patrol"],
            ["import", `NCRP (${complaints.length})`],
            ["indicators", `IOC Explorer (${indicators.length})`],
            ["patterns", "Patterns"],
            ["graph", `Infra Graph (${graph.nodes.length})`],
            ["notices", `Notices §79(3)(b) (${notices.length})`],
            ["rules", "Scoring Rules"],
            ["alerts", `Alerts (${alerts.length})`],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            type="button"
            onClick={() => setTab(k)}
            className={`min-h-[40px] lg:min-h-[34px] px-3 rounded-[6px] text-[13px] font-semibold ${
              tab === k ? "bg-[#0B1F3A] text-white" : "bg-white border border-[#DDD9CE] text-[#0B1F3A] hover:bg-[#EDEAE0]"
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {msg && <div className="rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] text-[#166534] px-3 py-2 text-[13px]" role="status">{msg}</div>}
      {err && <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] text-[#9B1C1C] px-3 py-2 text-[13px]" role="alert">{err}</div>}

      {tab === "queue" && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <div className="xl:col-span-2 space-y-4 min-w-0">
            <Panel title="Risk Level Distribution" subtitle="Weighted rules from website_risk_v1.yaml">
              <div className="h-[190px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={riskChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EDEAE0" />
                    <XAxis dataKey="level" tick={{ fontSize: 11, fill: "#4B5563" }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#4B5563" }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#0B1F3A" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>

            <Panel title="Domain Intelligence & HITL Queue" subtitle="Select a domain to inspect 16 payment flags and verify">
              {domains.length === 0 ? (
                <EmptyState title="No domains ingested yet" description="Upload an NCRP CSV or XLSX file to extract indicators." />
              ) : (
                <div className="space-y-2.5">
                  {domains.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => openDetail(d.id)}
                      className={`w-full text-left rounded-[6px] border p-3 hover:bg-[#FAF9F5] ${
                        selected?.id === d.id ? "border-[#0B1F3A] bg-[#E6ECF4]/40" : "border-[#DDD9CE] bg-white"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="mono font-bold text-[14px] text-[#0B1F3A] break-all" translate="no">{d.fqdn}</span>
                        <div className="flex flex-wrap gap-1.5">
                          <StatusBadge label={`${d.risk_level} ${d.risk_pct}%`} />
                          <StatusBadge label={d.human_status} />
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[#4B5563] mt-1.5">
                        <span>AI Suggest: <strong className="text-[#111827]">{d.ai_category}</strong> ({Math.round(d.ai_confidence * 100)}%)</span>
                        <span className="tabular-nums">Pay Risk: <strong>{d.payment_risk_pct}%</strong></span>
                        <span>Complaints: <strong className="tabular-nums">{d.complaint_count}</strong></span>
                        {d.lookalike_of && <span className="text-[#854D0E] font-semibold">Look-alike: {d.lookalike_of}</span>}
                        {d.flagged_for_web && <span className="text-[#9B1C1C] font-semibold">Flagged for Web</span>}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          <div className="space-y-4 min-w-0">
            <Panel
              title="Domain Dossier & HITL Gate"
              subtitle={selected ? selected.fqdn : "Select a row"}
              action={
                selected && ["PATROL_ANALYST", "SUPERVISOR"].includes(user?.role || "") ? (
                  <Button size="sm" variant="secondary" onClick={enrichSelected}>
                    <Globe className="w-3.5 h-3.5" aria-hidden="true" /> Enrich DNS
                  </Button>
                ) : undefined
              }
            >
              {!selected ? (
                <p className="text-[13px] text-[#4B5563]">Tap any domain card to inspect rule breakdown, payment red flags, and record human verification.</p>
              ) : (
                <div className="space-y-3 text-[13px]">
                  <div className="flex flex-wrap gap-1.5">
                    <StatusBadge label={selected.correlation_status} />
                    <StatusBadge label={selected.capture_status} />
                    <StatusBadge label={selected.human_status} />
                  </div>
                  <div className="text-[12px] text-[#4B5563]">DNS/IP: <span className="mono text-[#111827]">{selected.dns_ip}</span></div>
                  <p className="text-[#4B5563] bg-[#FAF9F5] border border-[#EDEAE0] rounded p-2.5">
                    <strong className="text-[#0B1F3A]">AI Recommendation (advisory only):</strong> {selected.ai_rationale}
                  </p>
                  <div className="flex items-center justify-between">
                    <span className="text-[#4B5563]">Evidence SHA-256</span>
                    <HashBadge value={selected.capture_sha256} />
                  </div>

                  <div>
                    <div className="font-semibold text-[#0B1F3A] mb-1">Website Rules ({selected.website_flags.length})</div>
                    <div className="flex flex-wrap gap-1">
                      {(selected.website_score_detail?.breakdown || []).filter((r: any) => r.triggered).map((r: any) => (
                        <span key={r.code} title={r.explain} className="text-[11px] font-semibold bg-[#FEF2F2] text-[#9B1C1C] border border-[#FECACA] px-2 py-0.5 rounded">
                          {r.code}: {r.title}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="font-semibold text-[#0B1F3A] mb-1">16 Payment Red Flags ({selected.payment_flags.length} hit · {selected.payment_risk_pct}%)</div>
                    <div className="flex flex-wrap gap-1">
                      {selected.payment_flags.length === 0 ? (
                        <span className="text-[12px] text-[#4B5563]">No payment red-flag rules triggered.</span>
                      ) : (
                        (selected.payment_score_detail?.breakdown || []).filter((r: any) => r.triggered).map((r: any) => (
                          <span key={r.code} className="text-[11px] font-semibold bg-[#FEFCE8] text-[#854D0E] border border-[#FDE68A] px-2 py-0.5 rounded">
                            {r.code}: {r.title}
                          </span>
                        ))
                      )}
                    </div>
                  </div>

                  <SiteCapturePanel
                    domainId={selected.id}
                    canOpen={["PATROL_ANALYST", "SUPERVISOR"].includes(user?.role || "")}
                    onDone={() => {
                      openDetail(selected.id);
                      loadAll();
                    }}
                  />

                  {["PATROL_ANALYST", "SUPERVISOR"].includes(user?.role || "") && (
                    <div className="border-t border-[#EDEAE0] pt-3 space-y-2.5">
                      <label htmlFor="hitl-remarks" className="block text-[13px] font-semibold text-[#0B1F3A]">Reviewer Remarks</label>
                      <textarea id="hitl-remarks" rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Verify against original complaint evidence…" className="w-full rounded-[6px] border border-[#DDD9CE] px-3 py-2 text-[13px]" />
                      {isMobileSurface && (
                        <p className="text-[12px] text-[#854D0E] bg-[#FEFCE8] border border-[#FDE68A] rounded p-2">
                          Mobile policy (BD-04): Final confirmation lock and Section 79(3)(b) notices require Web desktop review.
                        </p>
                      )}
                      <div className="grid grid-cols-2 gap-2">
                        <Button size="sm" onClick={() => submitVerify("CONFIRMED")}>
                          <FileCheck2 className="w-4 h-4" aria-hidden="true" /> {isMobileSurface ? "Flag for Web" : "Confirm"}
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => submitVerify("BENIGN_FALSE_POSITIVE")}>Mark Benign</Button>
                        <Button size="sm" variant="secondary" onClick={() => submitVerify("REQUIRES_FURTHER_EXAMINATION")}>Needs Review</Button>
                        <Button size="sm" variant="danger" onClick={() => submitVerify("REJECTED")}>Reject</Button>
                      </div>
                      {!isMobileSurface && (
                        <Button size="sm" variant="brass" className="w-full" disabled={selected.human_status !== "CONFIRMED"} onClick={() => draftNotice(selected.id)}>
                          <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                          {selected.human_status === "CONFIRMED" ? "Draft Section 79(3)(b) Notice" : "Notice Locked (Verify First)"}
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </Panel>
          </div>
        </div>
      )}

      {tab === "import" && (
        <div className="space-y-4">
          {["PATROL_ANALYST", "SUPERVISOR"].includes(user?.role || "") && (
            <Panel
              title="Upload Daily NCRP Export (CSV / XLSX)"
              subtitle="Columns: ncrp_ref, received_at, district, category, narrative · SHA-256 + duplicate & reject checks"
              action={
                <Button size="sm" variant="secondary" onClick={() => apiDownload("/api/a/imports/template", "ncrp-tn-upload-demo.csv")}>
                  <Download className="w-3.5 h-3.5" aria-hidden="true" /> Demo CSV Template
                </Button>
              }
            >
              <label className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-[6px] bg-[#0B1F3A] text-white text-[14px] font-semibold cursor-pointer hover:bg-[#132F56]">
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>{importing ? "Ingesting…" : "Select CSV / XLSX File"}</span>
                <input type="file" accept=".csv,.xlsx" onChange={onUpload} className="sr-only" />
              </label>
            </Panel>
          )}
          <Panel title="Ingested NCRP Complaints & Extracted IOCs">
            <div className="space-y-3">
              {complaints.map((c) => (
                <article key={c.id} className="border border-[#DDD9CE] rounded-[6px] p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="mono font-bold text-[#0B1F3A]">{c.ncrp_ref}</span>
                    <span className="text-[12px] text-[#4B5563]">{c.district} · {c.received_at}</span>
                  </div>
                  <p className="text-[13px] text-[#111827]">{c.narrative}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {c.indicators.map((i: any) => (
                      <span key={i.id} className="mono text-[11px] bg-[#E6ECF4] text-[#0B1F3A] px-2 py-0.5 rounded border border-[#CBD5E1]" translate="no">
                        {i.indicator_type}: {i.normalized_value}
                      </span>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </Panel>
        </div>
      )}

      {tab === "indicators" && (
        <Panel title="Extracted Indicator Explorer" subtitle="Every IOC retains complaint reference and character span offsets">
          <div className="space-y-3">
            <label htmlFor="p1-ioc-filter" className="sr-only">Filter indicators</label>
            <input
              id="p1-ioc-filter"
              value={iocFilter}
              onChange={(e) => setIocFilter(e.target.value)}
              placeholder="Filter by type, value, or NCRP ref…"
              className="w-full sm:w-80 min-h-[40px] rounded-[6px] border border-[#DDD9CE] px-3 text-[13px]"
            />
            {/* Mobile ledger cards */}
            <div className="space-y-2 md:hidden">
              {filteredIndicators.map((i) => (
                <div key={i.id} className="border border-[#DDD9CE] rounded-[6px] p-3 bg-[#FAF9F5] space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-[12px] font-bold text-[#0B1F3A]">{i.indicator_type}</span>
                    <StatusBadge label={i.correlation_status} />
                  </div>
                  <div className="mono text-[13px] text-[#111827] break-all" translate="no">{i.normalized_value}</div>
                  <div className="flex items-center justify-between text-[11px] text-[#4B5563]">
                    <span className="mono">{i.ncrp_ref}</span>
                    <span className="tabular-nums">span {i.span_start}–{i.span_end}</span>
                  </div>
                </div>
              ))}
            </div>
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-[12px] border-collapse">
                <thead>
                  <tr className="border-b border-[#DDD9CE] text-[#4B5563]">
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2 pr-3">Normalised Value</th>
                    <th className="py-2 pr-3">Complaint Ref</th>
                    <th className="py-2 pr-3">Span</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDEAE0]">
                  {filteredIndicators.map((i) => (
                    <tr key={i.id}>
                      <td className="py-2 pr-3 font-semibold text-[#0B1F3A]">{i.indicator_type}</td>
                      <td className="py-2 pr-3 mono break-all" translate="no">{i.normalized_value}</td>
                      <td className="py-2 pr-3 mono">{i.ncrp_ref}</td>
                      <td className="py-2 pr-3 tabular-nums text-[#4B5563]">{i.span_start}–{i.span_end}</td>
                      <td className="py-2"><StatusBadge label={i.correlation_status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Panel>
      )}

      {tab === "patterns" && (
        <PatternsTab
          onOpenDomain={(id) => {
            setTab("queue");
            openDetail(id);
          }}
        />
      )}

      {tab === "graph" && (
        <Panel title="Infrastructure & Co-Occurrence Graph" subtitle="Shared indicator edges indicate possible relationship only — never ownership">
          <div className="overflow-x-auto border border-[#EDEAE0] rounded-[6px] bg-[#FAF9F5]">
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[520px] h-[340px]" role="img" aria-label="Infrastructure correlation graph">
              {graph.edges.map((e, idx) => {
                const s = posMap[e.source];
                const t = posMap[e.target];
                if (!s || !t) return null;
                return (
                  <line
                    key={idx}
                    x1={s.x}
                    y1={s.y}
                    x2={t.x}
                    y2={t.y}
                    stroke={e.label === "look-alike" ? "#B47B1A" : "#94A3B8"}
                    strokeWidth={1.6}
                    strokeDasharray={e.label === "look-alike" ? "4 3" : undefined}
                  />
                );
              })}
              {graph.nodes.map((n) => {
                const p = posMap[n.id];
                if (!p) return null;
                const fill =
                  n.kind === "DOMAIN"
                    ? n.risk_level === "CRITICAL" || n.risk_level === "HIGH"
                      ? "#9B1C1C"
                      : "#0B1F3A"
                    : n.kind === "BRAND"
                    ? "#B47B1A"
                    : "#1E40AF";
                return (
                  <g key={n.id}>
                    <circle cx={p.x} cy={p.y} r={n.kind === "DOMAIN" ? 13 : 9} fill={fill} stroke="#FFFFFF" strokeWidth={2} />
                    <text x={p.x} y={p.y + (n.kind === "DOMAIN" ? 25 : 21)} textAnchor="middle" fontSize="10" fill="#111827" fontFamily="monospace">
                      {n.label.length > 22 ? n.label.slice(0, 20) + "…" : n.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
          <div className="flex flex-wrap gap-3 text-[12px] text-[#4B5563] mt-2">
            <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#9B1C1C]" /> High/Critical Domain</span>
            <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#0B1F3A]" /> Domain</span>
            <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#B47B1A]" /> Protected Brand (look-alike)</span>
            <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#1E40AF]" /> Co-reported UPI/Phone</span>
          </div>
        </Panel>
      )}

      {tab === "notices" && (
        <Panel title="Draft Section 79(3)(b) Notices" subtitle="Generated ONLY from human-verified domains. Auto-submission disabled.">
          {notices.length === 0 ? (
            <EmptyState title="No draft notices yet" description="Confirm a domain in the Queue tab to unlock draft notice generation." />
          ) : (
            <div className="space-y-2.5">
              {notices.map((n) => (
                <div key={n.id} className="border border-[#DDD9CE] rounded-[6px] p-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="mono font-bold text-[#0B1F3A] break-all">{n.domain_fqdn}</div>
                    <div className="text-[12px] text-[#4B5563]">{n.category} · {n.section_ref}</div>
                    <div className="mt-1"><HashBadge value={n.sha256} /></div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => apiDownload(`/api/a/notices/${n.id}/download?fmt=docx`, `notice_${n.domain_fqdn}.docx`)}>DOCX</Button>
                    <Button size="sm" onClick={() => apiDownload(`/api/a/notices/${n.id}/download?fmt=pdf`, `notice_${n.domain_fqdn}.pdf`)}>PDF</Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      {tab === "patrol" && (
        <Panel
          title="6-Agent Cyber Patrol Pipeline (Track 2 Parity)"
          subtitle="Orchestrator sequences Extraction -> Correlation -> Passive Inspection -> Enrichment -> Payment Intel -> Weighted Scoring"
          action={
            ["PATROL_ANALYST", "SUPERVISOR"].includes(user?.role || "") ? (
              <Button size="sm" onClick={runSixAgentPatrol} disabled={patrolRunning}>
                <Play className="w-3.5 h-3.5" aria-hidden="true" /> {patrolRunning ? "Running Pipeline…" : "Run 6-Agent Patrol"}
              </Button>
            ) : undefined
          }
        >
          {!patrolRun ? (
            <EmptyState
              title="Ready to execute 6-Agent Patrol Pipeline"
              description="Click Run 6-Agent Patrol to run deterministic Extraction, Correlation, Passive Inspection, Enrichment, 16-Rule Payment Intelligence, and Weighted Scoring with full audit logging."
            />
          ) : (
            <div className="space-y-3">
              <div className="rounded-[6px] border border-[#FDE68A] bg-[#FEFCE8] px-3 py-2 text-[12px] text-[#854D0E] font-medium">
                {patrolRun.advisory_notice}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {(patrolRun.agents || []).map((ag: any) => (
                  <div key={ag.step} className="rounded-[6px] border border-[#DDD9CE] bg-white p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-bold text-[13px] text-[#0B1F3A]">
                        <Bot className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                        {ag.step}. {ag.agent}
                      </span>
                      <StatusBadge label={ag.status} tone={ag.status === "DONE" ? "ok" : "warn"} />
                    </div>
                    <p className="text-[12px] text-[#4B5563] leading-relaxed">{ag.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Panel>
      )}

      {tab === "rules" && (
        <Panel
          title="Configurable Scoring Rules & Risk Thresholds"
          subtitle="Adjust website & 16 payment red-flag weights (0–20) and risk tier thresholds; Save recalculates all domain tiers deterministically"
          action={
            ["PATROL_ANALYST", "SUPERVISOR"].includes(user?.role || "") && rulesCfg ? (
              <Button size="sm" onClick={saveScoringRules} disabled={savingRules}>
                <Sliders className="w-3.5 h-3.5" aria-hidden="true" /> {savingRules ? "Saving…" : "Save & Recalculate"}
              </Button>
            ) : undefined
          }
        >
          {!rulesCfg ? (
            <p className="text-[13px] text-[#4B5563]">Loading scoring rules…</p>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#FAF9F5] border border-[#EDEAE0] rounded-[6px] p-3 text-[13px]">
                {(["medium", "high", "critical"] as const).map((k) => (
                  <label key={k} className="flex items-center justify-between gap-2 font-semibold text-[#0B1F3A] capitalize">
                    <span>{k} ≥ (%)</span>
                    <input
                      type="number"
                      min={5}
                      max={100}
                      value={rulesCfg.thresholds?.[k] ?? 25}
                      onChange={(e) =>
                        setRulesCfg({
                          ...rulesCfg,
                          thresholds: { ...rulesCfg.thresholds, [k]: Number(e.target.value) },
                        })
                      }
                      className="w-20 min-h-[34px] rounded border border-[#DDD9CE] bg-white px-2 text-right tabular-nums"
                    />
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <h3 className="text-[13px] font-bold text-[#0B1F3A]">Website Red-Flag Rules ({rulesCfg.website_rules?.length || 0})</h3>
                  <div className="max-h-[340px] overflow-y-auto space-y-1.5 pr-1">
                    {(rulesCfg.website_rules || []).map((r: any, idx: number) => (
                      <div key={r.code} className="flex items-center justify-between gap-2 border border-[#DDD9CE] rounded px-2.5 py-1.5 text-[12px] bg-white">
                        <label className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={!!r.enabled}
                            onChange={(e) => {
                              const next = [...rulesCfg.website_rules];
                              next[idx] = { ...r, enabled: e.target.checked };
                              setRulesCfg({ ...rulesCfg, website_rules: next });
                            }}
                          />
                          <span className="truncate"><strong className="mono">{r.code}</strong> {r.title}</span>
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={20}
                          aria-label={`Weight for ${r.code}`}
                          value={r.weight}
                          onChange={(e) => {
                            const next = [...rulesCfg.website_rules];
                            next[idx] = { ...r, weight: Number(e.target.value) };
                            setRulesCfg({ ...rulesCfg, website_rules: next });
                          }}
                          className="w-14 min-h-[28px] rounded border border-[#DDD9CE] px-1.5 text-right tabular-nums"
                        />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <h3 className="text-[13px] font-bold text-[#0B1F3A]">16 Payment Red-Flag Rules ({rulesCfg.payment_rules?.length || 0})</h3>
                  <div className="max-h-[340px] overflow-y-auto space-y-1.5 pr-1">
                    {(rulesCfg.payment_rules || []).map((r: any, idx: number) => (
                      <div key={r.code} className="flex items-center justify-between gap-2 border border-[#DDD9CE] rounded px-2.5 py-1.5 text-[12px] bg-white">
                        <label className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={!!r.enabled}
                            onChange={(e) => {
                              const next = [...rulesCfg.payment_rules];
                              next[idx] = { ...r, enabled: e.target.checked };
                              setRulesCfg({ ...rulesCfg, payment_rules: next });
                            }}
                          />
                          <span className="truncate"><strong className="mono">{r.code}</strong> {r.title}</span>
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={20}
                          aria-label={`Weight for ${r.code}`}
                          value={r.weight}
                          onChange={(e) => {
                            const next = [...rulesCfg.payment_rules];
                            next[idx] = { ...r, weight: Number(e.target.value) };
                            setRulesCfg({ ...rulesCfg, payment_rules: next });
                          }}
                          className="w-14 min-h-[28px] rounded border border-[#DDD9CE] px-1.5 text-right tabular-nums"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </Panel>
      )}

      {tab === "alerts" && (
        <Panel
          title="Periodic Domain Change Alerts"
          action={
            ["PATROL_ANALYST", "SUPERVISOR"].includes(user?.role || "") ? (
              <Button size="sm" variant="secondary" onClick={runMonitor}>
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" /> Run Monitor Now
              </Button>
            ) : undefined
          }
        >
          {alerts.length === 0 ? (
            <EmptyState title="No change alerts" description="Monitored domains show zero detected shifts." />
          ) : (
            <ul className="space-y-2">
              {alerts.map((a) => (
                <li key={a.id} className="border border-[#DDD9CE] rounded-[6px] p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge label={a.severity} />
                    <span className="mono font-semibold text-[#0B1F3A]">{a.domain_fqdn}</span>
                  </div>
                  <p className="text-[13px] text-[#4B5563] mt-1">{a.change_type} — {a.summary}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}
    </div>
  );
}
