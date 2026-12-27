import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { CheckSquare, CircleHelp, FileText, FolderLock, Link2, Lock, Play, Plus, Scale, ScanText, Send, ShieldAlert } from "lucide-react";
import { apiDownload, apiFetch, ENABLE_P2_ONLINE_DEMO, getClientSurface, IS_STATIC_DEMO } from "../../lib/api";
import { useAuth } from "../../core/AuthContext";
import { Button, EmptyState, HashBadge, PageGuide, Panel, StatusBadge, TermHint } from "../../components/ui/Primitives";
import { UnauthorizedScreen } from "../../components/ui/UnauthorizedScreen";

type InvTab = "chat" | "records" | "analytics" | "cowork" | "links" | "docs";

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
  const [docType, setDocType] = useState<"REPORT" | "LETTER" | "EMAIL_DRAFT" | "BNSS_94_TELECOM" | "BNSS_94_106_BANK">("REPORT");
  const [docTitle, setDocTitle] = useState("Case Analysis Extract");
  const [docRecipient, setDocRecipient] = useState("");
  const [docSubject, setDocSubject] = useState("");
  const [newCrimeNo, setNewCrimeNo] = useState("");
  const [newStation, setNewStation] = useState("CCW South");
  const [showNewCase, setShowNewCase] = useState(false);
  const [corrWindow, setCorrWindow] = useState<15 | 30 | 60>(30);
  const [correlation, setCorrelation] = useState<any>(null);
  const [cowork, setCowork] = useState<any>(null);
  const [approvedSteps, setApprovedSteps] = useState<Record<string, boolean>>({});
  const [noteTag, setNoteTag] = useState<"LEAD" | "VERIFIED" | "GAP" | "SUPERVISOR_NOTE">("LEAD");
  const [noteText, setNoteText] = useState("");
  const [activeCitation, setActiveCitation] = useState<any | null>(null);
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
      <UnauthorizedScreen
        moduleName="P2 AI Investigation & CoWork (Zone B)"
        allowedRoles={["INVESTIGATING_OFFICER"]}
        reason="Role separation (NC-13): only Investigating Officers may access P2 chat, evidence parsing, or document generation."
      />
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

  const loadCaseDetail = async (cid: string, rtype = recType, win = corrWindow, includeLegal = false) => {
    if (!cid) return;
    try {
      const [fl, ch, dc, an, tc, nc, fi, rec, corr, cw] = await Promise.all([
        apiFetch<any>(`/api/b/cases/${cid}/files`),
        apiFetch<any>(`/api/b/cases/${cid}/chat/history`),
        apiFetch<any>(`/api/b/cases/${cid}/docs`),
        apiFetch<any>(`/api/b/cases/${cid}/analysis/summary`),
        apiFetch<any>(`/api/b/cases/${cid}/analysis/top_contacts`),
        apiFetch<any>(`/api/b/cases/${cid}/analysis/night_activity`),
        apiFetch<any>(`/api/b/cases/${cid}/analysis/financial`),
        apiFetch<any>(`/api/b/cases/${cid}/records${rtype ? `?record_type=${rtype}` : ""}`),
        apiFetch<any>(`/api/b/cases/${cid}/correlation?window_mins=${win}`).catch(() => null),
        apiFetch<any>(`/api/b/cases/${cid}/cowork?include_legal=${includeLegal ? "true" : "false"}`).catch(() => null),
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
      if (corr) setCorrelation(corr);
      if (cw) setCowork(cw);
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const runLocalOcr = async (fileId: string) => {
    if (!selectedId) return;
    setErr("");
    setMsg("");
    try {
      const res = await apiFetch<any>(`/api/b/cases/${selectedId}/ocr/${fileId}`, { method: "POST" });
      setMsg(`OCR [${res.status}]: ${res.file_name} — ${res.detail || res.note || "Processed separately; original read-only."}`);
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const addMemoryNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !noteText.trim()) return;
    setErr("");
    try {
      await apiFetch(`/api/b/cases/${selectedId}/cowork/notes`, {
        method: "POST",
        body: JSON.stringify({ tag: noteTag, text: noteText }),
      });
      setNoteText("");
      setMsg(`Saved case-isolated ${noteTag} memory note.`);
      await loadCaseDetail(selectedId, recType, corrWindow, !!cowork?.legal_revealed);
    } catch (ex: any) {
      setErr(ex.message);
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
          <Link to="/help?category=ai-assistant" className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-full border border-[#D3CFC2] bg-white text-[12px] font-semibold text-[#0B1F3A] hover:bg-[#EDEAE0]">
            <CircleHelp className="w-3.5 h-3.5 text-[#926212]" aria-hidden="true" /> How to use
          </Link>
        </div>
      </div>

      <PageGuide
        title="Safe Offline Case Assistant"
        summary="Original evidence files are never altered (verified with a SHA-256 digital fingerprint). Ask questions in English or Tamil about bank statements, CDR, IPDR, or CAF files — every answer cites the exact file and row, or honestly says if the records do not contain it."
      />

      {links.length > 0 && (
        <div className="rounded-[8px] border border-[#B47B1A] bg-[#FEFCE8] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#713F12]">
          <span className="inline-flex items-center gap-2 font-semibold">
            <Link2 className="w-4 h-4 text-[#B47B1A]" aria-hidden="true" />
            Cross-Case Intelligence Alert (FR-2.4): {links.length} shared entity overlap(s) detected across cases (chat memory remains isolated).
          </span>
          <button type="button" onClick={() => setTab("links")} className="underline font-bold text-[#0B1F3A]">Inspect Links →</button>
        </div>
      )}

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
            ["chat", "Ask AI & Case Files"],
            ["records", `Uploaded Records (${records.length})`],
            ["analytics", "Call & Time Analysis"],
            ["cowork", "Summaries & Legal"],
            ["links", `Links Across Cases (${links.length})`],
            ["docs", `Draft Letters (${docs.length})`],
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
                        <div className="flex items-center gap-1.5">
                          <HashBadge value={f.sha256_raw} />
                          <button type="button" onClick={() => runLocalOcr(f.id)} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-[#CBD5E1] bg-white text-[10px] font-semibold text-[#0B1F3A] hover:bg-[#EDEAE0]" title="Trigger local offline OCR (FR-6.2)">
                            <ScanText className="w-3 h-3" aria-hidden="true" /> OCR
                          </button>
                        </div>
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

          <Panel
            title="Ask AI About This Case (English / தமிழ்)"
            subtitle={
              <>
                Answers come strictly from uploaded{" "}
                <TermHint term="CDR" meaning="Call Detail Record — telecom log of calls, numbers, times, and cell towers." />,{" "}
                <TermHint term="IPDR" meaning="Internet Protocol Detail Record — telecom log of internet sessions." /> &amp; bank files with exact row citations.
              </>
            }
            className="xl:col-span-2"
          >
            <div className="space-y-3">
              <div className="text-[11.5px] font-semibold text-[#6B7280]">Tap a sample question to try:</div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: "Top called numbers", q: "Show top contacts from CDR" },
                  { label: "தமிழ் சுருக்கம் (Tamil)", q: "இந்த வழக்கில் முக்கிய சந்தேக நபர்கள் மற்றும் வங்கி பரிமாற்றங்களைக் காட்டு" },
                  { label: "Bank transfers", q: "Show bank transactions" },
                  { label: "Suggested next steps", q: "What next?" },
                  { label: "Legal sections (advisory)", q: "Suggest legal sections" },
                  { label: "Test missing data (honest refusal)", q: "Check passport and flight records" },
                ].map((preset) => (
                  <button
                    key={preset.q}
                    type="button"
                    onClick={() => setQuestion(preset.q)}
                    className="text-[12px] font-medium px-3 py-1.5 rounded-full border border-[#D3CFC2] bg-[#FAF9F5] hover:bg-[#EDEAE0] hover:border-[#B9B4A4] text-[#0B1F3A]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              {activeCitation && (
                <div className="rounded-[6px] border border-[#1E40AF] bg-[#EFF6FF] p-2.5 text-[12px] flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-[#0B1F3A]">Evidence Citation Inspector (FR-7.3)</div>
                    <div className="mono text-[#1E40AF] mt-0.5">{activeCitation.case || activeCase?.crime_no} · {activeCitation.file} · {activeCitation.ref}</div>
                    <div className="text-[#4B5563] mt-0.5">Original evidence folder is read-only. Verify SHA-256 in the Case Folder & Intake panel.</div>
                  </div>
                  <button type="button" onClick={() => setActiveCitation(null)} className="text-[11px] font-bold text-[#0B1F3A] underline">Close</button>
                </div>
              )}
              <div className="min-h-[320px] max-h-[440px] overflow-y-auto space-y-3 border border-[#EDEAE0] rounded-[6px] p-3 bg-[#FAF9F5]">
                {chat.length === 0 && <p className="text-[13px] text-[#4B5563]">Ask in English or தமிழ் after parsing evidence files.</p>}
                {chat.map((m) => (
                  <div key={m.id} className={`rounded-[6px] p-3 text-[13px] ${m.role === "user" ? "bg-[#0B1F3A] text-white ml-8" : m.is_legal_advisory ? "bg-[#FEFCE8] border border-[#FDE68A] text-[#854D0E] mr-4" : "bg-white border border-[#DDD9CE] text-[#111827] mr-4"}`}>
                    <div className="whitespace-pre-wrap leading-relaxed">{m.content}</div>
                    {m.citations?.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {m.citations.map((c: any, idx: number) => (
                          <button key={idx} type="button" onClick={() => setActiveCitation(c)} className="mono text-[11px] bg-[#E6ECF4] hover:bg-[#CBD5E1] text-[#0B1F3A] px-2 py-0.5 rounded cursor-pointer">
                            {c.case ? `${c.case} · ` : ""}{c.file} · {c.ref}
                          </button>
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
        <div className="space-y-4">
          <div className="rounded-[8px] border border-[#FDE68A] bg-[#FEFCE8] px-4 py-2.5 text-[12px] text-[#854D0E] font-medium">
            {correlation?.fr_8_6_banner || "MANDATORY INDICATOR NOTICE (FR-8.6): Analytics findings are investigative indicators for IO verification only — never conclusions of guilt."}
          </div>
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
            <Panel title="Night Activity (00:00–05:00 IST)" subtitle="Indicator only">
              <div className="text-[24px] font-bold text-[#0B1F3A] tabular-nums mb-2">{nightCalls?.count ?? (nightCalls?.night_calls?.length || 0)}</div>
              <ul className="space-y-1 text-[12px] text-[#4B5563]">
                {(nightCalls?.night_calls_00_04 || nightCalls?.night_calls || []).slice(0, 6).map((c: any, idx: number) => (
                  <li key={idx} className="mono">{c.ts} · {c.called}</li>
                ))}
              </ul>
            </Panel>
            <Panel title="Financial Summary (Bank)" subtitle="Round-amount & rapid layering indicators">
              <div className="text-[24px] font-bold text-[#0B1F3A] tabular-nums">₹{finInd?.total_amount ?? finInd?.total_debit ?? 0}</div>
              <div className="text-[12px] text-[#4B5563] mb-2">{finInd?.total_txns ?? (finInd?.counterparties?.length || 0)} transactions</div>
              <ul className="space-y-1 text-[12px]">
                {(finInd?.round_amount_indicators || finInd?.counterparties || []).map((tx: any, idx: number) => (
                  <li key={idx} className="border-t border-[#EDEAE0] pt-1">₹{tx.amount ?? tx.total} — {tx.narration ?? tx.counterparty}</li>
                ))}
              </ul>
            </Panel>
          </div>

          <Panel
            title="CDR ↔ Bank Temporal Correlation Timeline (FR-8.3)"
            subtitle={`Matches calls within ±${corrWindow} minutes of bank transfers`}
            action={
              <div className="flex gap-1">
                {([15, 30, 60] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => {
                      setCorrWindow(w);
                      loadCaseDetail(selectedId, recType, w, !!cowork?.legal_revealed);
                    }}
                    className={`px-2.5 py-1 rounded text-[12px] font-semibold ${corrWindow === w ? "bg-[#0B1F3A] text-white" : "bg-white border border-[#DDD9CE] text-[#0B1F3A]"}`}
                  >
                    ±{w}m
                  </button>
                ))}
              </div>
            }
          >
            {!(correlation?.correlations?.length) ? (
              <p className="text-[13px] text-[#4B5563]">No CDR-to-Bank pairs within ±{corrWindow} minutes in parsed files.</p>
            ) : (
              <div className="space-y-2">
                {correlation.correlations.map((row: any, idx: number) => (
                  <div key={idx} className="border border-[#DDD9CE] rounded-[6px] p-2.5 text-[12px] flex flex-wrap items-center justify-between gap-2 bg-[#FAF9F5]">
                    <div>
                      <span className="font-bold text-[#0B1F3A]">Δ {row.delta_mins >= 0 ? `+${row.delta_mins}` : row.delta_mins}m</span>
                      <span className="mx-2 text-[#4B5563]">|</span>
                      <span className="mono">{row.call_primary} → {row.call_secondary}</span> ({row.call_ts})
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-[#9B1C1C]">₹{row.bank_amount ?? "—"}</span> · <span className="mono">{row.bank_account}</span>
                      <div className="mono text-[10px] text-[#1E40AF]">{row.call_citation} ↔ {row.bank_citation}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}

      {tab === "cowork" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Panel title="Prioritized Next Investigation Steps (FR-9.1–9.3)" subtitle="Tied to case citations · Officer approval required">
            <div className="space-y-2.5">
              {(cowork?.next_steps || []).map((st: any) => (
                <div key={st.step_id} className="border border-[#DDD9CE] rounded-[6px] p-3 space-y-1.5 bg-white">
                  <div className="flex items-start justify-between gap-2">
                    <label className="flex items-start gap-2 cursor-pointer text-[13px] font-semibold text-[#0B1F3A]">
                      <input
                        type="checkbox"
                        checked={!!approvedSteps[st.step_id]}
                        onChange={(e) => setApprovedSteps({ ...approvedSteps, [st.step_id]: e.target.checked })}
                        className="mt-1"
                      />
                      <span>{st.title}</span>
                    </label>
                    <StatusBadge label={st.priority} />
                  </div>
                  <p className="text-[12px] text-[#4B5563] pl-6">{st.rationale}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pl-6 text-[11px]">
                    <span className="mono text-[#1E40AF]">{st.citation}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setDocType(st.recommended_doc || "REPORT");
                        setDocTitle(st.title);
                        setTab("docs");
                      }}
                      className="font-semibold text-[#0B1F3A] underline"
                    >
                      Open in DocGen →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <div className="space-y-4">
            <Panel
              title="On-Demand Legal Provisions (FR-10.1–10.2)"
              subtitle="Hidden by default · Revealed strictly on Investigating Officer request"
              action={
                <Button
                  size="sm"
                  variant={cowork?.legal_revealed ? "secondary" : "brass"}
                  onClick={() => loadCaseDetail(selectedId, recType, corrWindow, !cowork?.legal_revealed)}
                >
                  <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                  {cowork?.legal_revealed ? "Hide Legal Provisions" : "Request Legal Provisions"}
                </Button>
              }
            >
              {!cowork?.legal_revealed || !cowork?.legal_provisions ? (
                <p className="text-[13px] text-[#4B5563]">
                  Legal provisions are withheld by default per FR-10.1. Click <strong>Request Legal Provisions</strong> to view advisory BNS 2023 / IT Act 2000 / BNSS 2023 / BSA 2023 mappings.
                </p>
              ) : (
                <div className="space-y-2.5 text-[12px]">
                  <div className="rounded bg-[#FEFCE8] border border-[#FDE68A] p-2 text-[#854D0E] font-medium">
                    {cowork.legal_provisions.disclaimer}
                  </div>
                  {(cowork.legal_provisions.provisions || []).map((p: any, idx: number) => (
                    <div key={idx} className="border border-[#DDD9CE] rounded p-2 bg-white">
                      <div className="font-bold text-[#0B1F3A]">{p.act} · {p.section} — {p.title}</div>
                      <div className="text-[#4B5563] mt-0.5">{p.relevance}</div>
                    </div>
                  ))}
                </div>
              )}
            </Panel>

            <Panel title="Case-Isolated Memory Notes (FR-11.2)" subtitle="Never leaks across cases">
              <form onSubmit={addMemoryNote} className="flex flex-wrap gap-2 mb-3">
                <select value={noteTag} onChange={(e) => setNoteTag(e.target.value as any)} className="min-h-[36px] rounded border border-[#DDD9CE] px-2 text-[12px] font-semibold">
                  <option value="LEAD">LEAD</option>
                  <option value="VERIFIED">VERIFIED</option>
                  <option value="GAP">GAP</option>
                  <option value="SUPERVISOR_NOTE">SUPERVISOR_NOTE</option>
                </select>
                <input value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Add verified lead or evidence gap…" className="flex-1 min-h-[36px] rounded border border-[#DDD9CE] px-2.5 text-[12px]" required />
                <Button type="submit" size="sm"><CheckSquare className="w-3.5 h-3.5" aria-hidden="true" /> Save</Button>
              </form>
              <div className="space-y-1.5 max-h-[220px] overflow-y-auto">
                {(cowork?.memory_notes || []).map((n: any) => (
                  <div key={n.id} className="border border-[#EDEAE0] rounded p-2 text-[12px] bg-[#FAF9F5]">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <StatusBadge label={n.tag} />
                      <span className="text-[11px] text-[#4B5563]">{n.author}</span>
                    </div>
                    <p className="text-[#111827]">{n.text}</p>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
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
                  <option value="BNSS_94_TELECOM">BNSS §94 TELECOM NOTICE (DOCX · CDR/IPDR/CAF Requisition Draft)</option>
                  <option value="BNSS_94_106_BANK">BNSS §94/106 BANK NOTICE (DOCX · KYC/Statement/Lien/ATM CCTV Draft)</option>
                  <option value="LETTER">LETTER (DOCX · omits report-only hashes)</option>
                  <option value="EMAIL_DRAFT">EMAIL_DRAFT (TXT · draft only, never sent)</option>
                </select>
              </div>
              <div>
                <label htmlFor="dg-title" className="block font-semibold mb-1">Title</label>
                <input id="dg-title" value={docTitle} onChange={(e) => setDocTitle(e.target.value)} className="w-full min-h-[40px] rounded border border-[#DDD9CE] px-3" required />
              </div>
              {docType !== "REPORT" && (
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
