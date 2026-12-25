import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { FileText, FolderLock, Link2, Lock, Play, Plus, Send, ShieldAlert } from "lucide-react";
import { apiDownload, apiFetch, ENABLE_P2_ONLINE_DEMO, getClientSurface, IS_STATIC_DEMO } from "../../lib/api";
import { useAuth } from "../../core/AuthContext";
import { Button, EmptyState, HashBadge, Panel, StatusBadge } from "../../components/ui/Primitives";

type InvTab = "chat" | "records" | "analytics" | "links" | "docs";

export function InvestigatePage() {
  const { user, isLoopback, t } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") as InvTab) || "chat";
  const setTab = (k: InvTab) => setParams({ tab: k }, { replace: true });

  const isMobile = getClientSurface() === "MOBILE_PWA" || (typeof window !== "undefined" && window.innerWidth < 768);

  const [cases, setCases] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [files, setFiles] = useState<any[]>([]);
  const [rejects, setRejects] = useState<any[]>([]);
  const [records, setRecords] = useState<any[]>([]);
  const [recType, setRecType] = useState("");
  const [links, setLinks] = useState<any[]>([]);
  const [chat, setChat] = useState<any[]>([]);
  const [question, setQuestion] = useState("");
  const [analytics, setAnalytics] = useState<any>(null);
  const [topContacts, setTopContacts] = useState<any>(null);
  const [nightCalls, setNightCalls] = useState<any>(null);
  const [finInd, setFinInd] = useState<any>(null);
  const [docs, setDocs] = useState<any[]>([]);
  const [docType, setDocType] = useState<"REPORT" | "LETTER" | "EMAIL_DRAFT">("REPORT");
  const [docTitle, setDocTitle] = useState("Case Analysis Extract");
  const [docRecipient, setDocRecipient] = useState("");
  const [docSubject, setDocSubject] = useState("");
  const [newCrimeNo, setNewCrimeNo] = useState("");
  const [newStation, setNewStation] = useState("CCW South");
  const [showNewCase, setShowNewCase] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  if ((isMobile || !isLoopback) && !ENABLE_P2_ONLINE_DEMO) {
    return (
      <div className="max-w-xl mx-auto py-8">
        <Panel title={t("zoneBNoticeTitle")} subtitle="AIR-GAPPED TRUST BOUNDARY">
          <div className="flex flex-col items-center text-center gap-4 py-4">
            <div className="p-3 rounded-full bg-[#FEFCE8] border border-[#FDE68A] text-[#854D0E]">
              <FolderLock className="w-8 h-8" aria-hidden="true" />
            </div>
            <p className="text-[14px] text-[#111827] leading-relaxed">{t("zoneBNoticeDesc")}</p>
            <StatusBadge label="ZERO REMOTE EVIDENCE EXPOSURE" tone="warn" />
          </div>
        </Panel>
      </div>
    );
  }

  if (user?.role !== "INVESTIGATING_OFFICER") {
    return (
      <div className="max-w-xl mx-auto py-8">
        <Panel title="Role Separation Enforced (NC-13)" subtitle="HTTP 403 at Backend">
          <div className="space-y-3 text-[14px] text-[#111827]">
            <div className="flex items-center gap-2 text-[#9B1C1C] font-semibold">
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
              <span>{user?.role.replace(/_/g, " ")} cannot access P2 chat, evidence parsing, or doc generation.</span>
            </div>
            <p className="text-[13px] text-[#4B5563]">
              Sign in as <strong>io@demo.local</strong> (INVESTIGATING_OFFICER) on loopback (127.0.0.1) to operate Zone B.
            </p>
          </div>
        </Panel>
      </div>
    );
  }

  const loadCases = async () => {
    try {
      const res = await apiFetch<any>("/api/b/cases");
      setCases(res.cases || []);
      if (res.cases?.length && !selectedId) setSelectedId(res.cases[0].id);
      const lk = await apiFetch<any>("/api/b/common-links");
      setLinks(lk.links || []);
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const loadCaseDetail = async (cid: string, rtype = recType) => {
    if (!cid) return;
    try {
      const [fl, ch, dc, an, tc, nc, fi, rec] = await Promise.all([
        apiFetch<any>(`/api/b/cases/${cid}/files`),
        apiFetch<any>(`/api/b/cases/${cid}/chat/history`),
        apiFetch<any>(`/api/b/cases/${cid}/docs`),
        apiFetch<any>(`/api/b/cases/${cid}/analysis/summary`),
        apiFetch<any>(`/api/b/cases/${cid}/analysis/top_contacts`),
        apiFetch<any>(`/api/b/cases/${cid}/analysis/night_activity`),
        apiFetch<any>(`/api/b/cases/${cid}/analysis/financial`),
        apiFetch<any>(`/api/b/cases/${cid}/records${rtype ? `?record_type=${rtype}` : ""}`),
      ]);
      setFiles(fl.files || []);
      setRejects(fl.rejects || []);
      setChat(ch.messages || []);
      setDocs(dc.docs || []);
      setAnalytics(an);
      setTopContacts(tc);
      setNightCalls(nc);
      setFinInd(fi);
      setRecords(rec.records || []);
    } catch (e: any) {
      setErr(e.message);
    }
  };

  useEffect(() => {
    loadCases();
  }, []);

  useEffect(() => {
    if (selectedId) loadCaseDetail(selectedId);
  }, [selectedId]);

  const createCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCrimeNo.trim()) return;
    setErr("");
    try {
      const c = await apiFetch<any>("/api/b/cases", {
        method: "POST",
        body: JSON.stringify({
          crime_no: newCrimeNo,
          incident_date: new Date().toISOString().slice(0, 10),
          station: newStation,
          district: "Chennai",
          description: "Registered in Zone B loopback workstation.",
        }),
      });
      setNewCrimeNo("");
      setShowNewCase(false);
      await loadCases();
      setSelectedId(c.id);
      setMsg(`Created case ${c.crime_no}`);
    } catch (ex: any) {
      setErr(ex.message);
    }
  };

  const scanAndParse = async () => {
    if (!selectedId) return;
    setErr("");
    setMsg("");
    try {
      const sc = await apiFetch<any>(`/api/b/cases/${selectedId}/scan`, { method: "POST" });
      const ids = (sc.files || []).map((f: any) => f.id);
      await apiFetch<any>(`/api/b/cases/${selectedId}/parse`, {
        method: "POST",
        body: JSON.stringify({ file_ids: ids }),
      });
      setMsg(`Scanned & parsed ${ids.length} read-only file(s) with SHA-256 verification.`);
      await loadCaseDetail(selectedId);
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const sendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !question.trim()) return;
    setErr("");
    try {
      await apiFetch(`/api/b/cases/${selectedId}/chat`, { method: "POST", body: JSON.stringify({ question }) });
      setQuestion("");
      await loadCaseDetail(selectedId);
    } catch (ex: any) {
      setErr(ex.message);
    }
  };

  const generateDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    setErr("");
    setMsg("");
    try {
      const d = await apiFetch<any>(`/api/b/cases/${selectedId}/docgen`, {
        method: "POST",
        body: JSON.stringify({
          doc_type: docType,
          title: docTitle,
          recipient: docRecipient || undefined,
          subject: docSubject || undefined,
        }),
      });
      setMsg(`Generated ${d.doc_type} v${d.version} (${d.sha256.slice(0, 12)}…)`);
      await loadCaseDetail(selectedId);
    } catch (ex: any) {
      setErr(ex.message);
    }
  };

  const activeCase = cases.find((c) => c.id === selectedId);

  return (
    <div className="space-y-4">
      {ENABLE_P2_ONLINE_DEMO && (
        <div
          role="status"
          className="rounded-[8px] border-2 border-[#D97706] bg-[#FEFCE8] px-4 py-3 text-[13px] text-[#854D0E] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 shadow-sm"
        >
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-5 h-5 text-[#9B1C1C] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <div className="font-bold text-[#9B1C1C] uppercase tracking-wide text-[12px]">
                Online Demo Mode Enabled — Local P2 App Temporarily Accessible Online for Demo Purposes
              </div>
              <p className="text-[12px] text-[#713F12] mt-0.5">
                {IS_STATIC_DEMO || !isLoopback || isMobile
                  ? "Running P2 Investigation CoWork online with synthetic placeholder CDR/IPDR/Bank files & grounded chat for demonstration."
                  : "Local loopback active; online/mobile access is also temporarily enabled for demo review."}{" "}
                Flip <code className="font-mono font-bold">ENABLE_P2_ONLINE_DEMO = false</code> in <code className="font-mono">api.ts</code> later to re-lock strict air-gapped loopback-only enforcement.
              </p>
            </div>
          </div>
          <StatusBadge label="ENABLED FOR DEMO · REVERSIBLE" tone="warn" />
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FDF8EC] border border-[#E7D3A3] rounded-[8px] px-4 py-2.5">
        <div className="flex items-center gap-2 text-[#854D0E] font-semibold text-[13px]">
          <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>ZONE B · LOOPBACK ONLY (127.0.0.1) · Read-Only Evidence Folder · Zero Cloud APIs</span>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Select case"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="min-h-[34px] rounded-[6px] border border-[#DDD9CE] bg-white px-2.5 text-[13px] font-semibold text-[#0B1F3A]"
          >
            {cases.map((c) => (
              <option key={c.id} value={c.id}>{c.crime_no} — {c.station}</option>
            ))}
          </select>
          <Button size="sm" variant="secondary" onClick={() => setShowNewCase(!showNewCase)}>
            <Plus className="w-3.5 h-3.5" aria-hidden="true" /> New Case
          </Button>
        </div>
      </div>

      {showNewCase && (
        <Panel title="Create Zone B Case">
          <form onSubmit={createCase} className="flex flex-wrap gap-2">
            <input value={newCrimeNo} onChange={(e) => setNewCrimeNo(e.target.value)} placeholder="Crime No. e.g. CCW/2026/205" className="min-h-[40px] rounded-[6px] border border-[#DDD9CE] px-3 text-[13px] flex-1 min-w-[200px]" required />
            <input value={newStation} onChange={(e) => setNewStation(e.target.value)} placeholder="Station" className="min-h-[40px] rounded-[6px] border border-[#DDD9CE] px-3 text-[13px]" required />
            <Button type="submit" size="sm">Create Case</Button>
          </form>
        </Panel>
      )}

      <div className="tab-strip" role="tablist">
        {(
          [
            ["chat", "Chat & Intake"],
            ["records", `Records (${records.length})`],
            ["analytics", "Analytics"],
            ["links", `Cross-Case Links (${links.length})`],
            ["docs", `DocGen Studio (${docs.length})`],
          ] as const
        ).map(([k, lbl]) => (
          <button key={k} role="tab" aria-selected={tab === k} type="button" onClick={() => setTab(k)} className={`min-h-[36px] px-3 rounded-[6px] text-[13px] font-semibold ${tab === k ? "bg-[#0B1F3A] text-white" : "bg-white border border-[#DDD9CE] text-[#0B1F3A] hover:bg-[#EDEAE0]"}`}>
            {lbl}
          </button>
        ))}
      </div>

      {msg && <div className="rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] text-[#166534] px-3 py-2 text-[13px]" role="status">{msg}</div>}
      {err && <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] text-[#9B1C1C] px-3 py-2 text-[13px]" role="alert">{err}</div>}

      {tab === "chat" && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <Panel
            title="Case Folder & Intake"
            subtitle={activeCase?.crime_no || "Select case"}
            action={<Button size="sm" onClick={scanAndParse}><Play className="w-3.5 h-3.5" aria-hidden="true" /> Scan & Parse</Button>}
          >
            <div className="space-y-3 text-[13px]">
              <div className="text-[12px] text-[#4B5563]">Read-only folder: <span className="mono break-all">{activeCase?.folder_path || "Not bound"}</span></div>
              {files.length === 0 ? (
                <p className="text-[#4B5563]">Click <strong>Scan & Parse</strong> to hash and parse CDR/IPDR/Bank files.</p>
              ) : (
                <ul className="space-y-2">
                  {files.map((f) => (
                    <li key={f.id} className="border border-[#DDD9CE] rounded p-2.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="mono font-semibold text-[#0B1F3A] text-[12px]">{f.file_name}</span>
                        <StatusBadge label={f.status} />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4B5563]">
                        <span>{f.record_type} · {f.rows_accepted} ok / {f.rows_rejected} rej</span>
                        <HashBadge value={f.sha256_raw} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {rejects.length > 0 && (
                <div className="rounded bg-[#FEFCE8] border border-[#FDE68A] p-2 text-[12px] text-[#854D0E]">
                  <strong>Rejected Rows ({rejects.length}):</strong> {rejects.map((r) => `row ${r.row_number} (${r.reason})`).join(", ")}
                </div>
              )}
            </div>
          </Panel>

          <Panel title="Grounded Case Chat (Tamil / English)" subtitle="SQL-first · Mandatory citations · Exact refusal" className="xl:col-span-2">
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {["Show top contacts from CDR", "Show bank transactions", "What next?", "Suggest legal sections", "Suspect passport on Mars?"].map((preset) => (
                  <button key={preset} type="button" onClick={() => setQuestion(preset)} className="text-[12px] px-2.5 py-1 rounded-[6px] border border-[#DDD9CE] bg-[#FAF9F5] hover:bg-[#EDEAE0] text-[#0B1F3A]">
                    {preset}
                  </button>
                ))}
              </div>
              <div className="min-h-[320px] max-h-[440px] overflow-y-auto space-y-3 border border-[#EDEAE0] rounded-[6px] p-3 bg-[#FAF9F5]">
                {chat.length === 0 && <p className="text-[13px] text-[#4B5563]">Ask in English or தமிழ் after parsing evidence files.</p>}
                {chat.map((m) => (
                  <div key={m.id} className={`rounded-[6px] p-3 text-[13px] ${m.role === "user" ? "bg-[#0B1F3A] text-white ml-8" : m.is_legal_advisory ? "bg-[#FEFCE8] border border-[#FDE68A] text-[#854D0E] mr-4" : "bg-white border border-[#DDD9CE] text-[#111827] mr-4"}`}>
                    <div className="whitespace-pre-wrap leading-relaxed">{m.content}</div>
                    {m.citations?.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {m.citations.map((c: any, idx: number) => (
                          <span key={idx} className="mono text-[11px] bg-[#E6ECF4] text-[#0B1F3A] px-2 py-0.5 rounded">{c.case} · {c.file} · {c.ref}</span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <form onSubmit={sendChat} className="flex gap-2">
                <label htmlFor="p2-chat-input" className="sr-only">Ask case question</label>
                <input id="p2-chat-input" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask in English or தமிழ்…" className="flex-1 min-h-[44px] rounded-[6px] border border-[#DDD9CE] px-3 text-[14px]" />
                <Button type="submit"><Send className="w-4 h-4" aria-hidden="true" /> Ask</Button>
              </form>
            </div>
          </Panel>
        </div>
      )}

      {tab === "records" && (
        <Panel
          title="Parsed Records Explorer"
          subtitle="Row-level provenance preserved for every entry"
          action={
            <select aria-label="Filter record type" value={recType} onChange={(e) => { setRecType(e.target.value); loadCaseDetail(selectedId, e.target.value); }} className="min-h-[34px] rounded border border-[#DDD9CE] px-2 text-[12px]">
              <option value="">All Types</option>
              <option value="CDR">CDR</option>
              <option value="IPDR">IPDR</option>
              <option value="CAF">CAF</option>
              <option value="BANK">BANK</option>
            </select>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12px] border-collapse">
              <thead>
                <tr className="border-b border-[#DDD9CE] text-[#4B5563]">
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Primary</th>
                  <th className="py-2 pr-3">Secondary</th>
                  <th className="py-2 pr-3">Timestamp</th>
                  <th className="py-2 pr-3">Amount / Dur</th>
                  <th className="py-2">Citation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDEAE0]">
                {records.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 pr-3 font-semibold text-[#0B1F3A]">{r.record_type}</td>
                    <td className="py-2 pr-3 mono">{r.primary_entity || "—"}</td>
                    <td className="py-2 pr-3 mono">{r.secondary_entity || "—"}</td>
                    <td className="py-2 pr-3 tabular-nums text-[#4B5563]">{r.event_ts || "—"}</td>
                    <td className="py-2 pr-3 tabular-nums">{r.amount != null ? `₹${r.amount}` : r.duration_sec != null ? `${r.duration_sec}s` : "—"}</td>
                    <td className="py-2 mono text-[11px] text-[#1E40AF]">{r.file_name} | {r.row_ref}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {tab === "analytics" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Panel title="Top Contacts (CDR)" subtitle={`${analytics?.total_records ?? 0} total parsed rows`}>
            <ul className="space-y-2 text-[13px]">
              {(topContacts?.top_contacts || []).map((it: any) => (
                <li key={it.number} className="flex items-center justify-between border-b border-[#EDEAE0] pb-1.5">
                  <span className="mono font-semibold text-[#0B1F3A]">{it.number}</span>
                  <span className="tabular-nums text-[#4B5563]">{it.count} calls</span>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Night Activity (00:00–04:00)" subtitle="Indicator only">
            <div className="text-[24px] font-bold text-[#0B1F3A] tabular-nums mb-2">{nightCalls?.count ?? 0}</div>
            <ul className="space-y-1 text-[12px] text-[#4B5563]">
              {(nightCalls?.night_calls_00_04 || []).slice(0, 6).map((c: any, idx: number) => (
                <li key={idx} className="mono">{c.ts} · {c.called}</li>
              ))}
            </ul>
          </Panel>
          <Panel title="Financial Summary (Bank)" subtitle="Round-amount indicators">
            <div className="text-[24px] font-bold text-[#0B1F3A] tabular-nums">₹{finInd?.total_amount ?? 0}</div>
            <div className="text-[12px] text-[#4B5563] mb-2">{finInd?.total_txns ?? 0} transactions</div>
            <ul className="space-y-1 text-[12px]">
              {(finInd?.round_amount_indicators || []).map((tx: any, idx: number) => (
                <li key={idx} className="border-t border-[#EDEAE0] pt-1">₹{tx.amount} — {tx.narration}</li>
              ))}
            </ul>
          </Panel>
        </div>
      )}

      {tab === "links" && (
        <Panel title="Cross-Case Common Entity Links" subtitle="Chat memory remains isolated per case; links cite both sides">
          {links.length === 0 ? (
            <EmptyState title="No cross-case overlaps yet" description="Parse records across 2+ owned cases to surface shared phones, IMEIs, UPIs, or IPs." />
          ) : (
            <div className="space-y-2">
              {links.map((lk, idx) => (
                <div key={idx} className="border border-[#DDD9CE] rounded p-3 flex flex-wrap items-center justify-between gap-2 text-[13px]">
                  <span className="inline-flex items-center gap-1.5 mono font-bold text-[#0B1F3A]"><Link2 className="w-4 h-4" aria-hidden="true" /> {lk.entity_value}</span>
                  <span className="text-[12px] text-[#4B5563]">{lk.case_a} ({lk.citation_a}) ↔ {lk.case_b} ({lk.citation_b})</span>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      {tab === "docs" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Panel title="Template Document Generator" subtitle="Zero placeholders allowed · Emails never auto-sent">
            <form onSubmit={generateDoc} className="space-y-3 text-[13px]">
              <div>
                <label htmlFor="dg-type" className="block font-semibold mb-1">Document Type</label>
                <select id="dg-type" value={docType} onChange={(e) => setDocType(e.target.value as any)} className="w-full min-h-[40px] rounded border border-[#DDD9CE] px-3">
                  <option value="REPORT">REPORT (PDF · includes SHA-256 + exact disclaimer)</option>
                  <option value="LETTER">LETTER (DOCX · omits report-only hashes)</option>
                  <option value="EMAIL_DRAFT">EMAIL_DRAFT (TXT · draft only, never sent)</option>
                </select>
              </div>
              <div>
                <label htmlFor="dg-title" className="block font-semibold mb-1">Title</label>
                <input id="dg-title" value={docTitle} onChange={(e) => setDocTitle(e.target.value)} className="w-full min-h-[40px] rounded border border-[#DDD9CE] px-3" required />
              </div>
              {(docType === "LETTER" || docType === "EMAIL_DRAFT") && (
                <>
                  <div>
                    <label htmlFor="dg-rec" className="block font-semibold mb-1">Recipient (Mandatory)</label>
                    <input id="dg-rec" value={docRecipient} onChange={(e) => setDocRecipient(e.target.value)} placeholder="Nodal Officer / Bank Compliance…" className="w-full min-h-[40px] rounded border border-[#DDD9CE] px-3" required />
                  </div>
                  <div>
                    <label htmlFor="dg-sub" className="block font-semibold mb-1">Subject</label>
                    <input id="dg-sub" value={docSubject} onChange={(e) => setDocSubject(e.target.value)} placeholder="Requisition u/s 94 BNSS…" className="w-full min-h-[40px] rounded border border-[#DDD9CE] px-3" required={docType === "EMAIL_DRAFT"} />
                  </div>
                </>
              )}
              <Button type="submit"><FileText className="w-4 h-4" aria-hidden="true" /> Generate Versioned Output</Button>
            </form>
          </Panel>

          <Panel title="Generated Version History" subtitle="Saved outside read-only evidence folder">
            {docs.length === 0 ? (
              <p className="text-[13px] text-[#4B5563]">No generated outputs yet.</p>
            ) : (
              <div className="space-y-2">
                {docs.map((d) => (
                  <div key={d.id} className="flex items-center justify-between gap-2 border border-[#DDD9CE] rounded p-2.5">
                    <div>
                      <div className="font-semibold text-[13px] text-[#0B1F3A]">{d.doc_type} v{d.version} — {d.title}</div>
                      <HashBadge value={d.sha256} />
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => apiDownload(`/api/b/cases/${selectedId}/docs/${d.id}/download`, `${d.doc_type}_v${d.version}.${d.doc_type === "LETTER" ? "docx" : d.doc_type === "EMAIL_DRAFT" ? "txt" : "pdf"}`)}>Download</Button>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}
