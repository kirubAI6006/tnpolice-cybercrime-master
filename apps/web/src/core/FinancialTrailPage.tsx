import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { AlertTriangle, ArrowRight, Building, GitBranch, IndianRupee, Scale, ShieldAlert } from "lucide-react";
import { apiFetch } from "../lib/api";
import { Button, PageGuide, Panel, StatusBadge, TermHint } from "../components/ui/Primitives";
import { TrailActionsBar } from "./TrailActionsBar";
import { HoldRecoveryWorkspace } from "./HoldRecoveryWorkspace";
import { MoneyTrailIntelPanels } from "./MoneyTrailIntelPanels";

interface CommonCase {
  case_id: string;
  case_ref: string;
  station_id: string;
}

interface TrailNode {
  id: string;
  label: string;
  layer: number;
  node_kind: string;
  hold_status: string;
  bank_name: string;
  mule_indicator_note: string;
  in_flow: string;
  out_flow: string;
  retained: string;
  is_origin: boolean;
  is_split: boolean;
  is_merge: boolean;
  is_exit_terminal: boolean;
  competing_victims: string[];
}

interface TrailEdge {
  edge_id: string;
  source: string;
  target: string;
  layer: number;
  amount: string;
  fee_amount: string;
  channel: string;
  utr_rrn: string;
  tx_timestamp: string;
  leg_status: string;
  is_reversal: boolean;
  is_cycle: boolean;
  victim_ref: string;
  evidence_source: string;
}

interface TrailPath {
  path_id: string;
  origin: string;
  destination: string;
  hop_count: number;
  terminal_amount: string;
  heading_status: string;
  node_sequence: string[];
  hops: { from: string; to: string; amount: string; channel: string; utr_rrn: string; leg_status: string; layer: number }[];
}

interface TrailData {
  case_ref: string;
  station_id: string;
  max_layer: number;
  layers: number[];
  origin_ids: string[];
  terminal_ids: string[];
  nodes: TrailNode[];
  edges: TrailEdge[];
  cycles: { edge_id: string; from: string; to: string; amount: string }[];
  paths: TrailPath[];
  heading_summary: {
    stopped_frozen_or_seized: number;
    held_awaiting_confirmation: number;
    crypto_offramp_risk: number;
    atm_cashout_risk: number;
    still_moving_untraced: number;
    cycles_detected: number;
    splits_detected: number;
    merges_detected: number;
  };
  note: string;
}

interface FinData {
  case_ref: string;
  station_id: string;
  cfcfrms_api_status: string;
  reconciliation: {
    layer1_reported: string;
    held: string;
    seized: string;
    reversed_or_refunded: string;
    untraced: string;
    fees: string;
    unexplained_delta: string;
    balanced: boolean;
  };
  competing_claims: { account: string; victims: string[]; note: string }[];
  unresolved_gaps: string[];
  transactions: {
    tx_id: string;
    victim_ref: string;
    layer_no: number;
    amount: string;
    channel: string;
    utr_rrn: string;
    source_identifier: string;
    dest_identifier: string;
    leg_status: string;
    is_reversal: boolean;
    evidence_source: string;
  }[];
  account_statuses: { acct_id: string; identifier: string; bank_name: string; status: string; mule_indicator_note: string }[];
  bank_requests: { req_id: string; institution_name: string; statutory_basis: string; cfcfrms_ref: string | null; ack_status: string; deadline_at: string | null }[];
  grievances: { grievance_id: string; account_identifier: string; stage: string; applicant_note: string; restoration_amount: string; auto_allocated: boolean }[];
}

const LAYER_LABELS: Record<number, string> = {
  0: "STEP 0 · VICTIM",
  1: "STEP 1 · FIRST ACCOUNT",
  2: "STEP 2 · SPLIT / HOLD",
  3: "STEP 3 · COMBINED",
  4: "STEP 4 · CASH / EXIT",
  5: "STEP 5 · FURTHER",
  6: "STEP 6 · FINAL",
};

function statusStroke(status: string, isCycle: boolean, isRev: boolean): string {
  if (isRev) return "#16A34A";
  if (isCycle) return "#DC2626";
  if (status === "SEIZED" || status === "DEBIT_FREEZE" || status === "SEIZURE_ORDER") return "#16A34A";
  if (status === "HELD" || status.includes("HOLD")) return "#D97706";
  return "#DC2626";
}

function headingTone(h: string): "ok" | "warn" | "critical" {
  if (h === "STOPPED_FROZEN_OR_SEIZED") return "ok";
  if (h === "HELD_AWAITING_CONFIRMATION") return "warn";
  return "critical";
}

export function FinancialTrailPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlCaseId = searchParams.get("case_id") || "";
  const [cases, setCases] = useState<CommonCase[]>([]);
  const [caseId, setCaseId] = useState(urlCaseId);
  const [fin, setFin] = useState<FinData | null>(null);
  const [trail, setTrail] = useState<TrailData | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [pathFilter, setPathFilter] = useState<"ALL" | "RISK" | "HELD" | "STOPPED">("ALL");
  const [refreshTick, setRefreshTick] = useState(0);
  const [err, setErr] = useState("");

  useEffect(() => {
    apiFetch<{ cases: CommonCase[] }>("/api/core/common-cases")
      .then((r) => {
        const list = r.cases || [];
        setCases(list);
        if (list.length) {
          const fromUrl = urlCaseId && list.find((x) => x.case_id === urlCaseId);
          const seeded = fromUrl || list.find((x) => x.case_ref === "TN-SYN-CHN-2026-0001") || list[0];
          setCaseId(seeded.case_id);
        }
      })
      .catch((ex: any) => setErr(ex?.message || "Cannot load cases"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!caseId) return;
    setErr("");
    setSelectedNodeId(null);
    if (searchParams.get("case_id") !== caseId) {
      setSearchParams({ case_id: caseId }, { replace: true });
    }
    Promise.all([
      apiFetch<FinData>(`/api/core/common-cases/${caseId}/financial`),
      apiFetch<TrailData>(`/api/core/common-cases/${caseId}/trail-layers`),
    ])
      .then(([f, tr]) => {
        setFin(f);
        setTrail(tr);
      })
      .catch((ex: any) => {
        setFin(null);
        setTrail(null);
        setErr(ex?.message || "Financial trail restricted");
      });
  }, [caseId, refreshTick]);

  // Compute full upstream origin + downstream heading sets when a node is clicked
  const traceSets = useMemo(() => {
    const activeNodes = new Set<string>();
    const activeEdges = new Set<string>();
    if (!trail || !selectedNodeId) return { activeNodes, activeEdges };
    activeNodes.add(selectedNodeId);
    // BFS upstream (where it started)
    const upQ = [selectedNodeId];
    const upSeen = new Set<string>([selectedNodeId]);
    while (upQ.length) {
      const cur = upQ.shift()!;
      for (const e of trail.edges) {
        if (e.target === cur && !e.is_reversal) {
          activeEdges.add(e.edge_id);
          if (!upSeen.has(e.source)) {
            upSeen.add(e.source);
            activeNodes.add(e.source);
            upQ.push(e.source);
          }
        }
      }
    }
    // BFS downstream (where it is heading)
    const dnQ = [selectedNodeId];
    const dnSeen = new Set<string>([selectedNodeId]);
    while (dnQ.length) {
      const cur = dnQ.shift()!;
      for (const e of trail.edges) {
        if (e.source === cur && !e.is_reversal) {
          activeEdges.add(e.edge_id);
          if (!dnSeen.has(e.target)) {
            dnSeen.add(e.target);
            activeNodes.add(e.target);
            dnQ.push(e.target);
          }
        }
      }
    }
    return { activeNodes, activeEdges };
  }, [trail, selectedNodeId]);

  // Compute swimlane SVG layout positions per layer
  const layout = useMemo(() => {
    if (!trail) return { w: 920, h: 360, pos: new Map<string, { x: number; y: number }>() };
    const cols = Math.max(trail.layers.length, 1);
    const colW = 200;
    const w = Math.max(920, cols * colW + 40);
    const grouped = new Map<number, TrailNode[]>();
    for (const n of trail.nodes) {
      const arr = grouped.get(n.layer) || [];
      arr.push(n);
      grouped.set(n.layer, arr);
    }
    const maxRows = Math.max(...Array.from(grouped.values()).map((a) => a.length), 1);
    const h = Math.max(320, maxRows * 96 + 90);
    const pos = new Map<string, { x: number; y: number }>();
    for (const lyr of trail.layers) {
      const items = grouped.get(lyr) || [];
      const cx = 110 + lyr * colW;
      const gap = (h - 70) / Math.max(items.length, 1);
      items.forEach((n, i) => {
        pos.set(n.id, { x: cx, y: 68 + gap * i + gap / 2 - 20 });
      });
    }
    return { w, h, pos };
  }, [trail]);

  const selectedNode = trail?.nodes.find((n) => n.id === selectedNodeId) || null;
  const filteredPaths = (trail?.paths || []).filter((p) => {
    if (pathFilter === "ALL") return true;
    if (pathFilter === "RISK") return p.heading_status.includes("EXIT_") || p.heading_status === "STILL_MOVING_UNTRACED";
    if (pathFilter === "HELD") return p.heading_status === "HELD_AWAITING_CONFIRMATION";
    return p.heading_status === "STOPPED_FROZEN_OR_SEIZED";
  });

  const rec = fin?.reconciliation;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-[22px] sm:text-[24px] font-bold text-[#0B1F3A] tracking-tight">Trace Stolen Money (Step-by-Step)</h1>
          <p className="text-[13px] text-[#4B5563] mt-0.5">
            Follow victim funds from the first payment through every <TermHint term="UPI / VPA" meaning="Unified Payments Interface handle (e.g. name@okbank) used to transfer money." />, bank account, ATM, or <TermHint term="VDA / Crypto" meaning="Virtual Digital Asset or cryptocurrency wallet transfer." /> exit.
          </p>
        </div>
        {cases.length > 0 && (
          <select
            aria-label="Select case"
            value={caseId}
            onChange={(e) => setCaseId(e.target.value)}
            className="min-h-[40px] rounded-[6px] border border-[#DDD9CE] bg-white px-3 text-[13px] font-semibold text-[#0B1F3A]"
          >
            {cases.map((c) => <option key={c.case_id} value={c.case_id}>{c.case_ref} · {c.station_id}</option>)}
          </select>
        )}
      </div>

      <PageGuide
        title="How to read this screen"
        summary="Tap any account box in the diagram below to highlight where that money came from and where it went. Reported victim loss is counted once (no double counting). This tool helps draft bank requests — it never freezes accounts automatically."
      />

      {err && <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] text-[#9B1C1C] px-3 py-2 text-[13px]" role="alert">{err}</div>}
      {caseId && <TrailActionsBar caseId={caseId} onUpdated={() => setRefreshTick((n) => n + 1)} />}

      {/* Hero: Interactive Multi-Layer Trail Graph */}
      {trail && (
        <Panel
          title="Interactive Layer-by-Layer Crime Trail (Click any node to trace Origin → Destination)"
          subtitle={trail.note}
          action={
            selectedNodeId ? (
              <Button size="sm" variant="secondary" onClick={() => setSelectedNodeId(null)}>Clear Trace Highlight</Button>
            ) : (
              <StatusBadge label={`MAX LAYER: L${trail.max_layer}`} tone="info" />
            )
          }
        >
          {/* Heading Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 mb-3 text-center">
            <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-2">
              <div className="text-[18px] font-bold text-[#9B1C1C] tabular-nums">{trail.heading_summary.crypto_offramp_risk}</div>
              <div className="text-[10px] font-bold uppercase text-[#9B1C1C]">Crypto Off-Ramp</div>
            </div>
            <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-2">
              <div className="text-[18px] font-bold text-[#9B1C1C] tabular-nums">{trail.heading_summary.atm_cashout_risk}</div>
              <div className="text-[10px] font-bold uppercase text-[#9B1C1C]">ATM Cash-Out</div>
            </div>
            <div className="rounded-[6px] border border-[#FDE68A] bg-[#FEFCE8] p-2">
              <div className="text-[18px] font-bold text-[#854D0E] tabular-nums">{trail.heading_summary.held_awaiting_confirmation}</div>
              <div className="text-[10px] font-bold uppercase text-[#854D0E]">Held / Escrow</div>
            </div>
            <div className="rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] p-2">
              <div className="text-[18px] font-bold text-[#166534] tabular-nums">{trail.heading_summary.stopped_frozen_or_seized}</div>
              <div className="text-[10px] font-bold uppercase text-[#166534]">Frozen / Seized</div>
            </div>
            <div className="rounded-[6px] border border-[#DDD9CE] bg-[#FAF9F5] p-2">
              <div className="text-[18px] font-bold text-[#0B1F3A] tabular-nums">{trail.heading_summary.splits_detected} / {trail.heading_summary.merges_detected}</div>
              <div className="text-[10px] font-bold uppercase text-[#4B5563]">Splits / Merges</div>
            </div>
            <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-2">
              <div className="text-[18px] font-bold text-[#9B1C1C] tabular-nums">{trail.heading_summary.cycles_detected}</div>
              <div className="text-[10px] font-bold uppercase text-[#9B1C1C]">Cycle Loops</div>
            </div>
          </div>

          {/* Inline SVG Swimlane Layer Graph */}
          <div className="overflow-x-auto border border-[#DDD9CE] rounded-[8px] bg-[#FAF9F5]">
            <svg viewBox={`0 0 ${layout.w} ${layout.h}`} className="w-full min-w-[780px] block" role="img" aria-label="Multi-layer origin to destination trail graph">
              <defs>
                <marker id="arr-red" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto"><polygon points="0 0, 8 3, 0 6" fill="#DC2626" /></marker>
                <marker id="arr-amber" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto"><polygon points="0 0, 8 3, 0 6" fill="#D97706" /></marker>
                <marker id="arr-green" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto"><polygon points="0 0, 8 3, 0 6" fill="#16A34A" /></marker>
              </defs>

              {/* Layer Column Swimlanes */}
              {trail.layers.map((lyr) => {
                const x = 15 + lyr * 200;
                return (
                  <g key={`col-${lyr}`}>
                    <rect x={x} y={10} width={190} height={layout.h - 20} rx={6} fill={lyr % 2 === 0 ? "#FFFFFF" : "#F3F1EA"} stroke="#E5E1D6" />
                    <text x={x + 95} y={30} fontSize="10" fontWeight="700" fill="#0B1F3A" textAnchor="middle">
                      {LAYER_LABELS[lyr] || `L${lyr}`}
                    </text>
                  </g>
                );
              })}

              {/* Edges */}
              {trail.edges.map((e) => {
                const s = layout.pos.get(e.source);
                const t = layout.pos.get(e.target);
                if (!s || !t) return null;
                const dimmed = selectedNodeId !== null && !traceSets.activeEdges.has(e.edge_id);
                const stroke = statusStroke(e.leg_status, e.is_cycle, e.is_reversal);
                const marker = stroke === "#16A34A" ? "url(#arr-green)" : stroke === "#D97706" ? "url(#arr-amber)" : "url(#arr-red)";
                const x1 = s.x + 80;
                const y1 = s.y + 24;
                const x2 = t.x - 80;
                const y2 = t.y + 24;
                const dPath = e.is_cycle || e.is_reversal
                  ? `M ${s.x} ${s.y + 48} Q ${(s.x + t.x) / 2} ${layout.h - 8} ${t.x} ${t.y + 48}`
                  : `M ${x1} ${y1} C ${(x1 + x2) / 2} ${y1}, ${(x1 + x2) / 2} ${y2}, ${x2} ${y2}`;
                return (
                  <g key={e.edge_id} opacity={dimmed ? 0.16 : 0.95}>
                    <path
                      d={dPath}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={selectedNodeId && !dimmed ? 2.6 : 1.7}
                      strokeDasharray={e.is_cycle ? "5 4" : e.is_reversal ? "3 3" : undefined}
                      markerEnd={marker}
                    />
                    <text
                      x={(s.x + t.x) / 2}
                      y={e.is_cycle || e.is_reversal ? layout.h - 22 : (y1 + y2) / 2 - 4}
                      fontSize="8.5"
                      fontWeight="700"
                      fill={stroke}
                      textAnchor="middle"
                    >
                      ₹{Number(e.amount).toLocaleString("en-IN")}{e.is_cycle ? " (CYCLE)" : e.is_reversal ? " (REVERSAL)" : ""}
                    </text>
                  </g>
                );
              })}

              {/* Nodes */}
              {trail.nodes.map((n) => {
                const p = layout.pos.get(n.id);
                if (!p) return null;
                const dimmed = selectedNodeId !== null && !traceSets.activeNodes.has(n.id);
                const selected = selectedNodeId === n.id;
                const borderColor = selected
                  ? "#D4A23C"
                  : n.is_origin
                  ? "#0B1F3A"
                  : n.hold_status === "SEIZURE_ORDER" || n.hold_status === "DEBIT_FREEZE"
                  ? "#16A34A"
                  : n.hold_status.includes("HOLD")
                  ? "#D97706"
                  : n.is_exit_terminal
                  ? "#DC2626"
                  : "#0B1F3A";
                return (
                  <g
                    key={n.id}
                    opacity={dimmed ? 0.25 : 1}
                    style={{ cursor: "pointer" }}
                    onClick={() => setSelectedNodeId(selected ? null : n.id)}
                  >
                    <rect
                      x={p.x - 80}
                      y={p.y}
                      width={160}
                      height={48}
                      rx={6}
                      fill={selected ? "#FDF8EC" : "#FFFFFF"}
                      stroke={borderColor}
                      strokeWidth={selected ? 2.8 : 1.7}
                    />
                    <text x={p.x} y={p.y + 13} fontSize="7.5" fontWeight="700" fill={borderColor} textAnchor="middle">
                      {n.node_kind}{n.is_split ? " · SPLIT" : ""}{n.is_merge ? " · MERGE" : ""}
                    </text>
                    <text x={p.x} y={p.y + 27} fontSize="9" fontWeight="700" fill="#111827" textAnchor="middle">
                      {n.label.length > 22 ? `${n.label.slice(0, 20)}…` : n.label}
                    </text>
                    <text x={p.x} y={p.y + 40} fontSize="7.5" fill="#4B5563" textAnchor="middle">
                      In ₹{Number(n.in_flow).toLocaleString("en-IN")} · Out ₹{Number(n.out_flow).toLocaleString("en-IN")}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Selected Node Forensic Inspector */}
          {selectedNode && (
            <div className="mt-3 rounded-[6px] border border-[#D4A23C] bg-[#FDF8EC] p-3 text-[12px] space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono font-bold text-[#0B1F3A] text-[13px]">{selectedNode.label}</div>
                <div className="flex flex-wrap gap-1.5">
                  <StatusBadge label={`L${selectedNode.layer}`} tone="info" />
                  <StatusBadge label={selectedNode.node_kind} tone="neutral" />
                  <StatusBadge label={selectedNode.hold_status} tone={selectedNode.hold_status.includes("FREEZE") || selectedNode.hold_status.includes("SEIZURE") ? "ok" : selectedNode.hold_status.includes("HOLD") ? "warn" : "critical"} />
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>In-Flow: <strong>₹{selectedNode.in_flow}</strong></div>
                <div>Out-Flow: <strong>₹{selectedNode.out_flow}</strong></div>
                <div>Retained: <strong>₹{selectedNode.retained}</strong></div>
                <div>Bank/Entity: <strong>{selectedNode.bank_name || "—"}</strong></div>
              </div>
              <p className="text-[#4B5563]">{selectedNode.mule_indicator_note}</p>
            </div>
          )}

          {/* Legend */}
          <div className="mt-2.5 flex flex-wrap gap-3 text-[11px] text-[#4B5563]">
            <span className="inline-flex items-center gap-1"><span className="w-3 h-0.5 bg-[#DC2626] inline-block" /> Untraced / Exit / Cycle</span>
            <span className="inline-flex items-center gap-1"><span className="w-3 h-0.5 bg-[#D97706] inline-block" /> Held / Escrow</span>
            <span className="inline-flex items-center gap-1"><span className="w-3 h-0.5 bg-[#16A34A] inline-block" /> Seized / Debit Freeze / Reversal</span>
          </div>
        </Panel>
      )}

      {/* Enumerated Hop-by-Hop Paths: From Origin -> Where It Is Heading */}
      {trail && (
        <Panel
          title="Origin → Destination Path Tracker"
          subtitle="Complete enumerated crime routes showing every hop from L0 entry to final endpoint"
          action={
            <div className="flex flex-wrap gap-1">
              {(["ALL", "RISK", "HELD", "STOPPED"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setPathFilter(f)}
                  className={`min-h-[28px] px-2.5 rounded border text-[11px] font-bold ${
                    pathFilter === f ? "bg-[#0B1F3A] text-white border-[#0B1F3A]" : "bg-white text-[#0B1F3A] border-[#DDD9CE]"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          }
        >
          <div className="space-y-2.5">
            {filteredPaths.map((p) => (
              <div key={p.path_id} className="rounded-[6px] border border-[#DDD9CE] bg-white p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                    <span className="font-mono font-bold text-[#0B1F3A] flex items-center gap-1">
                      <GitBranch className="w-3.5 h-3.5 text-[#B47B1A]" aria-hidden="true" /> {p.path_id}
                    </span>
                    <StatusBadge label={`${p.hop_count} HOPS`} tone="info" />
                    <StatusBadge label={`₹${p.terminal_amount}`} tone="neutral" />
                  </div>
                  <StatusBadge label={p.heading_status} tone={headingTone(p.heading_status)} />
                </div>
                <div className="flex flex-wrap items-center gap-1 text-[11px] font-mono">
                  {p.node_sequence.map((nid, idx) => (
                    <React.Fragment key={`${p.path_id}-${idx}`}>
                      <button
                        type="button"
                        onClick={() => setSelectedNodeId(nid)}
                        className="px-2 py-0.5 rounded border border-[#DDD9CE] bg-[#FAF9F5] hover:bg-[#E6ECF4] text-[#0B1F3A]"
                      >
                        L{idx}: {nid}
                      </button>
                      {idx < p.node_sequence.length - 1 && <ArrowRight className="w-3 h-3 text-[#4B5563]" aria-hidden="true" />}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {/* Existing Exact Reconciliation Ledger & Tables */}
      {fin && rec && (
        <>
          <div className="flex flex-wrap gap-2">
            <StatusBadge label={rec.balanced ? "RECONCILED_EXACT" : "DELTA_MISMATCH"} tone={rec.balanced ? "ok" : "critical"} />
            <StatusBadge label={fin.cfcfrms_api_status} tone="warn" />
            {fin.competing_claims.length > 0 && <StatusBadge label={`COMPETING CLAIMS: ${fin.competing_claims.length}`} tone="critical" />}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-center">
            <div className="bg-white border border-[#DDD9CE] border-t-[3px] border-t-[#0B1F3A] rounded-[8px] p-3">
              <div className="text-[11px] text-[#4B5563] uppercase">Layer-1 Reported</div>
              <div className="text-[18px] font-bold text-[#0B1F3A] tabular-nums">₹{rec.layer1_reported}</div>
            </div>
            <div className="bg-white border border-[#DDD9CE] border-t-[3px] border-t-[#D97706] rounded-[8px] p-3">
              <div className="text-[11px] text-[#4B5563] uppercase">Held</div>
              <div className="text-[18px] font-bold text-[#854D0E] tabular-nums">₹{rec.held}</div>
            </div>
            <div className="bg-white border border-[#DDD9CE] border-t-[3px] border-t-[#16A34A] rounded-[8px] p-3">
              <div className="text-[11px] text-[#4B5563] uppercase">Seized</div>
              <div className="text-[18px] font-bold text-[#166534] tabular-nums">₹{rec.seized}</div>
            </div>
            <div className="bg-white border border-[#DDD9CE] border-t-[3px] border-t-[#16A34A] rounded-[8px] p-3">
              <div className="text-[11px] text-[#4B5563] uppercase">Reversed/Refund</div>
              <div className="text-[18px] font-bold text-[#166534] tabular-nums">₹{rec.reversed_or_refunded}</div>
            </div>
            <div className="bg-white border border-[#DDD9CE] border-t-[3px] border-t-[#DC2626] rounded-[8px] p-3">
              <div className="text-[11px] text-[#4B5563] uppercase">Untraced</div>
              <div className="text-[18px] font-bold text-[#9B1C1C] tabular-nums">₹{rec.untraced}</div>
            </div>
            <div className="bg-white border border-[#DDD9CE] border-t-[3px] border-t-[#0B1F3A] rounded-[8px] p-3">
              <div className="text-[11px] text-[#4B5563] uppercase">Unexplained Δ</div>
              <div className={`text-[18px] font-bold tabular-nums ${rec.balanced ? "text-[#166534]" : "text-[#9B1C1C]"}`}>₹{rec.unexplained_delta}</div>
            </div>
          </div>

          {fin.competing_claims.length > 0 && (
            <Panel className="bg-[#FEF2F2] border-[#FECACA]">
              <div className="flex items-start gap-2 text-[13px] text-[#9B1C1C]">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <strong>Competing Multi-Victim Claims Detected (FR-FIN-11):</strong>
                  {fin.competing_claims.map((cc) => (
                    <div key={cc.account} className="mt-1">
                      Account <code className="font-mono font-bold">{cc.account}</code> claimed by <strong>{cc.victims.join(", ")}</strong> — {cc.note}
                    </div>
                  ))}
                </div>
              </div>
            </Panel>
          )}

          <Panel title="All Recorded Transaction Legs (FR-FIN-01..03)" subtitle="Every edge tied to a source record & UTR/RRN">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[#DDD9CE] bg-[#FAF9F5] text-[11px] uppercase text-[#4B5563]">
                    <th className="py-2 px-3">Layer / Victim</th>
                    <th className="py-2 px-3">Source → Destination</th>
                    <th className="py-2 px-3">Amount</th>
                    <th className="py-2 px-3">Channel / UTR</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3">Provenance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDEAE0]">
                  {fin.transactions.map((t) => (
                    <tr key={t.tx_id}>
                      <td className="py-2 px-3 font-mono text-[12px]">L{t.layer_no} · {t.victim_ref}</td>
                      <td className="py-2 px-3 font-mono text-[12px]">{t.source_identifier} → {t.dest_identifier}</td>
                      <td className="py-2 px-3 font-bold tabular-nums">₹{t.amount}</td>
                      <td className="py-2 px-3 text-[12px]">{t.channel} · {t.utr_rrn}</td>
                      <td className="py-2 px-3">
                        <StatusBadge
                          label={t.is_reversal ? "REVERSED" : t.leg_status}
                          tone={t.leg_status === "SEIZED" || t.is_reversal ? "ok" : t.leg_status === "HELD" ? "warn" : "critical"}
                        />
                      </td>
                      <td className="py-2 px-3 text-[11px] text-[#4B5563]">{t.evidence_source}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Panel title="Account Hold / Freeze / Seizure Status (FR-FIN-05/09)" subtitle="Mule flags are indicators only — never guilt conclusions">
              <div className="space-y-2">
                {fin.account_statuses.map((a) => (
                  <div key={a.acct_id} className="rounded-[6px] border border-[#EDEAE0] p-3 text-[12px] space-y-1">
                    <div className="flex flex-wrap justify-between gap-2 items-center">
                      <span className="font-mono font-bold text-[#0B1F3A] flex items-center gap-1"><IndianRupee className="w-3.5 h-3.5" aria-hidden="true" /> {a.identifier}</span>
                      <StatusBadge label={a.status} tone={a.status.includes("FREEZE") || a.status.includes("SEIZURE") ? "critical" : a.status.includes("HOLD") ? "warn" : "info"} />
                    </div>
                    <p className="text-[#4B5563]">{a.mule_indicator_note}</p>
                  </div>
                ))}
              </div>
            </Panel>

            <Panel title="Bank Requests & Manual CFCFRMS Refs (FR-FIN-06/07)">
              <div className="space-y-2">
                {fin.bank_requests.map((r) => (
                  <div key={r.req_id} className="rounded-[6px] border border-[#EDEAE0] p-3 text-[12px] space-y-1">
                    <div className="flex flex-wrap justify-between gap-2 items-center">
                      <span className="font-bold text-[#0B1F3A] flex items-center gap-1"><Building className="w-3.5 h-3.5" aria-hidden="true" /> {r.institution_name}</span>
                      <StatusBadge label={r.ack_status} tone={r.ack_status === "ACKNOWLEDGED" ? "ok" : "warn"} />
                    </div>
                    <div className="text-[#4B5563]">{r.statutory_basis} · Ref: <code className="font-mono">{r.cfcfrms_ref || "NONE"}</code></div>
                  </div>
                ))}
              </div>
            </Panel>
          </div>

          <Panel title="Grievance, Proportionality & Restoration Workflow (FR-FIN-08/11)" subtitle="Zero automatic allocation of held funds">
            <div className="space-y-2">
              {fin.grievances.map((g) => (
                <div key={g.grievance_id} className="rounded-[6px] border border-[#EDEAE0] p-3 text-[12px] space-y-1">
                  <div className="flex flex-wrap justify-between gap-2 items-center">
                    <span className="font-mono font-bold text-[#0B1F3A] flex items-center gap-1"><Scale className="w-3.5 h-3.5" aria-hidden="true" /> {g.account_identifier}</span>
                    <div className="flex gap-1.5">
                      <StatusBadge label={g.stage} tone="warn" />
                      <StatusBadge label={g.auto_allocated ? "AUTO" : "NO_AUTO_ALLOC"} tone="ok" />
                    </div>
                  </div>
                  <p className="text-[#111827]">{g.applicant_note}</p>
                </div>
              ))}
            </div>
            {fin.unresolved_gaps.length > 0 && (
              <div className="mt-3 rounded-[6px] border border-[#FDE68A] bg-[#FEFCE8] p-2.5 text-[12px] text-[#854D0E] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div><strong>Unresolved Gaps:</strong> {fin.unresolved_gaps.join(" · ")}</div>
              </div>
            )}
          </Panel>
          <HoldRecoveryWorkspace caseId={caseId} onRefreshParent={() => setRefreshTick((n) => n + 1)} />
          <MoneyTrailIntelPanels caseId={caseId} />
        </>
      )}
    </div>
  );
}
