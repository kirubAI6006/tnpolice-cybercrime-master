import React, { useEffect, useState } from "react";
import { AlertTriangle, Clock, FileCheck, FileText, Layers, Plus, ShieldAlert, Upload, Users } from "lucide-react";
import { apiFetch } from "../lib/api";
import { Button, Panel, StatusBadge } from "../components/ui/Primitives";

type SubTab = "hold" | "recovery" | "records" | "court";

export function HoldRecoveryWorkspace({ caseId, onRefreshParent }: { caseId: string; onRefreshParent: () => void }) {
  const [sub, setSub] = useState<SubTab>("hold");
  const [candidates, setCandidates] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [drafts, setDrafts] = useState<any[]>([]);
  const [grouped, setGrouped] = useState<any[]>([]);
  const [ledger, setLedger] = useState<any | null>(null);
  const [updates, setUpdates] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [gaps, setGaps] = useState<any[]>([]);
  const [crypto, setCrypto] = useState<any | null>(null);
  const [notes, setNotes] = useState<any[]>([]);
  const [courtRep, setCourtRep] = useState<any | null>(null);
  const [overdue, setOverdue] = useState<any[]>([]);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Quick draft form states
  const [acct, setAcct] = useState("");
  const [bank, setBank] = useState("");
  const [amt, setAmt] = useState("");
  const [refs, setRefs] = useState("UTR-SYN-4401005");
  const [reason, setReason] = useState("");
  const [tplId, setTplId] = useState("TPL-HOLD-DEMO-v1");

  // Victim update form
  const [vRef, setVRef] = useState("VICTIM-01");
  const [vContact, setVContact] = useState("");
  const [vSummary, setVSummary] = useState("");

  // Crypto CSV form
  const [cryptoCsv, setCryptoCsv] = useState(
    "tx_timestamp,tx_hash,from_wallet,to_wallet,asset,amount\n2026-12-20T18:10:00Z,SYN-HASH-NEW,TW-SYN-HOTWALLET-01,TW-OFFRAMP-99,USDT-TRC20,45.00"
  );

  // Dated note form
  const [noteBody, setNoteBody] = useState("");

  const loadAll = () => {
    if (!caseId) return;
    apiFetch<any>(`/api/core/common-cases/${caseId}/hold-candidates`).then((r) => setCandidates(r.candidates || [])).catch(() => {});
    apiFetch<any>("/api/core/hold-templates").then((r) => setTemplates(r.templates || [])).catch(() => {});
    apiFetch<any>(`/api/core/common-cases/${caseId}/hold-drafts`).then((r) => setDrafts(r.drafts || [])).catch(() => {});
    apiFetch<any>("/api/core/complaints/grouped").then((r) => setGrouped(r.groups || [])).catch(() => {});
    apiFetch<any>(`/api/core/common-cases/${caseId}/recovery-ledger`).then(setLedger).catch(() => {});
    apiFetch<any>(`/api/core/common-cases/${caseId}/victim-updates`).then((r) => setUpdates(r.updates || [])).catch(() => {});
    apiFetch<any>(`/api/core/common-cases/${caseId}/records-requests`).then((r) => { setRequests(r.requests || []); setGaps(r.awaited_gaps || []); }).catch(() => {});
    apiFetch<any>(`/api/core/common-cases/${caseId}/crypto-timeline`).then(setCrypto).catch(() => {});
    apiFetch<any>(`/api/core/common-cases/${caseId}/dated-notes`).then((r) => setNotes(r.notes || [])).catch(() => {});
    apiFetch<any>(`/api/core/common-cases/${caseId}/court-report`).then(setCourtRep).catch(() => {});
    apiFetch<any>("/api/core/supervisor/overdue-queue").then((r) => setOverdue(r.items || [])).catch(() => {});
  };

  useEffect(() => {
    loadAll();
  }, [caseId]);

  const createDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(""); setErr("");
    try {
      await apiFetch(`/api/core/common-cases/${caseId}/hold-drafts`, {
        method: "POST",
        body: JSON.stringify({
          account_identifier: acct,
          bank_name: bank,
          linked_tx_refs: refs.split(",").map((s) => s.trim()).filter(Boolean),
          amount_requested: amt,
          plain_reason: reason,
          template_id: tplId,
        }),
      });
      setAcct(""); setBank(""); setAmt(""); setReason("");
      setMsg("Hold draft created (requires second-officer approval before officer sends via official channel).");
      loadAll();
    } catch (ex: any) {
      setErr(ex?.message || "Draft blocked");
    }
  };

  const transitionDraft = async (draftId: string, next_status: string) => {
    setMsg(""); setErr("");
    try {
      await apiFetch(`/api/core/hold-drafts/${draftId}/transition`, {
        method: "POST",
        body: JSON.stringify({ next_status, sent_channel_ref: "OFFICIAL_CHANNEL_MANUAL" }),
      });
      setMsg(`Hold draft moved to ${next_status}.`);
      loadAll();
      onRefreshParent();
    } catch (ex: any) {
      setErr(ex?.message || "Transition blocked");
    }
  };

  const logVictimUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(""); setErr("");
    try {
      const r = await apiFetch<any>(`/api/core/common-cases/${caseId}/victim-updates`, {
        method: "POST",
        body: JSON.stringify({
          victim_ref: vRef,
          contact_raw: vContact,
          channel: "PHONE",
          summary: vSummary,
          amount_held_snapshot: ledger?.totals?.held || "0.00",
          amount_recovered_snapshot: ledger?.totals?.recovered || "0.00",
        }),
      });
      setVContact(""); setVSummary("");
      setMsg(`Victim update logged (contact masked: ${r.contact_masked}).`);
      loadAll();
    } catch (ex: any) {
      setErr(ex?.message || "Update failed");
    }
  };

  const importCrypto = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(""); setErr("");
    try {
      const r = await apiFetch<any>(`/api/core/common-cases/${caseId}/crypto-import`, {
        method: "POST",
        body: JSON.stringify({ csv_text: cryptoCsv, source_file: "exchange_reply_upload.csv" }),
      });
      setMsg(`Imported ${r.accepted_count} crypto row(s); ${r.rejected_count} rejected (SHA-256 ${String(r.source_sha256 || "").slice(0, 12)}…).`);
      loadAll();
    } catch (ex: any) {
      setErr(ex?.message || "Crypto import failed");
    }
  };

  const addNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(""); setErr("");
    try {
      await apiFetch(`/api/core/common-cases/${caseId}/dated-notes`, {
        method: "POST",
        body: JSON.stringify({ body: noteBody, note_type: "PROCESS_NOTE" }),
      });
      setNoteBody("");
      setMsg("Append-only dated note recorded (immutable).");
      loadAll();
    } catch (ex: any) {
      setErr(ex?.message || "Note failed");
    }
  };

  return (
    <div className="space-y-4">
      <div className="tab-strip" role="tablist">
        {(
          [
            ["hold", `Hold Candidates & Drafts (${drafts.length})`, ShieldAlert],
            ["recovery", `Recovery Ledger & Victims (${updates.length})`, Users],
            ["records", `Records Gaps & Crypto (${gaps.length})`, Layers],
            ["court", `Notes, Court Report & Overdue (${overdue.length})`, FileCheck],
          ] as [SubTab, string, React.ComponentType<{ className?: string }>][]
        ).map(([id, lbl, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSub(id)}
            className={`min-h-[38px] px-3 rounded-[6px] text-[12px] font-semibold flex items-center gap-1.5 border whitespace-nowrap ${
              sub === id ? "bg-[#0B1F3A] text-white border-[#0B1F3A]" : "bg-white text-[#0B1F3A] border-[#DDD9CE] hover:bg-[#FAF9F5]"
            }`}
          >
            <Icon className="w-3.5 h-3.5" aria-hidden="true" /> {lbl}
          </button>
        ))}
      </div>

      {msg && <div className="rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-[12px] text-[#166534]">{msg}</div>}
      {err && <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12px] text-[#9B1C1C]">{err}</div>}

      {sub === "hold" && (
        <div className="space-y-4">
          {grouped.length > 0 && (
            <Panel title="Grouped Complaints by Exact Normalised Identifier (Stage 2 · PP-2/PP-4)" subtitle="Exact account/UPI/UTR match only — never grouped by person name">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[12px]">
                {grouped.map((g) => (
                  <div key={`${g.link_basis}-${g.normalised_identifier}`} className="rounded-[6px] border border-[#EDEAE0] bg-[#FAF9F5] p-2.5 flex justify-between gap-2 items-center">
                    <div>
                      <div className="font-mono font-bold text-[#0B1F3A]">{g.normalised_identifier}</div>
                      <div className="text-[#4B5563]">{g.link_basis} · {g.member_victims.join(", ")} · {g.member_cases.join(", ")}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-[#9B1C1C] tabular-nums">₹{g.total_amount}</div>
                      <StatusBadge label={`${g.tx_count} legs`} tone="warn" />
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          )}

          <Panel title="Hold Candidate Ranking (§5.1 · PP-5)" subtitle="Factual aid only (balance, linked victims, cash-out risk). Officer chooses; app never auto-freezes.">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12px]">
                <thead>
                  <tr className="border-b border-[#DDD9CE] bg-[#FAF9F5] text-[11px] uppercase text-[#4B5563]">
                    <th className="py-2 px-2.5">Account / Identifier</th>
                    <th className="py-2 px-2.5">Retained</th>
                    <th className="py-2 px-2.5">Victims</th>
                    <th className="py-2 px-2.5">Cash-out Risk</th>
                    <th className="py-2 px-2.5">Status</th>
                    <th className="py-2 px-2.5">Rank</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDEAE0]">
                  {candidates.map((c) => (
                    <tr key={c.identifier}>
                      <td className="py-2 px-2.5 font-mono font-semibold text-[#0B1F3A]">{c.identifier} <span className="text-[11px] font-sans text-[#4B5563]">({c.bank_name})</span></td>
                      <td className="py-2 px-2.5 font-bold tabular-nums">₹{c.retained_balance}</td>
                      <td className="py-2 px-2.5 tabular-nums">{c.linked_victim_count}</td>
                      <td className="py-2 px-2.5"><StatusBadge label={c.cashout_risk ? "CASH-OUT RISK" : "NONE"} tone={c.cashout_risk ? "critical" : "neutral"} /></td>
                      <td className="py-2 px-2.5"><StatusBadge label={c.current_status} tone="info" /></td>
                      <td className="py-2 px-2.5">
                        <StatusBadge label={`${c.priority_band} (${c.priority_score})`} tone={c.priority_band === "HIGH" ? "critical" : c.priority_band === "MEDIUM" ? "warn" : "ok"} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel title="Hold Letter Drafts (§5.2 · R-05 · Two-Person Approval)" subtitle="Approved legal template mandatory; missing fields or unapproved templates blocked">
            <form onSubmit={createDraft} className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[12px] mb-4">
              <input value={acct} onChange={(e) => setAcct(e.target.value)} placeholder="Account / UPI identifier" className="min-h-[36px] rounded-[6px] border border-[#DDD9CE] px-2.5" required />
              <input value={bank} onChange={(e) => setBank(e.target.value)} placeholder="Bank / Institution" className="min-h-[36px] rounded-[6px] border border-[#DDD9CE] px-2.5" required />
              <input value={amt} onChange={(e) => setAmt(e.target.value)} placeholder="Amount e.g. 6500.00" className="min-h-[36px] rounded-[6px] border border-[#DDD9CE] px-2.5" required />
              <input value={refs} onChange={(e) => setRefs(e.target.value)} placeholder="Linked UTRs (comma-separated)" className="min-h-[36px] rounded-[6px] border border-[#DDD9CE] px-2.5" required />
              <select value={tplId} onChange={(e) => setTplId(e.target.value)} className="min-h-[36px] rounded-[6px] border border-[#DDD9CE] px-2.5 bg-white">
                {templates.map((t) => (
                  <option key={t.template_id} value={t.template_id}>{t.template_id} ({t.approval_status})</option>
                ))}
              </select>
              <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Plain-word hold reason (min 10 chars)" className="min-h-[36px] rounded-[6px] border border-[#DDD9CE] px-2.5" required />
              <div className="sm:col-span-3 flex justify-end">
                <Button size="sm" type="submit"><Plus className="w-3.5 h-3.5" aria-hidden="true" /> Draft Hold Letter</Button>
              </div>
            </form>

            <div className="space-y-2 text-[12px]">
              {drafts.map((d) => (
                <div key={d.draft_id} className="rounded-[6px] border border-[#EDEAE0] p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <div className="font-mono font-bold text-[#0B1F3A]">{d.account_identifier} · ₹{d.amount_requested} ({d.bank_name})</div>
                    <div className="text-[#4B5563]">{d.plain_reason}</div>
                    <div className="text-[11px] text-[#4B5563]">Template: {d.template_id} ({d.template_version}) · Drafted: {d.drafted_by} {d.approved_by ? `· Approved: ${d.approved_by}` : ""}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge label={d.status} tone={d.status === "REPLIED" ? "ok" : d.status === "DRAFTED" ? "warn" : "info"} />
                    {d.status === "DRAFTED" && <Button size="sm" variant="secondary" onClick={() => transitionDraft(d.draft_id, "APPROVED")}>2nd-Officer Approve</Button>}
                    {d.status === "APPROVED" && <Button size="sm" variant="secondary" onClick={() => transitionDraft(d.draft_id, "SENT_BY_OFFICER")}>Mark Sent</Button>}
                    {d.status === "SENT_BY_OFFICER" && <Button size="sm" variant="secondary" onClick={() => transitionDraft(d.draft_id, "ACKNOWLEDGED")}>Mark Ack</Button>}
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      )}

      {sub === "recovery" && (
        <div className="space-y-4">
          {ledger && (
            <Panel title="Per-Account Recovery Ledger (§5.3 · R-07)" subtitle={ledger.note}>
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-center mb-3 text-[12px]">
                {[
                  ["Received", ledger.totals.received, "text-[#0B1F3A]"],
                  ["Held", ledger.totals.held, "text-[#854D0E]"],
                  ["Released", ledger.totals.released_or_refunded, "text-[#166534]"],
                  ["Recovered", ledger.totals.recovered, "text-[#166534]"],
                  ["Disputed", ledger.totals.disputed, "text-[#854D0E]"],
                  ["Unaccounted", ledger.totals.unaccounted, "text-[#9B1C1C]"],
                ].map(([lbl, val, cls]) => (
                  <div key={String(lbl)} className="rounded-[6px] border border-[#EDEAE0] bg-[#FAF9F5] p-2">
                    <div className={`font-bold tabular-nums ${cls}`}>₹{val}</div>
                    <div className="text-[10px] text-[#4B5563]">{lbl}</div>
                  </div>
                ))}
              </div>
              <StatusBadge label={ledger.totals.reconciled ? "EXACT_RECONCILED" : "MISMATCH_BLOCKED"} tone={ledger.totals.reconciled ? "ok" : "critical"} />
            </Panel>
          )}

          <Panel title="Victim Update Log (§5.4 · PP-10)" subtitle="Victim contact details automatically masked on screen">
            <form onSubmit={logVictimUpdate} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-[12px] mb-3">
              <input value={vRef} onChange={(e) => setVRef(e.target.value)} placeholder="Victim Ref" className="min-h-[36px] rounded-[6px] border border-[#DDD9CE] px-2.5" required />
              <input value={vContact} onChange={(e) => setVContact(e.target.value)} placeholder="Phone/Email (auto-masked)" className="min-h-[36px] rounded-[6px] border border-[#DDD9CE] px-2.5" />
              <input value={vSummary} onChange={(e) => setVSummary(e.target.value)} placeholder="Update communicated to complainant" className="min-h-[36px] rounded-[6px] border border-[#DDD9CE] px-2.5 sm:col-span-2" required />
              <div className="sm:col-span-4 flex justify-end"><Button size="sm" type="submit">Log Victim Update</Button></div>
            </form>
            <div className="space-y-2 text-[12px]">
              {updates.map((u) => (
                <div key={u.update_id} className="rounded-[6px] border border-[#EDEAE0] p-2.5 flex flex-wrap justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-[#0B1F3A]">{u.victim_ref}</span> ({u.contact_masked}) · {u.channel}
                    <div className="text-[#111827]">{u.summary}</div>
                  </div>
                  <div className="text-[11px] text-[#4B5563] text-right">
                    <div>Held ₹{u.amount_held_snapshot} · Rec ₹{u.amount_recovered_snapshot}</div>
                    <div>By {u.officer_username}</div>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      )}

      {sub === "records" && (
        <div className="space-y-4">
          <Panel title={`Records Requests & Awaited Gaps (Stage 5 · ${gaps.length} Awaited)`} subtitle="Drafted by app; officer sends via official channel; replies imported with SHA-256">
            <div className="space-y-2 text-[12px]">
              {requests.map((r) => (
                <div key={r.request_id} className="rounded-[6px] border border-[#EDEAE0] p-2.5 flex flex-wrap justify-between gap-2 items-center">
                  <div>
                    <span className="font-mono font-bold text-[#0B1F3A]">{r.request_type}</span> · <code className="font-mono">{r.target_identifier}</code> → {r.recipient_entity}
                    <div className="text-[11px] text-[#4B5563]">Period: {r.period_from || "—"} to {r.period_to || "—"} · Due: {r.due_at?.slice(0, 10)}</div>
                  </div>
                  <div className="flex gap-1.5">
                    {r.overdue && <StatusBadge label="OVERDUE" tone="critical" />}
                    <StatusBadge label={r.status} tone={r.status === "REPLIED" ? "ok" : "warn"} />
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="Offline Crypto Timeline (Stage 6 · H10)" subtitle={crypto?.public_chain_query_status || "Exchange reply files only; public chain BLOCKED"}>
            <form onSubmit={importCrypto} className="space-y-2 mb-3">
              <textarea value={cryptoCsv} onChange={(e) => setCryptoCsv(e.target.value)} rows={3} className="w-full rounded-[6px] border border-[#DDD9CE] p-2 font-mono text-[11px]" required />
              <div className="flex justify-end"><Button size="sm" type="submit"><Upload className="w-3.5 h-3.5" aria-hidden="true" /> Import Exchange CSV (Offline)</Button></div>
            </form>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12px]">
                <thead>
                  <tr className="border-b border-[#DDD9CE] bg-[#FAF9F5] text-[11px] uppercase text-[#4B5563]">
                    <th className="py-1.5 px-2">Time</th>
                    <th className="py-1.5 px-2">From → To</th>
                    <th className="py-1.5 px-2">Asset / Amount</th>
                    <th className="py-1.5 px-2">Source File & Row</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDEAE0]">
                  {(crypto?.entries || []).map((e: any) => (
                    <tr key={e.entry_id}>
                      <td className="py-1.5 px-2 font-mono text-[11px]">{e.tx_timestamp}</td>
                      <td className="py-1.5 px-2 font-mono text-[11px]">{e.from_wallet} → {e.to_wallet}</td>
                      <td className="py-1.5 px-2 font-bold tabular-nums">{e.amount} {e.asset}</td>
                      <td className="py-1.5 px-2 text-[11px] text-[#4B5563]">{e.source_file} (row {e.source_row})</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}

      {sub === "court" && (
        <div className="space-y-4">
          <Panel title="Supervisor Overdue Clock Queue (Stage 9 · PP-13/R-14)" subtitle="Station-scoped overdue holds, records requests & victim updates">
            {overdue.length === 0 ? (
              <div className="text-[12px] text-[#166534]">No overdue items in current station scope.</div>
            ) : (
              <div className="space-y-2 text-[12px]">
                {overdue.map((o) => (
                  <div key={`${o.kind}-${o.id}`} className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-2.5 flex flex-wrap justify-between gap-2 items-center">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#9B1C1C]" aria-hidden="true" />
                      <div>
                        <span className="font-mono font-bold text-[#0B1F3A]">{o.case_ref}</span> · {o.kind}: {o.target}
                        <div className="text-[11px] text-[#4B5563]">Owner: {o.owner} · Due: {o.due_at?.slice(0, 16)}</div>
                      </div>
                    </div>
                    <StatusBadge label="OVERDUE" tone="critical" />
                  </div>
                ))}
              </div>
            )}
          </Panel>

          <Panel title="Immutable Dated Process Notes (Stage 8 · R-13)" subtitle="Append-only DB trigger blocks edit/delete; corrections added as new notes">
            <form onSubmit={addNote} className="flex flex-col sm:flex-row gap-2 mb-3">
              <input value={noteBody} onChange={(e) => setNoteBody(e.target.value)} placeholder="Append dated process note or correction..." className="flex-1 min-h-[38px] rounded-[6px] border border-[#DDD9CE] px-3 text-[12px]" required />
              <Button size="sm" type="submit">Append Note</Button>
            </form>
            <div className="space-y-2 text-[12px]">
              {notes.map((n) => (
                <div key={n.note_id} className="rounded-[6px] border border-[#EDEAE0] p-2.5">
                  <div className="flex justify-between text-[11px] text-[#4B5563]">
                    <span className="font-bold text-[#0B1F3A]">{n.note_type} · {n.author_username}</span>
                    <span className="font-mono">{n.created_at?.slice(0, 16)} · {n.content_sha256?.slice(0, 10)}</span>
                  </div>
                  <p className="mt-1 text-[#111827]">{n.body}</p>
                </div>
              ))}
            </div>
          </Panel>

          {courtRep && (
            <Panel title="Court Report Package Preview (Stage 8 · PP-12)" subtitle="Linked annexures with SHA-256 & unfilled Legal Review certificate placeholder">
              <div className="rounded-[6px] border border-[#FDE68A] bg-[#FEFCE8] p-3 text-[12px] text-[#854D0E] mb-3 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div><strong>Certificate Block ({courtRep.certificate_block.status}):</strong> {courtRep.certificate_block.placeholder_text}</div>
              </div>
              <div className="space-y-1.5 text-[12px]">
                {courtRep.annexures.map((a: any, i: number) => (
                  <div key={i} className="rounded border border-[#EDEAE0] p-2 flex flex-wrap justify-between gap-2">
                    <span className="font-semibold text-[#0B1F3A] flex items-center gap-1"><FileText className="w-3.5 h-3.5" aria-hidden="true" /> {a.annexure_type}: {a.ref}</span>
                    <code className="font-mono text-[11px] text-[#4B5563]">{a.sha256?.slice(0, 20)}…</code>
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </div>
      )}
    </div>
  );
}
