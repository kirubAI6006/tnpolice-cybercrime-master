import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Building2,
  CheckCheck,
  Download,
  FileText,
  GitBranch,
  Lock,
  Plus,
  Share2,
  ShieldAlert,
} from "lucide-react";
import { apiDownload, apiFetch } from "../lib/api";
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

interface StationMetric {
  station_id: string;
  station_name: string;
  district: string;
  data_origin: string;
  verification_status: string;
  template_version_provisioned: string;
  cases_total: number;
  cases_open: number;
  cases_closed: number;
  tasks_total: number;
  tasks_open: number;
  tasks_overdue: number;
  tasks_escalated: number;
  tasks_done: number;
  forms_total: number;
  forms_draft: number;
  forms_submitted: number;
  forms_approved: number;
  notifications_unread: number;
  critical_alerts: number;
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

interface TaskRow {
  task_id: string;
  station_id: string;
  case_ref: string | null;
  title: string;
  description: string;
  task_type: string;
  priority: string;
  assignee_username: string | null;
  status: string;
  escalated: boolean;
  sla_status: string;
  due_at: string | null;
}

interface NotifRow {
  notif_id: string;
  station_id: string;
  severity: string;
  category: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

interface FormRow {
  form_id: string;
  case_ref: string;
  form_type: string;
  template_version: string;
  revision_no: number;
  payload: Record<string, string>;
  status: string;
  submitted_by: string | null;
  approved_by: string | null;
}

type TabId = "metrics" | "stations" | "cases" | "tasks" | "notifications" | "template";

export function StationsPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const urlTab = (params.get("tab") || "metrics") as TabId;
  const [tab, setTabState] = useState<TabId>(urlTab);
  const setTab = (next: TabId) => {
    setTabState(next);
    setParams({ tab: next }, { replace: true });
  };
  useEffect(() => {
    if (["metrics", "stations", "cases", "tasks", "notifications", "template"].includes(urlTab)) {
      setTabState(urlTab);
    }
  }, [urlTab]);
  const [stations, setStations] = useState<StationRow[]>([]);
  const [metrics, setMetrics] = useState<StationMetric[]>([]);
  const [scopeMode, setScopeMode] = useState("");
  const [templates, setTemplates] = useState<TemplateVer[]>([]);
  const [cases, setCases] = useState<CommonCase[]>([]);
  const [adminCounts, setAdminCounts] = useState<Record<string, number> | null>(null);
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [notifs, setNotifs] = useState<NotifRow[]>([]);
  const [unread, setUnread] = useState(0);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Provision / case / share / task / form states
  const [newId, setNewId] = useState("");
  const [newName, setNewName] = useState("");
  const [newDistrict, setNewDistrict] = useState("");
  const [caseStation, setCaseStation] = useState("");
  const [caseTitle, setCaseTitle] = useState("");
  const [shareCaseId, setShareCaseId] = useState("");
  const [shareTarget, setShareTarget] = useState("");
  const [shareReason, setShareReason] = useState("");

  const [taskStation, setTaskStation] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskPriority, setTaskPriority] = useState("HIGH");
  const [taskDueHours, setTaskDueHours] = useState("24");

  const [activeCaseForForms, setActiveCaseForForms] = useState<CommonCase | null>(null);
  const [caseForms, setCaseForms] = useState<FormRow[]>([]);
  const [newFormType, setNewFormType] = useState("COMPLAINT_INTELLIGENCE_INTAKE");
  const [newFormNotes, setNewFormNotes] = useState("");

  const load = async () => {
    setErr("");
    try {
      const [st, tp, cs, mt, tk, nf] = await Promise.all([
        apiFetch<{ stations: StationRow[] }>("/api/core/stations"),
        apiFetch<{ versions: TemplateVer[] }>("/api/core/templates"),
        apiFetch<{ cases: CommonCase[]; admin_metadata_counts?: Record<string, number> }>("/api/core/common-cases"),
        apiFetch<{ scope_mode: string; stations: StationMetric[] }>("/api/core/stations/metrics"),
        apiFetch<{ tasks: TaskRow[] }>("/api/core/station-tasks"),
        apiFetch<{ unread_count: number; notifications: NotifRow[] }>("/api/core/notifications"),
      ]);
      setStations(st.stations || []);
      setTemplates(tp.versions || []);
      setCases(cs.cases || []);
      setAdminCounts(cs.admin_metadata_counts || null);
      setMetrics(mt.stations || []);
      setScopeMode(mt.scope_mode || "");
      setTasks(tk.tasks || []);
      setNotifs(nf.notifications || []);
      setUnread(nf.unread_count || 0);
      if (!caseStation && st.stations?.length) setCaseStation(st.stations[0].station_id);
      if (!taskStation && st.stations?.length) setTaskStation(st.stations[0].station_id);
    } catch (ex: any) {
      setErr(ex?.message || "Failed to load station workspace");
    }
  };

  const loadForms = async (c: CommonCase) => {
    setActiveCaseForForms(c);
    setErr("");
    try {
      const res = await apiFetch<{ forms: FormRow[] }>(`/api/core/common-cases/${c.case_id}/forms`);
      setCaseForms(res.forms || []);
    } catch (ex: any) {
      setErr(ex?.message || "Failed to load forms");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const latestTpl = templates.find((t) => t.is_latest) || templates[0];

  const handleProvision = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(""); setErr("");
    try {
      await apiFetch("/api/core/stations", {
        method: "POST",
        body: JSON.stringify({ station_id: newId, state_code: "TN", station_name: newName, district: newDistrict, data_origin: "SYNTHETIC_DEMO" }),
      });
      setNewId(""); setNewName(""); setNewDistrict("");
      setMsg("Station provisioned from common template TPL-TN-CCPS (no codebase fork).");
      load();
    } catch (ex: any) { setErr(ex?.message || "Provision failed"); }
  };

  const handleCreateCase = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(""); setErr("");
    try {
      await apiFetch("/api/core/common-cases", { method: "POST", body: JSON.stringify({ station_id: caseStation, title: caseTitle }) });
      setCaseTitle("");
      setMsg("Case created and pinned to current template version.");
      load();
    } catch (ex: any) { setErr(ex?.message || "Case creation failed"); }
  };

  const handleShare = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(""); setErr("");
    try {
      await apiFetch(`/api/core/common-cases/${shareCaseId}/share`, {
        method: "POST",
        body: JSON.stringify({ to_station_id: shareTarget, share_type: "TEMPORARY_VIEW", reason: shareReason, expires_hours: 72 }),
      });
      setShareCaseId(""); setShareTarget(""); setShareReason("");
      setMsg("Time-bounded cross-station share granted & audited.");
      load();
    } catch (ex: any) { setErr(ex?.message || "Share failed"); }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(""); setErr("");
    try {
      await apiFetch("/api/core/station-tasks", {
        method: "POST",
        body: JSON.stringify({
          station_id: taskStation,
          title: taskTitle,
          priority: taskPriority,
          due_hours: Number(taskDueHours) || 24,
          assignee_username: user?.username,
        }),
      });
      setTaskTitle("");
      setMsg("Station task created & notification dispatched.");
      load();
    } catch (ex: any) { setErr(ex?.message || "Task creation failed"); }
  };

  const handleEscalateTask = async (taskId: string) => {
    setMsg(""); setErr("");
    try {
      await apiFetch(`/api/core/station-tasks/${taskId}/escalate`, {
        method: "POST",
        body: JSON.stringify({ reason: "Supervisory SLA escalation triggered from console" }),
      });
      setMsg("Task escalated & CRITICAL alert dispatched.");
      load();
    } catch (ex: any) { setErr(ex?.message || "Escalation failed"); }
  };

  const handleTaskDone = async (taskId: string) => {
    setMsg(""); setErr("");
    try {
      await apiFetch(`/api/core/station-tasks/${taskId}`, { method: "PATCH", body: JSON.stringify({ status: "DONE" }) });
      setMsg("Task marked DONE.");
      load();
    } catch (ex: any) { setErr(ex?.message || "Update failed"); }
  };

  const handleRunSlaCheck = async () => {
    setMsg(""); setErr("");
    try {
      const r = await apiFetch<{ overdue_found: number; alerts_emitted: number }>("/api/core/station-tasks/check-sla", { method: "POST" });
      setMsg(`SLA check complete: ${r.overdue_found} overdue found, ${r.alerts_emitted} new alert(s) emitted.`);
      load();
    } catch (ex: any) { setErr(ex?.message || "SLA check failed"); }
  };

  const handleCreateForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCaseForForms) return;
    setMsg(""); setErr("");
    try {
      await apiFetch(`/api/core/common-cases/${activeCaseForForms.case_id}/forms`, {
        method: "POST",
        body: JSON.stringify({ form_type: newFormType, payload: { notes: newFormNotes, officer: user?.username || "" } }),
      });
      setNewFormNotes("");
      setMsg(`Form created & pinned to historical template v${activeCaseForForms.template_version}.`);
      loadForms(activeCaseForForms);
      load();
    } catch (ex: any) { setErr(ex?.message || "Form creation failed"); }
  };

  const handleFormAction = async (formId: string, action: "submit" | "approve") => {
    setMsg(""); setErr("");
    try {
      await apiFetch(`/api/core/forms/${formId}/${action}`, { method: "POST" });
      setMsg(`Form ${action === "submit" ? "submitted" : "approved (immutable)"}.`);
      if (activeCaseForForms) loadForms(activeCaseForForms);
      load();
    } catch (ex: any) { setErr(ex?.message || `Form ${action} failed`); }
  };

  const tabs: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "metrics", label: "Metrics", icon: BarChart3 },
    { id: "stations", label: `Stations (${stations.length})`, icon: Building2 },
    { id: "cases", label: `Cases & Forms (${cases.length})`, icon: Lock },
    { id: "tasks", label: `Tasks & SLA (${tasks.length})`, icon: AlertTriangle },
    { id: "notifications", label: `Inbox (${unread})`, icon: Bell },
    { id: "template", label: `Template (v${latestTpl?.version || "1.0.0"})`, icon: GitBranch },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-[20px] font-bold text-[#0B1F3A]">TN Station Operations & Common Template</h1>
          <p className="text-[13px] text-[#4B5563]">
            Phase 2 Operations · <code className="font-mono">TPL-TN-CCPS</code> · Immutable <code className="font-mono">station_id</code> · <code className="font-mono">state_code=TN</code>
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <StatusBadge label="SYNTHETIC_DEMO" tone="warn" />
          <StatusBadge label={scopeMode || "SCOPED"} tone="info" />
        </div>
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

      {tab === "metrics" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {metrics.map((m) => (
            <Panel
              key={m.station_id}
              title={m.station_name}
              subtitle={`${m.station_id} · ${m.district} · Template v${m.template_version_provisioned}`}
              action={<StatusBadge label={m.verification_status} tone={m.verification_status === "VERIFIED" ? "ok" : "warn"} />}
            >
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div className="rounded-[6px] border border-[#EDEAE0] bg-[#FAF9F5] p-2">
                  <div className="text-[18px] font-bold text-[#0B1F3A] tabular-nums">{m.cases_open}</div>
                  <div className="text-[11px] text-[#4B5563]">Open Cases</div>
                </div>
                <div className="rounded-[6px] border border-[#EDEAE0] bg-[#FAF9F5] p-2">
                  <div className={`text-[18px] font-bold tabular-nums ${m.tasks_overdue > 0 ? "text-[#9B1C1C]" : "text-[#0B1F3A]"}`}>{m.tasks_overdue}</div>
                  <div className="text-[11px] text-[#4B5563]">Overdue SLA</div>
                </div>
                <div className="rounded-[6px] border border-[#EDEAE0] bg-[#FAF9F5] p-2">
                  <div className="text-[18px] font-bold text-[#0B1F3A] tabular-nums">{m.forms_submitted}/{m.forms_approved}</div>
                  <div className="text-[11px] text-[#4B5563]">Forms Sub/App</div>
                </div>
                <div className="rounded-[6px] border border-[#EDEAE0] bg-[#FAF9F5] p-2">
                  <div className={`text-[18px] font-bold tabular-nums ${m.critical_alerts > 0 ? "text-[#9B1C1C]" : "text-[#0B1F3A]"}`}>{m.critical_alerts}</div>
                  <div className="text-[11px] text-[#4B5563]">Critical Alerts</div>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-[#4B5563]">
                <span>Tasks total: <strong>{m.tasks_total}</strong></span>
                <span>Escalated: <strong>{m.tasks_escalated}</strong></span>
                <span>Unread inbox: <strong>{m.notifications_unread}</strong></span>
                <span>Origin: <strong>{m.data_origin}</strong></span>
              </div>
            </Panel>
          ))}
        </div>
      )}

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
                <div className="grid grid-cols-2 gap-2 text-[12px]">
                  <div><span className="text-[#4B5563]">District:</span> <strong>{s.district}</strong></div>
                  <div><span className="text-[#4B5563]">Zone:</span> <strong>{s.zone || "—"}</strong></div>
                  <div><span className="text-[#4B5563]">Official Code:</span> <strong>{s.station_code || "UNVERIFIED"}</strong></div>
                  <div><span className="text-[#4B5563]">Config Rev:</span> <strong>#{s.config_version}</strong></div>
                </div>
                <p className="text-[12px] text-[#4B5563] border-t border-[#EDEAE0] pt-2 mt-2">{s.jurisdiction_text}</p>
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
                  <strong>Backend RBAC (§32.5):</strong> Central <code className="font-mono">ADMIN</code> receives counts only (<code className="font-mono">403</code> on case/form content).
                  <div className="mt-2 flex flex-wrap gap-2">
                    {Object.entries(adminCounts).map(([sid, cnt]) => <StatusBadge key={sid} label={`${sid}: ${cnt}`} tone="warn" />)}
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
                    <div className="flex flex-wrap gap-2">
                      <Link
                        to={`/financial?case_id=${encodeURIComponent(c.case_id)}`}
                        className="text-[12px] text-[#9B1C1C] font-semibold flex items-center gap-1 hover:underline"
                      >
                        <GitBranch className="w-3.5 h-3.5" aria-hidden="true" /> Trail Layers
                      </Link>
                      <button type="button" onClick={() => loadForms(c)} className="text-[12px] text-[#0B1F3A] font-semibold flex items-center gap-1 hover:underline">
                        <FileText className="w-3.5 h-3.5" aria-hidden="true" /> Forms
                      </button>
                      {["SUPERVISOR", "INVESTIGATING_OFFICER"].includes(user?.role || "") && c.access_via === "STATION_SCOPE" && (
                        <button type="button" onClick={() => setShareCaseId(c.case_id)} className="text-[12px] text-[#0B1F3A] font-semibold flex items-center gap-1 hover:underline">
                          <Share2 className="w-3.5 h-3.5" aria-hidden="true" /> Share
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </Panel>
            ))}
          </div>

          {activeCaseForForms && (
            <Panel
              title={`Versioned Forms — ${activeCaseForForms.case_ref}`}
              subtitle={`Pinned historical template: v${activeCaseForForms.template_version} (publishing newer templates never rewrites these forms)`}
              action={<Button variant="secondary" size="sm" onClick={() => setActiveCaseForForms(null)}>Close</Button>}
            >
              <div className="space-y-3">
                {caseForms.map((f) => (
                  <div key={f.form_id} className="rounded-[6px] border border-[#DDD9CE] p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[12px] font-bold text-[#0B1F3A]">{f.form_type}</span>
                        <StatusBadge label={f.status} />
                        <StatusBadge label={`tpl v${f.template_version} · rev#${f.revision_no}`} tone="neutral" />
                      </div>
                      <p className="text-[12px] text-[#4B5563] mt-1 break-words">{JSON.stringify(f.payload)}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5 shrink-0">
                      {f.status === "DRAFT" && (
                        <Button size="sm" variant="secondary" onClick={() => handleFormAction(f.form_id, "submit")}>Submit</Button>
                      )}
                      {f.status === "SUBMITTED" && ["SUPERVISOR", "LEGAL_CELL"].includes(user?.role || "") && (
                        <Button size="sm" onClick={() => handleFormAction(f.form_id, "approve")}>Approve</Button>
                      )}
                      <Button size="sm" variant="secondary" onClick={() => apiDownload(`/api/core/forms/${f.form_id}/export?fmt=pdf`, `${f.case_ref}_${f.form_type}_v${f.template_version}.pdf`)}>
                        <Download className="w-3.5 h-3.5" aria-hidden="true" /> PDF
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => apiDownload(`/api/core/forms/${f.form_id}/export?fmt=pdf&redacted=true`, `${f.case_ref}_${f.form_type}_v${f.template_version}_REDACTED.pdf`)}>
                        Redacted
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => apiDownload(`/api/core/forms/${f.form_id}/export?fmt=docx`, `${f.case_ref}_${f.form_type}_v${f.template_version}.docx`)}>
                        DOCX
                      </Button>
                    </div>
                  </div>
                ))}

                {["INVESTIGATING_OFFICER", "PATROL_ANALYST", "SUPERVISOR", "LEGAL_CELL"].includes(user?.role || "") && (
                  <form onSubmit={handleCreateForm} className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-[#EDEAE0]">
                    <select value={newFormType} onChange={(e) => setNewFormType(e.target.value)} className="min-h-[42px] rounded-[6px] border border-[#DDD9CE] px-2 text-[13px] bg-white">
                      {(latestTpl?.forms || []).map((ft) => <option key={ft} value={ft}>{ft}</option>)}
                    </select>
                    <input value={newFormNotes} onChange={(e) => setNewFormNotes(e.target.value)} placeholder="Form notes / summary (synthetic)" className="min-h-[42px] rounded-[6px] border border-[#DDD9CE] px-3 text-[14px] sm:col-span-2" required />
                    <Button type="submit"><Plus className="w-4 h-4" aria-hidden="true" /> Add Form</Button>
                  </form>
                )}
              </div>
            </Panel>
          )}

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
            <Panel title="File Case in Assigned Station">
              <form onSubmit={handleCreateCase} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <select value={caseStation} onChange={(e) => setCaseStation(e.target.value)} className="min-h-[42px] rounded-[6px] border border-[#DDD9CE] px-3 text-[14px] bg-white">
                  {stations.map((s) => <option key={s.station_id} value={s.station_id}>{s.station_id}</option>)}
                </select>
                <input value={caseTitle} onChange={(e) => setCaseTitle(e.target.value)} placeholder="Case title (synthetic demo only)" className="min-h-[42px] rounded-[6px] border border-[#DDD9CE] px-3 text-[14px] sm:col-span-2" required />
                <Button type="submit"><Plus className="w-4 h-4" aria-hidden="true" /> Create Case</Button>
              </form>
            </Panel>
          )}
        </div>
      )}

      {tab === "tasks" && (
        <div className="space-y-4">
          <div className="flex flex-wrap justify-between items-center gap-2">
            <p className="text-[13px] text-[#4B5563]">Station-isolated tasks with SLA overdue detection & audited escalations.</p>
            <Button variant="secondary" size="sm" onClick={handleRunSlaCheck}>Run SLA Check</Button>
          </div>
          <div className="space-y-2">
            {tasks.map((t) => (
              <Panel key={t.task_id}>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge label={t.station_id} tone="neutral" />
                      <StatusBadge label={t.priority} tone={t.priority === "CRITICAL" ? "critical" : t.priority === "HIGH" ? "warn" : "info"} />
                      <StatusBadge label={t.sla_status} tone={t.sla_status === "OVERDUE" ? "critical" : t.sla_status === "COMPLETED" ? "ok" : "warn"} />
                      <StatusBadge label={t.status} />
                    </div>
                    <h3 className="text-[14px] font-semibold text-[#111827] mt-1">{t.title}</h3>
                    <p className="text-[12px] text-[#4B5563]">{t.description || t.task_type} {t.case_ref ? `· ${t.case_ref}` : ""}</p>
                  </div>
                  {t.status !== "DONE" && (
                    <div className="flex flex-wrap gap-1.5 shrink-0">
                      <Button size="sm" variant="secondary" onClick={() => handleTaskDone(t.task_id)}>Mark Done</Button>
                      {!t.escalated && (
                        <Button size="sm" variant="danger" onClick={() => handleEscalateTask(t.task_id)}>Escalate</Button>
                      )}
                    </div>
                  )}
                </div>
              </Panel>
            ))}
          </div>
          {["INVESTIGATING_OFFICER", "PATROL_ANALYST", "SUPERVISOR"].includes(user?.role || "") && stations.length > 0 && (
            <Panel title="Create Station Task">
              <form onSubmit={handleCreateTask} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                <select value={taskStation} onChange={(e) => setTaskStation(e.target.value)} className="min-h-[42px] rounded-[6px] border border-[#DDD9CE] px-2 text-[13px] bg-white">
                  {stations.map((s) => <option key={s.station_id} value={s.station_id}>{s.station_id}</option>)}
                </select>
                <input value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="Task title" className="min-h-[42px] rounded-[6px] border border-[#DDD9CE] px-3 text-[14px] sm:col-span-2" required />
                <select value={taskPriority} onChange={(e) => setTaskPriority(e.target.value)} className="min-h-[42px] rounded-[6px] border border-[#DDD9CE] px-2 text-[13px] bg-white">
                  {["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
                <Button type="submit"><Plus className="w-4 h-4" aria-hidden="true" /> Add Task ({taskDueHours}h)</Button>
              </form>
              <div className="mt-2 flex items-center gap-2 text-[12px] text-[#4B5563]">
                <label htmlFor="task-due-hrs">SLA due (hours):</label>
                <input id="task-due-hrs" type="number" min={1} max={720} value={taskDueHours} onChange={(e) => setTaskDueHours(e.target.value)} className="w-20 min-h-[32px] rounded-[6px] border border-[#DDD9CE] px-2" />
              </div>
            </Panel>
          )}
        </div>
      )}

      {tab === "notifications" && (
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <p className="text-[13px] text-[#4B5563]">Unread alerts: <strong>{unread}</strong></p>
            <Button
              size="sm"
              variant="secondary"
              onClick={async () => {
                await apiFetch("/api/core/notifications/read-all", { method: "POST" });
                load();
              }}
            >
              <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" /> Mark all read
            </Button>
          </div>
          {notifs.map((n) => (
            <Panel key={n.notif_id} className={n.is_read ? "opacity-75" : "border-[#0B1F3A]"}>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <div className="flex flex-wrap gap-1.5 items-center">
                    <StatusBadge label={n.severity} tone={n.severity === "CRITICAL" ? "critical" : n.severity === "WARN" ? "warn" : "info"} />
                    <StatusBadge label={n.station_id} tone="neutral" />
                    <span className="text-[11px] font-mono text-[#4B5563]">{n.category}</span>
                  </div>
                  <h3 className="text-[14px] font-semibold text-[#111827] mt-1">{n.title}</h3>
                  <p className="text-[12px] text-[#4B5563]">{n.message}</p>
                </div>
                {!n.is_read && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      await apiFetch(`/api/core/notifications/${n.notif_id}/read`, { method: "POST" });
                      load();
                    }}
                  >
                    Mark read
                  </Button>
                )}
              </div>
            </Panel>
          ))}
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
