import React, { useState } from "react";
import { Building2, Plus, Upload } from "lucide-react";
import { apiFetch } from "../lib/api";
import { Button, Panel } from "../components/ui/Primitives";

export function TrailActionsBar({ caseId, onUpdated }: { caseId: string; onUpdated: () => void }) {
  const [mode, setMode] = useState<"" | "leg" | "csv" | "status">("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [rejects, setRejects] = useState<{ row: number; reason: string; preview: string }[]>([]);

  const [src, setSrc] = useState("");
  const [dst, setDst] = useState("");
  const [amt, setAmt] = useState("");
  const [layerNo, setLayerNo] = useState(2);
  const [channel, setChannel] = useState("UPI");
  const [legStatus, setLegStatus] = useState("UNTRACED");
  const [utr, setUtr] = useState("");
  const [victimRef, setVictimRef] = useState("VICTIM-01");

  const [csvText, setCsvText] = useState(
    "source_identifier,dest_identifier,amount,channel,layer_no,leg_status,utr_rrn\nACCT-SYN-L3-7721,WALLET-NEW-01,2000.00,UPI,4,HELD,UTR-NEW-901"
  );

  const [acctId, setAcctId] = useState("");
  const [bankName, setBankName] = useState("");
  const [acctStatus, setAcctStatus] = useState("HOLD_CONFIRMED_BY_BANK");
  const [acctNote, setAcctNote] = useState("");

  const addLeg = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(""); setErr(""); setRejects([]);
    try {
      await apiFetch(`/api/core/common-cases/${caseId}/financial/transactions`, {
        method: "POST",
        body: JSON.stringify({
          victim_ref: victimRef,
          layer_no: Number(layerNo),
          tx_timestamp: new Date().toISOString(),
          amount: amt,
          channel,
          bank_name: bankName || "DemoBank",
          utr_rrn: utr,
          source_identifier: src,
          dest_identifier: dst,
          leg_status: legStatus,
          evidence_source: "IO_MANUAL_ENTRY",
        }),
      });
      setSrc(""); setDst(""); setAmt(""); setUtr(""); setMode("");
      setMsg("Trail hop added — L0→L4 graph recomputed.");
      onUpdated();
    } catch (ex: any) {
      setErr(ex?.message || "Failed to add trail hop");
    }
  };

  const importCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(""); setErr(""); setRejects([]);
    try {
      const r = await apiFetch<any>(`/api/core/common-cases/${caseId}/financial/transactions/import-csv`, {
        method: "POST",
        body: JSON.stringify({ csv_text: csvText, evidence_source: "BANK_STATEMENT_CSV", default_layer_no: 2 }),
      });
      setRejects(r.rejected_rows || []);
      setMsg(`Imported ${r.accepted_count} trail leg(s); ${r.rejected_count} rejected (zero silent drops).`);
      onUpdated();
    } catch (ex: any) {
      setErr(ex?.message || "CSV import failed");
    }
  };

  const updateAcct = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(""); setErr(""); setRejects([]);
    try {
      await apiFetch(`/api/core/common-cases/${caseId}/financial/account-status`, {
        method: "POST",
        body: JSON.stringify({
          identifier: acctId,
          bank_name: bankName,
          status: acctStatus,
          mule_indicator_note: acctNote || "Manual verified update — indicator only.",
        }),
      });
      setAcctId(""); setAcctNote(""); setMode("");
      setMsg("Account status updated & audited (never auto-frozen from risk score).");
      onUpdated();
    } catch (ex: any) {
      setErr(ex?.message || "Status update failed");
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={mode === "leg" ? "primary" : "secondary"} onClick={() => setMode(mode === "leg" ? "" : "leg")}>
          <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Add Trail Hop
        </Button>
        <Button size="sm" variant={mode === "csv" ? "primary" : "secondary"} onClick={() => setMode(mode === "csv" ? "" : "csv")}>
          <Upload className="w-3.5 h-3.5" aria-hidden="true" /> Import Bank CSV
        </Button>
        <Button size="sm" variant={mode === "status" ? "primary" : "secondary"} onClick={() => setMode(mode === "status" ? "" : "status")}>
          <Building2 className="w-3.5 h-3.5" aria-hidden="true" /> Record Bank Status
        </Button>
      </div>

      {msg && <div className="rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-[12px] text-[#166534]">{msg}</div>}
      {err && <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12px] text-[#9B1C1C]">{err}</div>}
      {rejects.length > 0 && (
        <div className="rounded-[6px] border border-[#FDE68A] bg-[#FEFCE8] px-3 py-2 text-[12px] text-[#854D0E]">
          <strong>Rejected CSV rows:</strong> {rejects.map((x) => `row ${x.row} (${x.reason}: ${x.preview})`).join(" · ")}
        </div>
      )}

      {mode === "leg" && (
        <Panel title="Add L1–L6 Trail Hop (Exact Decimal)">
          <form onSubmit={addLeg} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-[12px]">
            <input value={src} onChange={(e) => setSrc(e.target.value)} placeholder="Source account / UPI" className="min-h-[36px] rounded-[6px] border border-[#DDD9CE] px-2.5" required />
            <input value={dst} onChange={(e) => setDst(e.target.value)} placeholder="Destination account / wallet" className="min-h-[36px] rounded-[6px] border border-[#DDD9CE] px-2.5" required />
            <input value={amt} onChange={(e) => setAmt(e.target.value)} placeholder="Amount e.g. 2500.00" className="min-h-[36px] rounded-[6px] border border-[#DDD9CE] px-2.5" required />
            <input type="number" min={1} max={6} value={layerNo} onChange={(e) => setLayerNo(Number(e.target.value))} placeholder="Layer" className="min-h-[36px] rounded-[6px] border border-[#DDD9CE] px-2.5" />
            <select value={channel} onChange={(e) => setChannel(e.target.value)} className="min-h-[36px] rounded-[6px] border border-[#DDD9CE] px-2.5 bg-white">
              {["UPI", "IMPS", "NEFT", "RTGS", "CARD", "WALLET", "GATEWAY", "CRYPTO_BRIDGE", "ATM_CASHOUT", "POS", "OTHER"].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select value={legStatus} onChange={(e) => setLegStatus(e.target.value)} className="min-h-[36px] rounded-[6px] border border-[#DDD9CE] px-2.5 bg-white">
              {["UNTRACED", "HELD", "SEIZED", "REVERSED", "DISPUTED", "IN_TRANSIT"].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <input value={utr} onChange={(e) => setUtr(e.target.value)} placeholder="UTR / RRN" className="min-h-[36px] rounded-[6px] border border-[#DDD9CE] px-2.5" />
            <input value={victimRef} onChange={(e) => setVictimRef(e.target.value)} placeholder="Victim ref" className="min-h-[36px] rounded-[6px] border border-[#DDD9CE] px-2.5" />
            <div className="sm:col-span-4 flex justify-end gap-2">
              <Button size="sm" variant="secondary" type="button" onClick={() => setMode("")}>Cancel</Button>
              <Button size="sm" type="submit">Save Hop & Recompute</Button>
            </div>
          </form>
        </Panel>
      )}

      {mode === "csv" && (
        <Panel title="Import Bank / UPI Statement CSV into Trail" subtitle="Columns: source_identifier,dest_identifier,amount,channel,layer_no,leg_status,utr_rrn">
          <form onSubmit={importCsv} className="space-y-2">
            <textarea
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              rows={4}
              className="w-full rounded-[6px] border border-[#DDD9CE] p-2.5 font-mono text-[12px]"
              required
            />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="secondary" type="button" onClick={() => setMode("")}>Cancel</Button>
              <Button size="sm" type="submit">Validate & Import Rows</Button>
            </div>
          </form>
        </Panel>
      )}

      {mode === "status" && (
        <Panel title="Record Verified Bank Action / Hold Status" subtitle="Distinguishes request sent vs bank-confirmed hold vs debit freeze vs seizure">
          <form onSubmit={updateAcct} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-[12px]">
            <input value={acctId} onChange={(e) => setAcctId(e.target.value)} placeholder="Account / UPI identifier" className="min-h-[36px] rounded-[6px] border border-[#DDD9CE] px-2.5" required />
            <input value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="Bank / Institution" className="min-h-[36px] rounded-[6px] border border-[#DDD9CE] px-2.5" />
            <select value={acctStatus} onChange={(e) => setAcctStatus(e.target.value)} className="min-h-[36px] rounded-[6px] border border-[#DDD9CE] px-2.5 bg-white">
              {["REPORTED", "UNDER_VERIFICATION", "HOLD_REQUESTED", "HOLD_CONFIRMED_BY_BANK", "DEBIT_FREEZE", "SEIZURE_ORDER", "RELEASED", "PARTIALLY_RESTORED", "DISPUTED", "UNKNOWN"].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <input value={acctNote} onChange={(e) => setAcctNote(e.target.value)} placeholder="Verified basis / note" className="min-h-[36px] rounded-[6px] border border-[#DDD9CE] px-2.5" />
            <div className="sm:col-span-4 flex justify-end gap-2">
              <Button size="sm" variant="secondary" type="button" onClick={() => setMode("")}>Cancel</Button>
              <Button size="sm" type="submit">Update Status</Button>
            </div>
          </form>
        </Panel>
      )}
    </div>
  );
}
