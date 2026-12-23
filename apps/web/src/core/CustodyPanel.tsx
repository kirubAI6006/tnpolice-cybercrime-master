import React, { useEffect, useState } from "react";
import { Download, Lock, Plus, ShieldAlert, ShieldCheck } from "lucide-react";
import { apiFetch } from "../lib/api";
import { Button, Panel, StatusBadge } from "../components/ui/Primitives";

interface DeviceRow {
  device_id: string;
  label: string;
  device_type: string;
  make_model: string;
  serial_or_imei: string;
  power_network_state: string;
  seal_tag: string;
  authority_basis: string;
  image_sha256: string;
  current_custodian: string;
  current_location: string;
  integrity_status: string;
  collected_by: string;
  acquired_at: string;
  notes: string;
}

interface CustodyEventRow {
  event_id: string;
  device_id: string;
  event_type: string;
  from_party: string;
  to_party: string;
  location: string;
  seal_tag: string;
  purpose: string;
  observed_sha256: string;
  hash_match: boolean;
  recorded_by: string;
  created_at: string;
}

interface CustodyResp {
  case_id: string;
  case_ref: string;
  station_id: string;
  devices: DeviceRow[];
  events: CustodyEventRow[];
  legal_hold: {
    legal_hold: boolean;
    retention_category: string;
    review_date: string;
    reason: string;
    updated_by: string;
  };
  note: string;
}

export function CustodyPanel({ caseId, canEdit }: { caseId: string; canEdit: boolean }) {
  const [data, setData] = useState<CustodyResp | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const [showAddDev, setShowAddDev] = useState(false);
  const [dLabel, setDLabel] = useState("");
  const [dType, setDType] = useState("MOBILE_PHONE");
  const [dModel, setDModel] = useState("");
  const [dSerial, setDSerial] = useState("");
  const [dSeal, setDSeal] = useState("");
  const [dLoc, setDLoc] = useState("");

  const [xferDevId, setXferDevId] = useState("");
  const [xType, setXType] = useState("TRANSFER");
  const [xFrom, setXFrom] = useState("");
  const [xTo, setXTo] = useState("");
  const [xPurpose, setXPurpose] = useState("");
  const [xSha, setXSha] = useState("");

  const load = () => {
    if (!caseId) return;
    apiFetch<CustodyResp>(`/api/core/common-cases/${caseId}/custody`)
      .then((r) => {
        setData(r);
        setErr("");
      })
      .catch((e: any) => setErr(e?.message || "Cannot load custody registry"));
  };

  useEffect(() => {
    load();
  }, [caseId]);

  const handleAddDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      await apiFetch(`/api/core/common-cases/${caseId}/custody/devices`, {
        method: "POST",
        body: JSON.stringify({
          label: dLabel,
          device_type: dType,
          make_model: dModel,
          serial_or_imei: dSerial,
          seal_tag: dSeal,
          current_location: dLoc,
          power_network_state: "FARADAY_ISOLATED",
        }),
      });
      setDLabel(""); setDModel(""); setDSerial(""); setDSeal(""); setDLoc("");
      setShowAddDev(false);
      setMsg("Exhibit registered with append-only COLLECTED custody event.");
      load();
    } catch (ex: any) {
      setErr(ex?.message || "Failed to register device");
    }
  };

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      const r = await apiFetch<{ hash_match: boolean; integrity_status: string }>(
        `/api/core/common-cases/${caseId}/custody/devices/${xferDevId}/events`,
        {
          method: "POST",
          body: JSON.stringify({
            event_type: xType,
            from_party: xFrom,
            to_party: xTo,
            purpose: xPurpose,
            observed_sha256: xSha,
          }),
        }
      );
      setXferDevId(""); setXFrom(""); setXTo(""); setXPurpose(""); setXSha("");
      setMsg(r.hash_match ? "Custody event recorded (SHA-256 verified)." : "ALERT: Hash MISMATCH logged in immutable audit!");
      load();
    } catch (ex: any) {
      setErr(ex?.message || "Failed to log custody transfer");
    }
  };

  const handleExportPackage = async () => {
    setErr("");
    setMsg("");
    try {
      const pkg = await apiFetch<any>(`/api/core/common-cases/${caseId}/export-package`);
      const blob = new Blob([JSON.stringify(pkg, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${data?.case_ref || "case"}_signed_package.json`;
      a.click();
      URL.revokeObjectURL(url);
      setMsg(`Signed package exported (SHA-256: ${String(pkg.content_sha256 || "").slice(0, 14)}…).`);
    } catch (ex: any) {
      setErr(ex?.message || "Package export failed");
    }
  };

  if (err && !data) {
    return <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-3 text-[13px] text-[#9B1C1C]">{err}</div>;
  }
  if (!data) return <div className="text-[13px] text-[#4B5563]">Loading custody registry…</div>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <StatusBadge label={data.legal_hold.legal_hold ? `LEGAL HOLD · ${data.legal_hold.retention_category}` : data.legal_hold.retention_category} tone={data.legal_hold.legal_hold ? "critical" : "info"} />
          <span className="text-[#4B5563]">{data.devices.length} exhibit(s) · {data.events.length} append-only custody event(s)</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={handleExportPackage}>
            <Download className="w-3.5 h-3.5" aria-hidden="true" /> Export Signed Package
          </Button>
          {canEdit && (
            <Button size="sm" onClick={() => setShowAddDev((v) => !v)}>
              <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Register Exhibit
            </Button>
          )}
        </div>
      </div>

      {msg && <div className="rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-[12px] text-[#166534]">{msg}</div>}
      {err && <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12px] text-[#9B1C1C]">{err}</div>}

      {showAddDev && (
        <Panel title="Register Seized Device / Exhibit (BPR&D §05.3)">
          <form onSubmit={handleAddDevice} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[13px]">
            <input value={dLabel} onChange={(e) => setDLabel(e.target.value)} placeholder="Exhibit label" className="min-h-[38px] rounded-[6px] border border-[#DDD9CE] px-2.5" required />
            <select value={dType} onChange={(e) => setDType(e.target.value)} className="min-h-[38px] rounded-[6px] border border-[#DDD9CE] px-2.5 bg-white">
              {["MOBILE_PHONE", "LAPTOP", "DESKTOP", "STORAGE_MEDIA", "SIM_CARD", "ROUTER", "CLOUD_EXPORT", "OTHER"].map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <input value={dModel} onChange={(e) => setDModel(e.target.value)} placeholder="Make / Model" className="min-h-[38px] rounded-[6px] border border-[#DDD9CE] px-2.5" />
            <input value={dSerial} onChange={(e) => setDSerial(e.target.value)} placeholder="Serial / IMEI" className="min-h-[38px] rounded-[6px] border border-[#DDD9CE] px-2.5" />
            <input value={dSeal} onChange={(e) => setDSeal(e.target.value)} placeholder="Seal tag" className="min-h-[38px] rounded-[6px] border border-[#DDD9CE] px-2.5" />
            <input value={dLoc} onChange={(e) => setDLoc(e.target.value)} placeholder="Vault / Malkhana location" className="min-h-[38px] rounded-[6px] border border-[#DDD9CE] px-2.5" />
            <div className="sm:col-span-3 flex justify-end gap-2">
              <Button size="sm" variant="secondary" type="button" onClick={() => setShowAddDev(false)}>Cancel</Button>
              <Button size="sm" type="submit">Save Exhibit & Initial Seal</Button>
            </div>
          </form>
        </Panel>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {data.devices.map((d) => (
          <Panel key={d.device_id}>
            <div className="flex flex-wrap justify-between gap-2 items-start">
              <div>
                <div className="font-bold text-[13px] text-[#0B1F3A]">{d.label}</div>
                <div className="text-[11px] text-[#4B5563]">{d.device_type} · {d.make_model} · {d.serial_or_imei}</div>
              </div>
              <StatusBadge
                label={d.integrity_status}
                tone={d.integrity_status === "VERIFIED" ? "ok" : d.integrity_status === "MISMATCH" ? "critical" : "warn"}
              />
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px] text-[#4B5563]">
              <div><strong className="text-[#111827]">Seal:</strong> {d.seal_tag || "—"}</div>
              <div><strong className="text-[#111827]">State:</strong> {d.power_network_state}</div>
              <div><strong className="text-[#111827]">Custodian:</strong> {d.current_custodian}</div>
              <div><strong className="text-[#111827]">Location:</strong> {d.current_location}</div>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
              <code className="font-mono bg-[#FAF9F5] border border-[#EDEAE0] px-1.5 py-0.5 rounded truncate max-w-[70%]">
                SHA256: {d.image_sha256.slice(0, 22)}…
              </code>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => { setXferDevId(d.device_id); setXFrom(d.current_custodian); }}
                  className="text-[#0B1F3A] font-semibold hover:underline flex items-center gap-1"
                >
                  <Lock className="w-3 h-3" aria-hidden="true" /> Log Transfer
                </button>
              )}
            </div>
          </Panel>
        ))}
      </div>

      {xferDevId && (
        <Panel title="Record Immutable Custody Transfer / Hash Check" subtitle="DB trigger prevents UPDATE/DELETE on custody events">
          <form onSubmit={handleAddEvent} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[13px]">
            <select value={xType} onChange={(e) => setXType(e.target.value)} className="min-h-[38px] rounded-[6px] border border-[#DDD9CE] px-2.5 bg-white">
              {["TRANSFER", "LAB_CHECKIN", "EXAM", "RETURN", "HASH_CHECK", "SEALED"].map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <input value={xFrom} onChange={(e) => setXFrom(e.target.value)} placeholder="From party" className="min-h-[38px] rounded-[6px] border border-[#DDD9CE] px-2.5" required />
            <input value={xTo} onChange={(e) => setXTo(e.target.value)} placeholder="To party" className="min-h-[38px] rounded-[6px] border border-[#DDD9CE] px-2.5" required />
            <input value={xPurpose} onChange={(e) => setXPurpose(e.target.value)} placeholder="Purpose (min 3 chars)" className="min-h-[38px] rounded-[6px] border border-[#DDD9CE] px-2.5 sm:col-span-2" required />
            <input value={xSha} onChange={(e) => setXSha(e.target.value)} placeholder="Observed SHA-256 (optional)" className="min-h-[38px] rounded-[6px] border border-[#DDD9CE] px-2.5 font-mono text-[12px]" />
            <div className="sm:col-span-3 flex justify-end gap-2">
              <Button size="sm" variant="secondary" type="button" onClick={() => setXferDevId("")}>Cancel</Button>
              <Button size="sm" type="submit">Append Event</Button>
            </div>
          </form>
        </Panel>
      )}

      <Panel title="Append-Only Chain-of-Custody Log" subtitle={data.note}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12px]">
            <thead>
              <tr className="border-b border-[#DDD9CE] bg-[#FAF9F5] text-[11px] uppercase text-[#4B5563]">
                <th className="py-2 px-2.5">Event</th>
                <th className="py-2 px-2.5">From → To</th>
                <th className="py-2 px-2.5">Location / Seal</th>
                <th className="py-2 px-2.5">Purpose</th>
                <th className="py-2 px-2.5">Hash Check</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDEAE0]">
              {data.events.map((ev) => (
                <tr key={ev.event_id}>
                  <td className="py-2 px-2.5 font-mono font-bold text-[#0B1F3A]">{ev.event_type}</td>
                  <td className="py-2 px-2.5">{ev.from_party} → {ev.to_party}</td>
                  <td className="py-2 px-2.5 text-[#4B5563]">{ev.location} · {ev.seal_tag}</td>
                  <td className="py-2 px-2.5">{ev.purpose}</td>
                  <td className="py-2 px-2.5">
                    {ev.hash_match ? (
                      <span className="inline-flex items-center gap-1 text-[#166534] font-semibold"><ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" /> MATCH</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[#9B1C1C] font-semibold"><ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" /> MISMATCH</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
