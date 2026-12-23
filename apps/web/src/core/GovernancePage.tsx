import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { CheckCircle2, Globe, MessageSquareText, Plus, ShieldCheck, Users } from "lucide-react";
import { apiFetch } from "../lib/api";
import { useAuth } from "./AuthContext";
import { Button, Panel, StatusBadge } from "../components/ui/Primitives";

interface Consult {
  ticket_id: string;
  station_id: string;
  case_ref: string | null;
  domain: string;
  priority: string;
  question: string;
  status: string;
  opinion_text: string | null;
  citations_ref: string | null;
  requested_by: string;
  answered_by: string | null;
}

interface ValRun {
  run_id: string;
  form_id: string;
  case_ref: string;
  stage_trigger: string;
  verdict: string;
  issues: { code: string; severity: string; detail: string }[];
  content_sha256: string;
  template_version: string;
  triggered_by: string;
}

interface CitizenSub {
  sub_id: string;
  tracking_code: string;
  district: string;
  category: string;
  summary: string;
  status: string;
  internal_triage_note: string | null;
  data_origin: string;
}

interface Advisory {
  adv_id: string;
  title: string;
  category: string;
  body: string;
  status: string;
  created_by: string;
  approved_by: string | null;
}

interface Expert {
  expert_id: string;
  display_name: string;
  specialty: string;
  unit_name: string;
  routing_channel: string;
  verification_status: string;
}

type TabId = "consults" | "validation" | "citizen" | "experts";

export function GovernancePage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const urlTab = (params.get("tab") || "consults") as TabId;
  const [tab, setTabState] = useState<TabId>(urlTab);
  const setTab = (next: TabId) => {
    setTabState(next);
    setParams({ tab: next }, { replace: true });
  };
  useEffect(() => {
    if (["consults", "validation", "citizen", "experts"].includes(urlTab)) {
      setTabState(urlTab);
    }
  }, [urlTab]);
  const [consults, setConsults] = useState<Consult[]>([]);
  const [runs, setRuns] = useState<ValRun[]>([]);
  const [subs, setSubs] = useState<CitizenSub[]>([]);
  const [advs, setAdvs] = useState<Advisory[]>([]);
  const [experts, setExperts] = useState<Expert[]>([]);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const [qStation, setQStation] = useState("SYN-TN-CHN-01");
  const [qDomain, setQDomain] = useState("LEGAL");
  const [qText, setQText] = useState("");
  const [ansTicket, setAnsTicket] = useState("");
  const [ansText, setAnsText] = useState("");
  const [ansCite, setAnsCite] = useState("");
  const [advTitle, setAdvTitle] = useState("");
  const [advBody, setAdvBody] = useState("");

  const load = async () => {
    setErr("");
    try {
      const [c, v, a, e] = await Promise.all([
        apiFetch<{ consultations: Consult[] }>("/api/core/consultations"),
        apiFetch<{ runs: ValRun[] }>("/api/core/report-validations"),
        apiFetch<{ advisories: Advisory[] }>("/api/core/advisories"),
        apiFetch<{ experts: Expert[] }>("/api/core/experts"),
      ]);
      setConsults(c.consultations || []);
      setRuns(v.runs || []);
      setAdvs(a.advisories || []);
      setExperts(e.experts || []);
      if (["PATROL_ANALYST", "INVESTIGATING_OFFICER", "SUPERVISOR", "LEGAL_CELL"].includes(user?.role || "")) {
        const s = await apiFetch<{ submissions: CitizenSub[] }>("/api/core/citizen-submissions");
        setSubs(s.submissions || []);
      }
    } catch (ex: any) {
      setErr(ex?.message || "Failed to load governance data");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleOpenConsult = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(""); setErr("");
    try {
      await apiFetch("/api/core/consultations", { method: "POST", body: JSON.stringify({ station_id: qStation, domain: qDomain, priority: "HIGH", question: qText }) });
      setQText(""); setMsg("Consultation ticket opened & audited."); load();
    } catch (ex: any) { setErr(ex?.message || "Open consult failed"); }
  };

  const handleAnswer = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(""); setErr("");
    try {
      await apiFetch(`/api/core/consultations/${ansTicket}/answer`, { method: "POST", body: JSON.stringify({ opinion_text: ansText, citations_ref: ansCite }) });
      setAnsTicket(""); setAnsText(""); setAnsCite(""); setMsg("Cited opinion posted & station notified."); load();
    } catch (ex: any) { setErr(ex?.message || "Answer failed"); }
  };

  const handleCreateAdv = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(""); setErr("");
    try {
      await apiFetch("/api/core/advisories", { method: "POST", body: JSON.stringify({ title: advTitle, category: "CYBER_SAFETY", body: advBody, lang: "en" }) });
      setAdvTitle(""); setAdvBody(""); setMsg("Draft advisory saved (hidden from public until second-person approval)."); load();
    } catch (ex: any) { setErr(ex?.message || "Create advisory failed"); }
  };

  const tabs: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "consults", label: `Legal/Forensic (${consults.length})`, icon: MessageSquareText },
    { id: "validation", label: `AI Validation (${runs.length})`, icon: CheckCircle2 },
    { id: "citizen", label: `Citizen & Feed (${subs.length}/${advs.length})`, icon: Globe },
    { id: "experts", label: `Experts (${experts.length})`, icon: Users },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-[20px] font-bold text-[#0B1F3A]">Governance & Coordination (Phase 7)</h1>
          <p className="text-[13px] text-[#4B5563]">
            Cited Consultations · Auto-Revalidating Report Checks · Citizen Intake Triage · Specialist Routing
          </p>
        </div>
        <StatusBadge label="HUMAN_APPROVAL_REQUIRED" tone="warn" />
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

      {tab === "consults" && (
        <div className="space-y-3">
          {consults.map((t) => (
            <Panel
              key={t.ticket_id}
              title={`${t.domain} Consultation ${t.case_ref ? `· ${t.case_ref}` : ""}`}
              subtitle={`${t.station_id} · Requested by ${t.requested_by}`}
              action={<StatusBadge label={t.status} tone={t.status === "ANSWERED" ? "ok" : "warn"} />}
            >
              <p className="text-[13px] text-[#111827]">{t.question}</p>
              {t.opinion_text && (
                <div className="mt-2 rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] p-2.5 text-[12px] space-y-1">
                  <div className="font-semibold text-[#166534]">Cited Opinion ({t.answered_by}):</div>
                  <p className="text-[#111827]">{t.opinion_text}</p>
                  <p className="font-mono text-[11px] text-[#4B5563]">Ref: {t.citations_ref}</p>
                </div>
              )}
              {t.status === "OPEN" && ["LEGAL_CELL", "LEGAL_REVIEWER", "SUPERVISOR"].includes(user?.role || "") && (
                <Button size="sm" variant="secondary" className="mt-2" onClick={() => setAnsTicket(t.ticket_id)}>Answer Ticket</Button>
              )}
            </Panel>
          ))}

          {ansTicket && (
            <Panel title="Submit Cited Specialist Opinion">
              <form onSubmit={handleAnswer} className="space-y-2">
                <textarea value={ansText} onChange={(e) => setAnsText(e.target.value)} rows={2} placeholder="Opinion text (no automated guilt assertion)" className="w-full rounded-[6px] border border-[#DDD9CE] p-2 text-[13px]" required />
                <div className="flex flex-wrap gap-2">
                  <input value={ansCite} onChange={(e) => setAnsCite(e.target.value)} placeholder="Mandatory citation / SOP reference" className="flex-1 min-h-[40px] rounded-[6px] border border-[#DDD9CE] px-3 text-[13px]" required />
                  <Button type="submit" size="sm">Post Opinion</Button>
                </div>
              </form>
            </Panel>
          )}

          {["INVESTIGATING_OFFICER", "PATROL_ANALYST", "SUPERVISOR"].includes(user?.role || "") && (
            <Panel title="Open Consultation Ticket">
              <form onSubmit={handleOpenConsult} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <select value={qStation} onChange={(e) => setQStation(e.target.value)} className="min-h-[40px] rounded-[6px] border border-[#DDD9CE] px-2 text-[13px] bg-white">
                  <option value="SYN-TN-CHN-01">SYN-TN-CHN-01</option>
                  <option value="SYN-TN-MDU-01">SYN-TN-MDU-01</option>
                </select>
                <select value={qDomain} onChange={(e) => setQDomain(e.target.value)} className="min-h-[40px] rounded-[6px] border border-[#DDD9CE] px-2 text-[13px] bg-white">
                  <option value="LEGAL">LEGAL</option>
                  <option value="DIGITAL_FORENSICS">DIGITAL_FORENSICS</option>
                  <option value="FINANCIAL_INTELLIGENCE">FINANCIAL_INTELLIGENCE</option>
                </select>
                <input value={qText} onChange={(e) => setQText(e.target.value)} placeholder="Question for specialist review" className="min-h-[40px] rounded-[6px] border border-[#DDD9CE] px-3 text-[13px]" required />
                <Button type="submit" size="sm"><Plus className="w-4 h-4" aria-hidden="true" /> Open</Button>
              </form>
            </Panel>
          )}
        </div>
      )}

      {tab === "validation" && (
        <Panel title="AI Report Validation History (§27.3, §33.5.13)" subtitle="Auto-revalidated on every edit, submit, and approval — blocks placeholders & automated guilt assertions">
          {runs.length === 0 ? (
            <p className="text-[13px] text-[#4B5563]">No validation runs yet. Edit, submit, or validate a form under Stations → Cases & Forms.</p>
          ) : (
            <div className="space-y-2">
              {runs.map((r) => (
                <div key={r.run_id} className="rounded-[6px] border border-[#EDEAE0] p-3 text-[12px]">
                  <div className="flex flex-wrap justify-between gap-2 items-center">
                    <div className="flex flex-wrap gap-1.5 items-center">
                      <StatusBadge label={r.verdict} tone={r.verdict === "PASS" ? "ok" : r.verdict === "WARN" ? "warn" : "critical"} />
                      <span className="font-mono font-bold text-[#0B1F3A]">{r.case_ref}</span>
                      <StatusBadge label={r.stage_trigger} tone="info" />
                      <StatusBadge label={`tpl v${r.template_version}`} tone="neutral" />
                    </div>
                    <span className="font-mono text-[11px] text-[#4B5563]">{r.content_sha256.slice(0, 12)}…</span>
                  </div>
                  {r.issues.map((i, idx) => (
                    <div key={idx} className="mt-1 text-[#9B1C1C]">• <strong>{i.code}</strong>: {i.detail}</div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      {tab === "citizen" && (
        <div className="space-y-4">
          <Panel title="Public Advisories (Two-Person Approval Before Publishing)" subtitle="DRAFT entries stay hidden from /api/public/advisories">
            <div className="space-y-2">
              {advs.map((a) => (
                <div key={a.adv_id} className="rounded-[6px] border border-[#EDEAE0] p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap gap-1.5 items-center">
                      <StatusBadge label={a.status} tone={a.status === "APPROVED" ? "ok" : "warn"} />
                      <span className="font-mono text-[11px] text-[#4B5563]">{a.category}</span>
                    </div>
                    <h3 className="text-[13px] font-semibold text-[#0B1F3A] mt-1">{a.title}</h3>
                    <p className="text-[12px] text-[#4B5563]">{a.body}</p>
                  </div>
                  {a.status === "DRAFT" && ["SUPERVISOR", "LEGAL_CELL"].includes(user?.role || "") && (
                    <Button
                      size="sm"
                      onClick={async () => {
                        setMsg(""); setErr("");
                        try {
                          await apiFetch(`/api/core/advisories/${a.adv_id}/approve`, { method: "POST" });
                          setMsg("Advisory approved & published to public feed."); load();
                        } catch (ex: any) { setErr(ex?.message || "Approval blocked"); }
                      }}
                    >
                      Approve & Publish
                    </Button>
                  )}
                </div>
              ))}
            </div>
            {["PATROL_ANALYST", "SUPERVISOR", "LEGAL_CELL"].includes(user?.role || "") && (
              <form onSubmit={handleCreateAdv} className="mt-3 pt-3 border-t border-[#EDEAE0] grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input value={advTitle} onChange={(e) => setAdvTitle(e.target.value)} placeholder="Advisory title" className="min-h-[40px] rounded-[6px] border border-[#DDD9CE] px-3 text-[13px]" required />
                <input value={advBody} onChange={(e) => setAdvBody(e.target.value)} placeholder="Advisory body" className="min-h-[40px] rounded-[6px] border border-[#DDD9CE] px-3 text-[13px] sm:col-span-2" required />
                <Button type="submit" size="sm"><Plus className="w-4 h-4" aria-hidden="true" /> Draft</Button>
              </form>
            )}
          </Panel>

          <Panel title="Citizen Intake Triage Queue" subtitle="Isolated from operational police cases — internal triage notes never exposed to public tracker">
            {subs.length === 0 ? (
              <p className="text-[13px] text-[#4B5563]">No citizen submissions recorded yet (public endpoint: <code className="font-mono">POST /api/public/submissions</code>).</p>
            ) : (
              <div className="space-y-2">
                {subs.map((s) => (
                  <div key={s.sub_id} className="rounded-[6px] border border-[#EDEAE0] p-3 text-[12px]">
                    <div className="flex flex-wrap gap-1.5 items-center">
                      <span className="font-mono font-bold text-[#0B1F3A]">{s.tracking_code}</span>
                      <StatusBadge label={s.status} />
                      <StatusBadge label={s.data_origin} tone="warn" />
                    </div>
                    <p className="mt-1 text-[#111827]">{s.summary}</p>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}

      {tab === "experts" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {experts.map((e) => (
            <Panel
              key={e.expert_id}
              title={e.display_name}
              subtitle={e.unit_name}
              action={<StatusBadge label={e.verification_status} tone="warn" />}
            >
              <div className="flex flex-wrap gap-2 items-center text-[12px]">
                <ShieldCheck className="w-4 h-4 text-[#0B1F3A]" aria-hidden="true" />
                <StatusBadge label={e.specialty} tone="info" />
                <span className="font-mono text-[#4B5563]">{e.routing_channel}</span>
              </div>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}
