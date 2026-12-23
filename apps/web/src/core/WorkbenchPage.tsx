import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { BookOpen, Clock, FileWarning, GitFork, Globe, IndianRupee, Lock, Plus, ShieldCheck } from "lucide-react";
import { apiFetch } from "../lib/api";
import { useAuth } from "./AuthContext";
import { Button, Panel, StatusBadge } from "../components/ui/Primitives";
import { CustodyPanel } from "./CustodyPanel";

interface CommonCase {
  case_id: string;
  case_ref: string;
  station_id: string;
  title: string;
}

interface KbRef {
  ref_id: string;
  category: string;
  title: string;
  issuing_authority: string;
  version_tag: string;
  state_scope: string;
  summary: string;
  verification_status: string;
}

interface InvMap {
  case_ref: string;
  station_id: string;
  template_version: string;
  views: {
    timeline: { ts: string; kind: string; label: string; epistemic_tag: string; provenance: string }[];
    entity_graph: {
      nodes: { id: string; kind: string; label: string; epistemic_tag: string; provenance: string }[];
      edges: { id: string; source: string; target: string; relation_type: string; epistemic_tag: string; provenance: string }[];
    };
    money_trail: {
      complaint_amount: string;
      traced_amount: string;
      untraced_amount: string;
      in_transit_amount: string;
      reconciled: boolean;
      data_note?: string;
    };
    infra_location: {
      external_map_tiles: string;
      items: { kind: string; value: string; epistemic_tag: string; geo_status: string }[];
    };
    offence_matrix: {
      status: string;
      ai_note: string;
      epistemic_counts: Record<string, number>;
      claims: { claim_id: string; statement: string; epistemic_tag: string; source_provenance: string }[];
      missing_info: { gap_id: string; gap_type: string; description: string; severity: string; status: string; draft_request_text: string | null }[];
      cross_module_refs: { link_id: string; source_module: string; external_ref_id: string; metadata_note: string }[];
    };
  };
}

type TabId = "timeline" | "graph" | "money" | "infra" | "matrix" | "custody" | "kb";

const TAG_TONE: Record<string, "ok" | "info" | "warn" | "critical" | "neutral"> = {
  VERIFIED: "ok",
  OBSERVED: "info",
  ALLEGED: "warn",
  INFERRED: "neutral",
  CONTRADICTED: "critical",
  UNKNOWN: "neutral",
};

export function WorkbenchPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const urlTab = (params.get("tab") || "matrix") as TabId;
  const [tab, setTabState] = useState<TabId>(urlTab);
  const setTab = (next: TabId) => {
    setTabState(next);
    setParams({ tab: next }, { replace: true });
  };
  useEffect(() => {
    if (["timeline", "graph", "money", "infra", "matrix", "custody", "kb"].includes(urlTab)) {
      setTabState(urlTab);
    }
  }, [urlTab]);
  const [cases, setCases] = useState<CommonCase[]>([]);
  const [selectedCase, setSelectedCase] = useState("");
  const [imap, setImap] = useState<InvMap | null>(null);
  const [kb, setKb] = useState<KbRef[]>([]);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Claim form
  const [claimStmt, setClaimStmt] = useState("");
  const [claimTag, setClaimTag] = useState("OBSERVED");
  const [claimProv, setClaimProv] = useState("");
  // Gap form
  const [gapType, setGapType] = useState("BANK_KYC");
  const [gapDesc, setGapDesc] = useState("");

  const loadBase = async () => {
    setErr("");
    try {
      const [cs, k] = await Promise.all([
        apiFetch<{ cases: CommonCase[] }>("/api/core/common-cases"),
        apiFetch<{ refs: KbRef[] }>("/api/core/knowledge-base"),
      ]);
      const list = cs.cases || [];
      setCases(list);
      setKb(k.refs || []);
      if (!selectedCase && list.length) {
        setSelectedCase(list[0].case_id);
      }
    } catch (ex: any) {
      setErr(ex?.message || "Failed to load workbench");
    }
  };

  const loadMap = async (cid: string) => {
    if (!cid) return;
    setErr("");
    try {
      const m = await apiFetch<InvMap>(`/api/core/common-cases/${cid}/investigation-map`);
      setImap(m);
    } catch (ex: any) {
      setImap(null);
      setErr(ex?.message || "Cannot load investigation map");
    }
  };

  useEffect(() => {
    loadBase();
  }, []);

  useEffect(() => {
    if (selectedCase) loadMap(selectedCase);
  }, [selectedCase]);

  const handleAddClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCase) return;
    setMsg(""); setErr("");
    try {
      await apiFetch(`/api/core/common-cases/${selectedCase}/claims`, {
        method: "POST",
        body: JSON.stringify({ statement: claimStmt, epistemic_tag: claimTag, source_provenance: claimProv }),
      });
      setClaimStmt(""); setClaimProv("");
      setMsg("Epistemically tagged finding recorded with provenance.");
      loadMap(selectedCase);
    } catch (ex: any) { setErr(ex?.message || "Failed to record claim"); }
  };

  const handleAddGap = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCase) return;
    setMsg(""); setErr("");
    try {
      await apiFetch(`/api/core/common-cases/${selectedCase}/missing-info`, {
        method: "POST",
        body: JSON.stringify({ gap_type: gapType, description: gapDesc, severity: "HIGH" }),
      });
      setGapDesc("");
      setMsg("Missing-information gap logged.");
      loadMap(selectedCase);
    } catch (ex: any) { setErr(ex?.message || "Failed to add gap"); }
  };

  const handleDraftRequest = async (gapId: string) => {
    if (!selectedCase) return;
    setMsg(""); setErr("");
    try {
      await apiFetch(`/api/core/common-cases/${selectedCase}/missing-info/${gapId}/draft-request`, { method: "POST" });
      setMsg("Draft requisition prepared (never auto-sent — requires human sign-off).");
      loadMap(selectedCase);
    } catch (ex: any) { setErr(ex?.message || "Draft failed"); }
  };

  const tabs: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "matrix", label: "Offence & Gaps (E)", icon: FileWarning },
    { id: "timeline", label: "Timeline (A)", icon: Clock },
    { id: "graph", label: "Entities (B)", icon: GitFork },
    { id: "money", label: "Money Trail (C)", icon: IndianRupee },
    { id: "infra", label: "Infra & Loc (D)", icon: Globe },
    { id: "custody", label: "Custody & Devices", icon: Lock },
    { id: "kb", label: `Knowledge Base (${kb.length})`, icon: BookOpen },
  ];

  // Inline SVG layout for Entity Graph (neutral labels, zero external libraries)
  const nodes = imap?.views.entity_graph.nodes || [];
  const edges = imap?.views.entity_graph.edges || [];
  const coords = new Map<string, { x: number; y: number }>();
  nodes.forEach((n, i) => {
    const angle = (2 * Math.PI * i) / Math.max(nodes.length, 1);
    coords.set(n.id, { x: 260 + 160 * Math.cos(angle), y: 125 + 75 * Math.sin(angle) });
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-[20px] font-bold text-[#0B1F3A]">Investigation Workbench (Phase 3)</h1>
          <p className="text-[13px] text-[#4B5563]">
            5-View Linked Map (Annex A §4) · 6-Tag Epistemic Provenance · Knowledge Base Index
          </p>
        </div>
        {cases.length > 0 && (
          <select
            aria-label="Select case"
            value={selectedCase}
            onChange={(e) => setSelectedCase(e.target.value)}
            className="min-h-[40px] rounded-[6px] border border-[#DDD9CE] bg-white px-3 text-[13px] font-semibold text-[#0B1F3A]"
          >
            {cases.map((c) => (
              <option key={c.case_id} value={c.case_id}>{c.case_ref} · {c.station_id}</option>
            ))}
          </select>
        )}
      </div>

      <div className="tab-strip">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[40px] px-3 rounded-[6px] text-[13px] font-semibold flex items-center gap-1.5 border whitespace-nowrap ${
                tab === t.id ? "bg-[#0B1F3A] text-white border-[#0B1F3A]" : "bg-white text-[#0B1F3A] border-[#DDD9CE] hover:bg-[#FAF9F5]"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              {t.label}
            </button>
          );
        })}
      </div>

      {msg && <div className="rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] text-[#166534] px-3 py-2 text-[13px]">{msg}</div>}
      {err && <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] text-[#9B1C1C] px-3 py-2 text-[13px]" role="alert">{err}</div>}

      {!imap && tab !== "kb" && (
        <Panel title="Case Access Scope">
          <p className="text-[13px] text-[#4B5563]">
            {user?.role === "ADMIN"
              ? "Central ADMIN role cannot inspect case-level workbench content (§32.5). Switch to Knowledge Base tab or sign in as a station officer/supervisor."
              : "Select an authorised station case to load the 5-view Investigation Map."}
          </p>
        </Panel>
      )}

      {tab === "timeline" && imap && (
        <Panel title={`View A — Incident Timeline (${imap.case_ref})`} subtitle="Chronological workflow stages & epistemically tagged findings">
          <div className="space-y-2">
            {imap.views.timeline.map((it, idx) => (
              <div key={idx} className="rounded-[6px] border border-[#EDEAE0] p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <div className="flex flex-wrap gap-1.5 items-center">
                    <StatusBadge label={it.epistemic_tag} tone={TAG_TONE[it.epistemic_tag] || "neutral"} />
                    <span className="text-[11px] font-mono text-[#4B5563]">{it.kind}</span>
                  </div>
                  <p className="text-[13px] font-medium text-[#111827] mt-1">{it.label}</p>
                  <p className="text-[11px] text-[#4B5563]">Provenance: {it.provenance}</p>
                </div>
                <span className="text-[11px] font-mono text-[#4B5563] shrink-0">{it.ts.slice(0, 19).replace("T", " ")}</span>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {tab === "graph" && imap && (
        <Panel title="View B — Entity & Relationship Graph" subtitle="Neutral labels only (zero 'accused'/'offender') · Every link carries source provenance">
          {nodes.length > 0 && (
            <div className="overflow-x-auto border border-[#EDEAE0] rounded-[6px] bg-[#FAF9F5] mb-3">
              <svg viewBox="0 0 520 250" className="w-full max-w-[640px] mx-auto block" role="img" aria-label="Case entity relationship graph">
                {edges.map((e) => {
                  const s = coords.get(e.source);
                  const t = coords.get(e.target);
                  if (!s || !t) return null;
                  return (
                    <g key={e.id}>
                      <line x1={s.x} y1={s.y} x2={t.x} y2={t.y} stroke="#0B1F3A" strokeWidth="1.5" strokeDasharray={e.epistemic_tag === "ALLEGED" ? "4 3" : undefined} />
                      <text x={(s.x + t.x) / 2} y={(s.y + t.y) / 2 - 4} fontSize="8" fill="#4B5563" textAnchor="middle">{e.relation_type}</text>
                    </g>
                  );
                })}
                {nodes.map((n) => {
                  const p = coords.get(n.id);
                  if (!p) return null;
                  return (
                    <g key={n.id}>
                      <rect x={p.x - 68} y={p.y - 18} width="136" height="36" rx="6" fill="#FFFFFF" stroke="#0B1F3A" strokeWidth="1.5" />
                      <text x={p.x} y={p.y - 3} fontSize="8" fontWeight="700" fill="#B47B1A" textAnchor="middle">{n.kind}</text>
                      <text x={p.x} y={p.y + 10} fontSize="9" fill="#111827" textAnchor="middle">{n.label.length > 22 ? `${n.label.slice(0, 20)}…` : n.label}</text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
          <div className="space-y-2">
            {nodes.map((n) => (
              <div key={n.id} className="rounded-[6px] border border-[#EDEAE0] p-2.5 text-[12px] flex flex-wrap justify-between gap-2">
                <div><strong className="font-mono text-[#0B1F3A]">{n.kind}:</strong> {n.label} <span className="text-[#4B5563]">({n.provenance})</span></div>
                <StatusBadge label={n.epistemic_tag} tone={TAG_TONE[n.epistemic_tag] || "neutral"} />
              </div>
            ))}
          </div>
        </Panel>
      )}

      {tab === "money" && imap && (
        <Panel title="View C — Financial Flow / Money Trail" subtitle="Exact Decimal reconciliation engine (complaint == traced + untraced + in_transit)">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3 text-center">
            <div className="rounded-[6px] border border-[#EDEAE0] bg-[#FAF9F5] p-3"><div className="font-bold text-[#0B1F3A] tabular-nums">₹{imap.views.money_trail.complaint_amount}</div><div className="text-[11px] text-[#4B5563]">Complaint</div></div>
            <div className="rounded-[6px] border border-[#EDEAE0] bg-[#FAF9F5] p-3"><div className="font-bold text-[#166534] tabular-nums">₹{imap.views.money_trail.traced_amount}</div><div className="text-[11px] text-[#4B5563]">Traced</div></div>
            <div className="rounded-[6px] border border-[#EDEAE0] bg-[#FAF9F5] p-3"><div className="font-bold text-[#854D0E] tabular-nums">₹{imap.views.money_trail.in_transit_amount}</div><div className="text-[11px] text-[#4B5563]">In Transit</div></div>
            <div className="rounded-[6px] border border-[#EDEAE0] bg-[#FAF9F5] p-3"><div className="font-bold text-[#9B1C1C] tabular-nums">₹{imap.views.money_trail.untraced_amount}</div><div className="text-[11px] text-[#4B5563]">Untraced</div></div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge label={imap.views.money_trail.reconciled ? "RECONCILED_EXACT" : "MISMATCH"} tone={imap.views.money_trail.reconciled ? "ok" : "critical"} />
              <span className="text-[#4B5563]">{imap.views.money_trail.data_note}</span>
            </div>
            <Link
              to={`/financial?case_id=${encodeURIComponent(selectedCase)}`}
              className="inline-flex items-center gap-1 rounded-[6px] bg-[#0B1F3A] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#132F55]"
            >
              Open L0→L4 Trail Layers →
            </Link>
          </div>
        </Panel>
      )}

      {tab === "infra" && imap && (
        <Panel title="View D — Digital Infrastructure & Location" subtitle="Offline-safe · External map tiles disabled (NC-2)">
          <div className="mb-3"><StatusBadge label={imap.views.infra_location.external_map_tiles} tone="info" /></div>
          <div className="space-y-2">
            {imap.views.infra_location.items.map((it, i) => (
              <div key={i} className="rounded-[6px] border border-[#EDEAE0] p-2.5 flex flex-wrap justify-between gap-2 text-[12px]">
                <div><strong className="font-mono">{it.kind}:</strong> {it.value}</div>
                <div className="flex gap-1.5">
                  <StatusBadge label={it.epistemic_tag} tone={TAG_TONE[it.epistemic_tag] || "neutral"} />
                  <StatusBadge label={it.geo_status} tone="warn" />
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {tab === "matrix" && imap && (
        <div className="space-y-4">
          <Panel
            title="View E — Offence & Investigation Matrix"
            subtitle={imap.views.offence_matrix.ai_note}
            action={<StatusBadge label={imap.views.offence_matrix.status} tone="warn" />}
          >
            <div className="flex flex-wrap gap-1.5 mb-3">
              {Object.entries(imap.views.offence_matrix.epistemic_counts).map(([k, v]) => (
                <StatusBadge key={k} label={`${k}: ${v}`} tone={TAG_TONE[k] || "neutral"} />
              ))}
            </div>
            <div className="space-y-2">
              {imap.views.offence_matrix.claims.map((cl) => (
                <div key={cl.claim_id} className="rounded-[6px] border border-[#EDEAE0] p-2.5 text-[12px]">
                  <div className="flex flex-wrap justify-between gap-1.5 mb-1">
                    <StatusBadge label={cl.epistemic_tag} tone={TAG_TONE[cl.epistemic_tag] || "neutral"} />
                    <span className="text-[11px] text-[#4B5563]">Source: {cl.source_provenance}</span>
                  </div>
                  <p className="text-[#111827]">{cl.statement}</p>
                </div>
              ))}
            </div>
            {["INVESTIGATING_OFFICER", "PATROL_ANALYST", "SUPERVISOR", "LEGAL_CELL"].includes(user?.role || "") && (
              <form onSubmit={handleAddClaim} className="mt-3 pt-3 border-t border-[#EDEAE0] grid grid-cols-1 sm:grid-cols-4 gap-2">
                <select value={claimTag} onChange={(e) => setClaimTag(e.target.value)} className="min-h-[40px] rounded-[6px] border border-[#DDD9CE] px-2 text-[13px] bg-white">
                  {["OBSERVED", "ALLEGED", "INFERRED", "CONTRADICTED", "VERIFIED", "UNKNOWN"].map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <input value={claimStmt} onChange={(e) => setClaimStmt(e.target.value)} placeholder="Finding statement" className="min-h-[40px] rounded-[6px] border border-[#DDD9CE] px-3 text-[13px]" required />
                <input value={claimProv} onChange={(e) => setClaimProv(e.target.value)} placeholder="Mandatory source provenance" className="min-h-[40px] rounded-[6px] border border-[#DDD9CE] px-3 text-[13px]" required />
                <Button type="submit" size="sm"><Plus className="w-4 h-4" aria-hidden="true" /> Record Finding</Button>
              </form>
            )}
          </Panel>

          <Panel title="Missing-Information Tracker & Requisition Drafts">
            <div className="space-y-2">
              {imap.views.offence_matrix.missing_info.map((g) => (
                <div key={g.gap_id} className="rounded-[6px] border border-[#EDEAE0] p-3 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap gap-1.5 items-center">
                        <span className="font-mono text-[12px] font-bold text-[#0B1F3A]">{g.gap_type}</span>
                        <StatusBadge label={g.severity} tone={g.severity === "HIGH" ? "critical" : "warn"} />
                        <StatusBadge label={g.status} />
                      </div>
                      <p className="text-[12px] text-[#111827] mt-1">{g.description}</p>
                    </div>
                    {g.status === "OPEN" && (
                      <Button size="sm" variant="secondary" onClick={() => handleDraftRequest(g.gap_id)}>Draft Request</Button>
                    )}
                  </div>
                  {g.draft_request_text && (
                    <pre className="text-[11px] bg-[#FAF9F5] border border-[#DDD9CE] rounded p-2 whitespace-pre-wrap text-[#111827]">{g.draft_request_text}</pre>
                  )}
                </div>
              ))}
            </div>
            {["INVESTIGATING_OFFICER", "PATROL_ANALYST", "SUPERVISOR", "LEGAL_CELL"].includes(user?.role || "") && (
              <form onSubmit={handleAddGap} className="mt-3 pt-3 border-t border-[#EDEAE0] grid grid-cols-1 sm:grid-cols-4 gap-2">
                <select value={gapType} onChange={(e) => setGapType(e.target.value)} className="min-h-[40px] rounded-[6px] border border-[#DDD9CE] px-2 text-[13px] bg-white">
                  {["BANK_KYC", "CDR_IPDR", "DEVICE_IMAGE", "PAYMENT_REF", "WITNESS_STMT", "LEGAL_OPINION", "PLATFORM_LOG"].map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <input value={gapDesc} onChange={(e) => setGapDesc(e.target.value)} placeholder="Describe missing evidence/info" className="min-h-[40px] rounded-[6px] border border-[#DDD9CE] px-3 text-[13px] sm:col-span-2" required />
                <Button type="submit" size="sm"><Plus className="w-4 h-4" aria-hidden="true" /> Add Gap</Button>
              </form>
            )}
          </Panel>

          <Panel title="Controlled Cross-Module Metadata References (§33.2)" subtitle="IDs & pointers only — zero raw P2 evidence pooled">
            <div className="space-y-1.5">
              {imap.views.offence_matrix.cross_module_refs.map((x) => (
                <div key={x.link_id} className="text-[12px] flex flex-wrap items-center gap-2 border border-[#EDEAE0] rounded p-2">
                  <ShieldCheck className="w-4 h-4 text-[#0B1F3A] shrink-0" aria-hidden="true" />
                  <StatusBadge label={x.source_module} tone="info" />
                  <span className="font-mono font-semibold text-[#0B1F3A]">{x.external_ref_id}</span>
                  <span className="text-[#4B5563]">{x.metadata_note}</span>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      )}

      {tab === "custody" && selectedCase && (
        <CustodyPanel
          caseId={selectedCase}
          canEdit={["INVESTIGATING_OFFICER", "SUPERVISOR"].includes(user?.role || "")}
        />
      )}

      {tab === "kb" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {kb.map((r) => (
            <Panel
              key={r.ref_id}
              title={r.title}
              subtitle={`${r.issuing_authority} · ${r.version_tag}`}
              action={<StatusBadge label={r.verification_status} tone="warn" />}
            >
              <div className="flex flex-wrap gap-1.5 mb-2">
                <StatusBadge label={r.category} tone="info" />
                <StatusBadge label={r.state_scope} tone="neutral" />
              </div>
              <p className="text-[12px] text-[#4B5563]">{r.summary}</p>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}
