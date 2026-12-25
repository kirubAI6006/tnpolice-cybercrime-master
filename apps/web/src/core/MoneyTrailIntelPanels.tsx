import React, { useEffect, useState } from "react";
import { Link } from "react-router";
import { Activity, Bot, Building2, CircleHelp, Download, FileText, MapPin, Phone, ShieldAlert, Wallet } from "lucide-react";
import { apiDownload, apiFetch } from "../lib/api";
import { Button, Panel, StatusBadge } from "../components/ui/Primitives";

type IntelTab = "calc" | "bank" | "telecom" | "crypto" | "alerts" | "geo" | "ai" | "report21";

export function MoneyTrailIntelPanels({ caseId }: { caseId: string }) {
  const [tab, setTab] = useState<IntelTab>("calc");
  const [calc, setCalc] = useState<any | null>(null);
  const [bank, setBank] = useState<any | null>(null);
  const [telecom, setTelecom] = useState<any | null>(null);
  const [crypto, setCrypto] = useState<any | null>(null);
  const [alerts, setAlerts] = useState<any | null>(null);
  const [geo, setGeo] = useState<any | null>(null);
  const [specialists, setSpecialists] = useState<any[]>([]);
  const [report21, setReport21] = useState<any | null>(null);
  const [aiQ, setAiQ] = useState("Which accounts have ATM withdrawals?");
  const [aiAns, setAiAns] = useState<any | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!caseId) return;
    apiFetch<any>(`/api/core/common-cases/${caseId}/financial/calculations`).then(setCalc).catch(() => {});
    apiFetch<any>(`/api/core/common-cases/${caseId}/bank-investigation`).then(setBank).catch(() => {});
    apiFetch<any>(`/api/core/common-cases/${caseId}/telecom`).then(setTelecom).catch(() => {});
    apiFetch<any>(`/api/core/common-cases/${caseId}/crypto-wallets`).then(setCrypto).catch(() => {});
    apiFetch<any>(`/api/core/common-cases/${caseId}/movement-alerts`).then(setAlerts).catch(() => {});
    apiFetch<any>(`/api/core/common-cases/${caseId}/geospatial`).then(setGeo).catch(() => {});
    apiFetch<any>("/api/core/ai/specialists").then((r) => setSpecialists(r.specialists || [])).catch(() => {});
    apiFetch<any>(`/api/core/common-cases/${caseId}/investigation-report`).then(setReport21).catch(() => {});
  }, [caseId]);

  const askAi = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    try {
      const r = await apiFetch<any>(`/api/core/common-cases/${caseId}/ai/correlate`, {
        method: "POST",
        body: JSON.stringify({ question: aiQ }),
      });
      setAiAns(r);
    } catch (ex: any) {
      setErr(ex?.message || "AI query failed");
    }
  };

  const ackAlert = async (alertId: string) => {
    await apiFetch(`/api/core/movement-alerts/${alertId}/ack`, { method: "POST" }).catch(() => {});
    setMsg("Movement alert acknowledged & audited.");
    apiFetch<any>(`/api/core/common-cases/${caseId}/movement-alerts`).then(setAlerts).catch(() => {});
  };

  const tabs: [IntelTab, string, React.ComponentType<{ className?: string }>, string, string][] = [
    ["calc", "Overview & Calc", Activity, "financial-trail", "#047857"],
    ["bank", "Banking & UPI", Building2, "bank-investigation", "#047857"],
    ["telecom", "Telecom (CDR/IPDR/CAF)", Phone, "telecom-investigation", "#0E7490"],
    ["crypto", "Crypto / VDA", Wallet, "crypto-investigation", "#6D28D9"],
    ["alerts", `Movement Alerts (${alerts?.alerts?.length || 0})`, ShieldAlert, "financial-trail", "#B45309"],
    ["geo", "Geospatial", MapPin, "telecom-investigation", "#0F766E"],
    ["ai", "10 AI Specialists", Bot, "ai-assistant", "#4F46E5"],
    ["report21", "21-Sec Report", FileText, "reports-court-preparation", "#334155"],
  ];

  const activeHelp = tabs.find((t) => t[0] === tab)?.[3] || "financial-trail";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="tab-strip" role="tablist" aria-label="Money Trail Category Navigation">
          {tabs.map(([id, lbl, Icon, _help, accent]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              type="button"
              onClick={() => setTab(id)}
              style={tab === id ? { borderBottomColor: accent, borderBottomWidth: 3 } : undefined}
              className={`min-h-[38px] px-3 rounded-[6px] text-[12px] font-semibold flex items-center gap-1.5 border whitespace-nowrap ${
                tab === id
                  ? "bg-[#0B1F3A] text-white border-[#0B1F3A]"
                  : "bg-white text-[#0B1F3A] border-[#D6D1C4] hover:border-[#0B1F3A]/40 hover:bg-[#FAF9F5]"
              }`}
            >
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: accent }} aria-hidden="true" />
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> {lbl}
            </button>
          ))}
        </div>
        <Link
          to={`/help?category=${activeHelp}`}
          className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#0B1F3A] hover:underline"
        >
          <CircleHelp className="w-4 h-4 text-[#9B1C1C]" aria-hidden="true" /> Contextual Tutorial
        </Link>
      </div>

      {msg && <div className="rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-[12px] text-[#166534]">{msg}</div>}
      {err && <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12px] text-[#9B1C1C]">{err}</div>}

      {tab === "calc" && calc && (
        <Panel title="Phase 1D — Deterministic Financial Breakdown (Zero Double Counting)" subtitle={calc.note}>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2 text-center text-[12px]">
            {[
              ["Reported Victim Loss", calc.metrics.reported_victim_loss, "text-[#9B1C1C]"],
              ["Gross Throughput (All Layers)", calc.metrics.gross_throughput_all_layers, "text-[#0B1F3A]"],
              ["Onward Transfers (L2+)", calc.metrics.total_onward_transfers, "text-[#0B1F3A]"],
              ["ATM Cash Withdrawals", calc.metrics.total_atm_withdrawals, "text-[#9B1C1C]"],
              ["VDA / Other Exits", calc.metrics.total_other_withdrawals_or_vda, "text-[#9B1C1C]"],
              ["Confirmed Hold", calc.metrics.confirmed_hold_amount, "text-[#854D0E]"],
              ["Confirmed Recovered", calc.metrics.confirmed_recovered_amount, "text-[#166534]"],
              ["Reversed / Refunded", calc.metrics.reversed_or_refunded_amount, "text-[#166534]"],
              ["Unresolved", calc.metrics.unresolved_amount, "text-[#854D0E]"],
            ].map(([lbl, val, cls]) => (
              <div key={String(lbl)} className="rounded-[6px] border border-[#EDEAE0] bg-[#FAF9F5] p-2.5">
                <div className={`text-[15px] font-bold tabular-nums ${cls}`}>₹{val}</div>
                <div className="text-[10px] text-[#4B5563] mt-0.5">{lbl}</div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {tab === "bank" && bank && (
        <Panel title="Phase 2 — Bank Investigation & 7-Step Request Lifecycle" subtitle={bank.note}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[12px] mb-3">
            {(bank.account_profiles || []).map((a: any) => (
              <div key={a.identifier} className="rounded-[6px] border border-[#EDEAE0] p-3 bg-[#FAF9F5]">
                <div className="flex justify-between gap-2 items-center">
                  <span className="font-mono font-bold text-[#0B1F3A]">{a.identifier}</span>
                  <StatusBadge label={a.status} tone="info" />
                </div>
                <div className="text-[#4B5563] mt-0.5">{a.bank_name} · Credited ₹{a.total_credited} · Debited ₹{a.total_debited} · Est. Retained ₹{a.estimated_retained}</div>
                <div className="text-[11px] text-[#4B5563] mt-1">{a.kyc_summary}</div>
              </div>
            ))}
          </div>
          <div className="space-y-2 text-[12px]">
            {(bank.requests || []).map((r: any) => (
              <div key={r.req_id} className="rounded-[6px] border border-[#EDEAE0] p-2.5 flex flex-wrap justify-between gap-2 items-center">
                <div>
                  <span className="font-mono font-bold text-[#0B1F3A]">{r.request_type}</span> · {r.account_identifier} ({r.bank_name}) · ₹{r.amount_involved}
                  <div className="text-[11px] text-[#4B5563]">{r.justification} · Legal: {r.legal_authority}</div>
                </div>
                <StatusBadge label={r.lifecycle_stage} tone={r.lifecycle_stage === "CLOSURE" ? "ok" : "warn"} />
              </div>
            ))}
          </div>
        </Panel>
      )}

      {tab === "telecom" && telecom && (
        <Panel title="Phase 3 — Telecom Investigation (CDR / IPDR / CAF & Correlations)" subtitle={telecom.attribution_caveat}>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-[12px]">
            <div className="space-y-2">
              <div className="font-bold text-[#0B1F3A]">Repeated CDR Contacts & CAF</div>
              {(telecom.cdr_summary?.repeated_contacts || []).map((c: any, i: number) => (
                <div key={i} className="rounded border border-[#EDEAE0] p-2.5 bg-[#FAF9F5]">
                  <div className="font-mono font-bold">{c.calling} → {c.called} ({c.call_count} calls · {c.total_duration_sec}s)</div>
                  <div className="text-[11px] text-[#4B5563]">IMEI: {c.imei} · Cell: {c.cell_id} · {c.source_ref}</div>
                </div>
              ))}
              {(telecom.ipdr_records || []).map((ip: any, i: number) => (
                <div key={i} className="rounded border border-[#EDEAE0] p-2">
                  <div className="font-mono text-[11px]">{ip.source_ip} → {ip.dest_ip}:{ip.port} ({ip.bytes} B · {ip.start_time})</div>
                  <div className="text-[10px] text-[#4B5563]">{ip.source_ref}</div>
                </div>
              ))}
            </div>
            <div className="space-y-2">
              <div className="font-bold text-[#0B1F3A]">Bank ↔ Telecom Timeline Correlations</div>
              {(telecom.correlations || []).map((cr: any, i: number) => (
                <div key={i} className="rounded border border-[#EDEAE0] p-2.5">
                  <div className="flex justify-between gap-2">
                    <span className="font-mono font-bold text-[#0B1F3A]">{cr.kind}</span>
                    <StatusBadge label={cr.classification} tone={cr.classification === "DIRECTLY_OBSERVED" ? "ok" : "warn"} />
                  </div>
                  <div className="text-[#111827] mt-0.5">{cr.phone} ↔ {cr.linked_ref} (Δ {cr.time_delta_min}m)</div>
                  <div className="text-[11px] text-[#4B5563]">{cr.basis}</div>
                </div>
              ))}
            </div>
          </div>
        </Panel>
      )}

      {tab === "crypto" && crypto && (
        <Panel title="Phase 4 — Crypto / VDA Wallet Profiles & Offline Chain Adapters" subtitle={crypto.offline_boundary}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-3 text-[11px]">
            {(crypto.adapters_evaluated || []).map((ad: any) => (
              <div key={ad.chain} className="rounded border border-[#EDEAE0] bg-[#FAF9F5] p-2">
                <div className="font-bold text-[#0B1F3A]">{ad.chain}</div>
                <div className="text-[#4B5563]">{ad.open_source_option}</div>
                <StatusBadge label={ad.status} tone="info" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[12px]">
            {(crypto.wallets || []).map((w: any) => (
              <div key={w.wallet_address} className="rounded border border-[#EDEAE0] p-2.5">
                <div className="flex justify-between gap-2 items-center">
                  <span className="font-mono font-bold text-[#0B1F3A] truncate">{w.wallet_address}</span>
                  <StatusBadge label={w.attribution_class} tone={w.attribution_class === "OFFICER_VERIFIED" ? "ok" : "warn"} />
                </div>
                <div className="text-[11px] text-[#4B5563] mt-0.5">{w.network} · In: {w.total_in} · Out: {w.total_out} {w.asset}</div>
                <div className="text-[10px] text-[#9B1C1C] mt-1">{w.attribution_caveat}</div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {tab === "alerts" && alerts && (
        <Panel title="Movement Monitoring — Delta Alerts" subtitle={alerts.live_feed_disclaimer}>
          <div className="space-y-2 text-[12px]">
            {(alerts.alerts || []).map((a: any) => (
              <div key={a.alert_id} className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <div className="font-mono font-bold text-[#0B1F3A]">{a.change_type} · {a.account_or_wallet} · ₹{a.amount} (Urgency {a.urgency_score}/100)</div>
                  <div className="text-[#111827]">{a.rationale}</div>
                  <div className="text-[11px] text-[#4B5563]">Next: {a.recommended_action} · Source: {a.source_ref}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusBadge label={a.ack_status} tone={a.ack_status === "ACKNOWLEDGED" ? "ok" : "critical"} />
                  {a.ack_status === "OPEN" && <Button size="sm" variant="secondary" onClick={() => ackAlert(a.alert_id)}>Acknowledge</Button>}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {tab === "geo" && geo && (
        <Panel title="Offline Geospatial Evidence Observations" subtitle={`${geo.map_tiles_mode} · ${geo.caveat}`}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[12px]">
            {(geo.points || []).map((p: any) => (
              <div key={p.obs_id} className="rounded-[6px] border border-[#EDEAE0] p-3 bg-[#FAF9F5]">
                <div className="flex justify-between gap-2 items-center">
                  <span className="font-bold text-[#0B1F3A]">{p.kind} · {p.district}</span>
                  <StatusBadge label={`${p.precision_class} (±${p.accuracy_meters}m)`} tone={p.precision_class === "EXACT" ? "ok" : p.precision_class === "APPROXIMATE" ? "warn" : "critical"} />
                </div>
                <div className="text-[#111827] mt-0.5">{p.label}</div>
                <div className="font-mono text-[11px] text-[#4B5563]">Coords: {p.lat}, {p.lng} · {p.source_ref}</div>
                <div className="text-[11px] text-[#9B1C1C] mt-1">{p.caveat_note}</div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {tab === "ai" && (
        <Panel title={`Phase 5 — 10 Bounded AI Specialist Services (${specialists.length})`} subtitle="Case-isolated · EN/TA/Tanglish · 6-way classification · Zero LLM arithmetic">
          <form onSubmit={askAi} className="flex flex-col sm:flex-row gap-2 mb-3">
            <input value={aiQ} onChange={(e) => setAiQ(e.target.value)} placeholder="Ask in English or தமிழ் (e.g. Which accounts have ATM withdrawals?)" className="flex-1 min-h-[38px] rounded-[6px] border border-[#DDD9CE] px-3 text-[12px]" required />
            <Button size="sm" type="submit">Query Specialists</Button>
          </form>
          {aiAns && (
            <div className="rounded-[6px] border border-[#DDD9CE] bg-[#FAF9F5] p-3 mb-3 text-[12px] space-y-1">
              <div className="flex flex-wrap gap-1.5 items-center">
                <StatusBadge label={aiAns.specialist} tone="info" />
                <StatusBadge label={aiAns.classification} tone={aiAns.refusal ? "critical" : "ok"} />
              </div>
              <p className="text-[#111827]">{aiAns.answer}</p>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 text-[11px]">
            {specialists.map((s) => (
              <div key={s.id} className="rounded border border-[#EDEAE0] p-2 bg-white">
                <div className="font-mono font-bold text-[#0B1F3A]">{s.id}</div>
                <div className="font-semibold text-[#111827]">{s.name}</div>
                <div className="text-[#4B5563] mt-0.5">{s.scope}</div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {tab === "report21" && report21 && (
        <Panel
          title="Phase 6 — 21-Section Investigation Report Generator"
          subtitle={report21.admissibility_notice}
          action={
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => apiDownload(`/api/core/common-cases/${caseId}/investigation-report/download?format=pdf`, `${report21.case_ref}_21sec_report.pdf`)}>
                <Download className="w-3.5 h-3.5" aria-hidden="true" /> PDF
              </Button>
              <Button size="sm" variant="secondary" onClick={() => apiDownload(`/api/core/common-cases/${caseId}/investigation-report/download?format=docx`, `${report21.case_ref}_21sec_report.docx`)}>
                <Download className="w-3.5 h-3.5" aria-hidden="true" /> DOCX
              </Button>
            </div>
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[12px]">
            {(report21.sections || []).map((s: any) => (
              <div key={s.no} className="rounded border border-[#EDEAE0] p-2.5 bg-[#FAF9F5]">
                <div className="font-bold text-[#0B1F3A]">{s.no}. {s.title}</div>
                <div className="text-[#4B5563] mt-0.5">{s.content}</div>
              </div>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}
