import React, { useEffect, useState } from "react";
import { Building2, GitBranch, Lock, Plus, Share2, ShieldAlert } from "lucide-react";
import { apiFetch } from "../lib/api";
import { useAuth } from "./AuthContext";
import { Button, Panel, StatusBadge } from "../components/ui/Primitives";

interface StationRow {
  station_id: string;
  state_code: string;
  station_name: string;
  station_code: string | null;
  district: string;
  commissionerate_or_range: string;
  zone: string;
  jurisdiction_text: string;
  template_id: string;
  provisioned_template_version: string;
  modules_enabled: string[];
  is_active: boolean;
  data_origin: string;
  verification_status: string;
  config_version: number;
}

interface TemplateVer {
  version: string;
  is_latest: boolean;
  modules: string[];
  stages: string[];
  forms: string[];
  change_note: string;
  published_by: string;
}

interface CommonCase {
  case_id: string;
  case_ref: string;
  station_id: string;
  title: string;
  summary: string;
  template_version: string;
  current_stage: string;
  status: string;
  access_via: string;
  data_origin: string;
}

export function StationsPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<"stations" | "cases" | "template">("stations");
  const [stations, setStations] = useState<StationRow[]>([]);
  const [templates, setTemplates] = useState<TemplateVer[]>([]);
  const [cases, setCases] = useState<CommonCase[]>([]);
  const [adminCounts, setAdminCounts] = useState<Record<string, number> | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const [newId, setNewId] = useState("");
  const [newName, setNewName] = useState("");
  const [newDistrict, setNewDistrict] = useState("");
  const [caseStation, setCaseStation] = useState("");
  const [caseTitle, setCaseTitle] = useState("");
  const [shareCaseId, setShareCaseId] = useState("");
  const [shareTarget, setShareTarget] = useState("");
  const [shareReason, setShareReason] = useState("");

  const load = async () => {
    setErr("");
    try {
      const [st, tp, cs] = await Promise.all([
        apiFetch<{ stations: StationRow[] }>("/api/core/stations"),
        apiFetch<{ versions: TemplateVer[] }>("/api/core/templates"),
        apiFetch<{ cases: CommonCase[]; admin_metadata_counts?: Record<string, number> }>("/api/core/common-cases"),
      ]);
      setStations(st.stations || []);
      setTemplates(tp.versions || []);
      setCases(cs.cases || []);
      setAdminCounts(cs.admin_metadata_counts || null);
      if (!caseStation && st.stations?.length) setCaseStation(st.stations[0].station_id);
    } catch (ex: any) {
      setErr(ex?.message || "Failed to load station workspace");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const latestTpl = templates.find((t) => t.is_latest) || templates[0];

  const handleProvision = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    try {
      await apiFetch("/api/core/stations", {
        method: "POST",
        body: JSON.stringify({
          station_id: newId,
          state_code: "TN",
          station_name: newName,
          district: newDistrict,
          data_origin: "SYNTHETIC_DEMO",
        }),
      });
      setNewId("");
      setNewName("");
      setNewDistrict("");
      setMsg("Station provisioned from common template TPL-TN-CCPS (no codebase fork).");
      load();
    } catch (ex: any) {
      setErr(ex?.message || "Provision failed");
    }
  };

  const handleCreateCase = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    try {
      await apiFetch("/api/core/common-cases", {
        method: "POST",
        body: JSON.stringify({ station_id: caseStation, title: caseTitle }),
      });
      setCaseTitle("");
      setMsg("Case created and pinned to current template version.");
      load();
    } catch (ex: any) {
      setErr(ex?.message || "Case creation failed");
    }
  };

  const handleShare = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    try {
      await apiFetch(`/api/core/common-cases/${shareCaseId}/share`, {
        method: "POST",
        body: JSON.stringify({ to_station_id: shareTarget, share_type: "TEMPORARY_VIEW", reason: shareReason, expires_hours: 72 }),
      });
      setShareCaseId("");
      setShareTarget("");
      setShareReason("");
      setMsg("Time-bounded cross-station share granted & audited.");
      load();
    } catch (ex: any) {
      setErr(ex?.message || "Share failed");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-[20px] font-bold text-[#0B1F3A]">Tamil Nadu Standard Station Model</h1>
          <p className="text-[13px] text-[#4B5563]">
            One common application template (<code className="font-mono">TPL-TN-CCPS</code>) · Immutable <code className="font-mono">station_id</code> isolation · <code className="font-mono">state_code=TN</code> only (V1)
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <StatusBadge label="SYNTHETIC_DEMO" tone="warn" />
          <StatusBadge label="UNVERIFIED_MASTER" tone="info" />
        </div>
      </div>

      <div className="tab-strip">
        {[
          { id: "stations", label: `Stations (${stations.length})`, icon: Building2 },
          { id: "cases", label: `Isolated Cases (${cases.length})`, icon: Lock },
          { id: "template", label: `Common Template (${latestTpl?.version || "1.0.0"})`, icon: GitBranch },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`min-h-[40px] px-3 rounded-[6px] text-[13px] font-semibold flex items-center gap-1.5 border ${
                tab === t.id
                  ? "bg-[#0B1F3A] text-white border-[#0B1F3A]"
                  : "bg-white text-[#0B1F3A] border-[#DDD9CE] hover:bg-[#FAF9F5]"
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

      {tab === "stations" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {stations.map((s) => (
              <Panel
                key={s.station_id}
                title={s.station_name}
                subtitle={`Immutable ID: ${s.station_id}`}
                action={
                  <>
                    <StatusBadge label={s.verification_status} tone={s.verification_status === "VERIFIED" ? "ok" : "warn"} />
                    <StatusBadge label={`v${s.provisioned_template_version}`} tone="neutral" />
                  </>
                }
              >
                <div className="text-[13px] space-y-2">
                  <div className="grid grid-cols-2 gap-2 text-[12px]">
                    <div><span className="text-[#4B5563]">District:</span> <strong>{s.district}</strong></div>
                    <div><span className="text-[#4B5563]">Zone:</span> <strong>{s.zone || "—"}</strong></div>
                    <div><span className="text-[#4B5563]">Range/Comm:</span> <strong>{s.commissionerate_or_range || "—"}</strong></div>
                    <div><span className="text-[#4B5563]">Official Code:</span> <strong>{s.station_code || "UNVERIFIED"}</strong></div>
                    <div><span className="text-[#4B5563]">Config Rev:</span> <strong>#{s.config_version}</strong></div>
                    <div><span className="text-[#4B5563]">Modules:</span> <strong>{s.modules_enabled.length} standard</strong></div>
                  </div>
                  <p className="text-[12px] text-[#4B5563] border-t border-[#EDEAE0] pt-2">{s.jurisdiction_text}</p>
                </div>
              </Panel>
            ))}
          </div>

          {user?.role === "ADMIN" && (
            <Panel title="Provision New TN Station (Config Only — No Code Fork)">
              <form onSubmit={handleProvision} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input value={newId} onChange={(e) => setNewId(e.target.value)} placeholder="SYN-TN-CBE-01" className="min-h-[42px] rounded-[6px] border border-[#DDD9CE] px-3 text-[14px]" required />
                <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Display Station Name" className="min-h-[42px] rounded-[6px] border border-[#DDD9CE] px-3 text-[14px]" required />
                <input value={newDistrict} onChange={(e) => setNewDistrict(e.target.value)} placeholder="TN District" className="min-h-[42px] rounded-[6px] border border-[#DDD9CE] px-3 text-[14px]" required />
                <Button type="submit"><Plus className="w-4 h-4" aria-hidden="true" /> Provision TN</Button>
              </form>
            </Panel>
          )}
        </div>
      )}

      {tab === "cases" && (
        <div className="space-y-4">
          {adminCounts && (
            <Panel className="bg-[#FDF8EC] border-[#E7D3A3]">
              <div className="flex items-start gap-2 text-[13px] text-[#854D0E]">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <strong>Backend RBAC Enforcement (§32.5):</strong> Central <code className="font-mono">ADMIN</code> receives station metadata counts only — raw case content is blocked (<code className="font-mono">403</code>).
                  <div className="mt-2 flex flex-wrap gap-2">
                    {Object.entries(adminCounts).map(([sid, cnt]) => (
                      <StatusBadge key={sid} label={`${sid}: ${cnt}`} tone="warn" />
                    ))}
                  </div>
                </div>
              </div>
            </Panel>
          )}

          <div className="space-y-2">
            {cases.map((c) => (
              <Panel key={c.case_id}>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[12px] font-bold text-[#0B1F3A]">{c.case_ref}</span>
                      <StatusBadge label={c.station_id} tone="neutral" />
                      <StatusBadge label={c.access_via} tone={c.access_via === "CROSS_STATION_SHARE" ? "warn" : "info"} />
                      <StatusBadge label={`tpl v${c.template_version}`} tone="neutral" />
                    </div>
                    <h3 className="text-[14px] font-semibold text-[#111827] mt-1">{c.title}</h3>
                    <p className="text-[12px] text-[#4B5563]">{c.summary}</p>
                  </div>
                  <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
                    <StatusBadge label={c.current_stage} tone={c.status === "CLOSED" ? "ok" : "info"} />
                    {["SUPERVISOR", "INVESTIGATING_OFFICER"].includes(user?.role || "") && c.access_via === "STATION_SCOPE" && (
                      <button
                        type="button"
                        onClick={() => setShareCaseId(c.case_id)}
                        className="text-[12px] text-[#0B1F3A] font-semibold flex items-center gap-1 hover:underline"
                      >
                        <Share2 className="w-3.5 h-3.5" aria-hidden="true" /> Share cross-station
                      </button>
                    )}
                  </div>
                </div>
              </Panel>
            ))}
          </div>

          {shareCaseId && (
            <Panel title="Grant Time-Bounded Cross-Station Share (Audited)">
              <form onSubmit={handleShare} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input value={shareTarget} onChange={(e) => setShareTarget(e.target.value)} placeholder="Target station_id (e.g. SYN-TN-CHN-01)" className="min-h-[42px] rounded-[6px] border border-[#DDD9CE] px-3 text-[14px]" required />
                <input value={shareReason} onChange={(e) => setShareReason(e.target.value)} placeholder="Authorised reason (min 5 chars)" className="min-h-[42px] rounded-[6px] border border-[#DDD9CE] px-3 text-[14px] sm:col-span-2" required />
                <Button type="submit">Grant 72h Share</Button>
              </form>
            </Panel>
          )}

          {["INVESTIGATING_OFFICER", "PATROL_ANALYST", "SUPERVISOR"].includes(user?.role || "") && stations.length > 0 && (
            <Panel title="File Case in Assigned Station (Pinned to Latest Template)">
              <form onSubmit={handleCreateCase} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <select value={caseStation} onChange={(e) => setCaseStation(e.target.value)} className="min-h-[42px] rounded-[6px] border border-[#DDD9CE] px-3 text-[14px] bg-white">
                  {stations.map((s) => (
                    <option key={s.station_id} value={s.station_id}>{s.station_id}</option>
                  ))}
                </select>
                <input value={caseTitle} onChange={(e) => setCaseTitle(e.target.value)} placeholder="Case title (synthetic demo only)" className="min-h-[42px] rounded-[6px] border border-[#DDD9CE] px-3 text-[14px] sm:col-span-2" required />
                <Button type="submit"><Plus className="w-4 h-4" aria-hidden="true" /> Create Case</Button>
              </form>
            </Panel>
          )}
        </div>
      )}

      {tab === "template" && latestTpl && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <Panel title="15 Standard Modules (§32.3)">
            <ol className="list-decimal list-inside text-[12px] space-y-1 text-[#111827]">
              {latestTpl.modules.map((m) => <li key={m} className="font-mono break-all">{m}</li>)}
            </ol>
          </Panel>
          <Panel title="12 Lifecycle Stages (§32.4)">
            <ol className="list-decimal list-inside text-[12px] space-y-1 text-[#111827]">
              {latestTpl.stages.map((s) => <li key={s} className="font-mono break-all">{s}</li>)}
            </ol>
          </Panel>
          <Panel title="13 Versioned Forms (§32.4)">
            <ol className="list-decimal list-inside text-[12px] space-y-1 text-[#111827]">
              {latestTpl.forms.map((f) => <li key={f} className="font-mono break-all">{f}</li>)}
            </ol>
          </Panel>
        </div>
      )}
    </div>
  );
}
