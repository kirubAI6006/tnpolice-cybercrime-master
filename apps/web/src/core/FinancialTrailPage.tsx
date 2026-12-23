import React, { useEffect, useState } from "react";
import { AlertTriangle, Building, IndianRupee, Scale, ShieldAlert } from "lucide-react";
import { apiFetch } from "../lib/api";
import { Button, Panel, StatusBadge } from "../components/ui/Primitives";

interface CommonCase {
  case_id: string;
  case_ref: string;
  station_id: string;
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

export function FinancialTrailPage() {
  const [cases, setCases] = useState<CommonCase[]>([]);
  const [caseId, setCaseId] = useState("");
  const [fin, setFin] = useState<FinData | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    apiFetch<{ cases: CommonCase[] }>("/api/core/common-cases")
      .then((r) => {
        const list = r.cases || [];
        setCases(list);
        if (list.length) setCaseId(list[0].case_id);
      })
      .catch((ex: any) => setErr(ex?.message || "Cannot load cases"));
  }, []);

  useEffect(() => {
    if (!caseId) return;
    setErr("");
    apiFetch<FinData>(`/api/core/common-cases/${caseId}/financial`)
      .then(setFin)
      .catch((ex: any) => {
        setFin(null);
        setErr(ex?.message || "Financial trail restricted");
      });
  }, [caseId]);

  const rec = fin?.reconciliation;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-[20px] font-bold text-[#0B1F3A]">Financial Investigation & Fund-Flow (FR-FIN-01..12)</h1>
          <p className="text-[13px] text-[#4B5563]">
            Exact Decimal Reconciliation · Hold / Freeze / Seizure Lifecycle · Multi-Victim Competing Claims · Grievance & Restoration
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

      {err && <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] text-[#9B1C1C] px-3 py-2 text-[13px]" role="alert">{err}</div>}

      {fin && rec && (
        <>
          <div className="flex flex-wrap gap-2">
            <StatusBadge label={rec.balanced ? "RECONCILED_EXACT" : "DELTA_MISMATCH"} tone={rec.balanced ? "ok" : "critical"} />
            <StatusBadge label={fin.cfcfrms_api_status} tone="warn" />
            {fin.competing_claims.length > 0 && <StatusBadge label={`COMPETING CLAIMS: ${fin.competing_claims.length}`} tone="critical" />}
          </div>

          {/* Exact Reconciliation Ledger Cards */}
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

          {/* Transactions Table */}
          <Panel title="Transaction Legs (FR-FIN-01..03)" subtitle="Splits, reversals & multi-layer hops with source provenance">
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
        </>
      )}

      {!fin && !err && (
        <Panel title="Financial Trail Scope">
          <Button size="sm" variant="secondary" onClick={() => window.location.reload()}>Reload</Button>
        </Panel>
      )}
    </div>
  );
}
