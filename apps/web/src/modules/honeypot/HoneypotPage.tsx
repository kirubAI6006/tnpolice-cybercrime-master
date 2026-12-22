import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { Check, Download, Globe, Pause, Play, Plus, Send, ShieldAlert, ShieldCheck, Square, UserCheck, X } from "lucide-react";
import { apiDownload, apiFetch, IS_STATIC_DEMO } from "../../lib/api";
import { useAuth } from "../../core/AuthContext";
import { Button, ConfirmDialog, Panel, StatusBadge } from "../../components/ui/Primitives";

type HpSection = "inbox" | "connectors" | "correlations" | "profiles" | "guard";

export function HoneypotPage() {
  const { user, t } = useAuth();
  const [params, setParams] = useSearchParams();
  const section = (params.get("section") as HpSection) || "inbox";
  const setSection = (s: HpSection) => setParams({ section: s }, { replace: true });

  const [mobilePane, setMobilePane] = useState<"list" | "chat" | "controls">("list");
  const [convs, setConvs] = useState<any[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const [detail, setDetail] = useState<any | null>(null);
  const [connectors, setConnectors] = useState<any[]>([]);
  const [corrs, setCorrs] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [mockRes, setMockRes] = useState<any[]>([]);
  const [msgText, setMsgText] = useState("");
  const [guardInput, setGuardInput] = useState("Please share your OTP code");
  const [guardResult, setGuardResult] = useState<any | null>(null);
  const [wsLive, setWsLive] = useState(false);
  const [showNewCase, setShowNewCase] = useState(false);
  const [newCase, setNewCase] = useState({ complaint_ref: "", sanction_ref: "", target_handle: "", objective: "" });
  const [notice, setNotice] = useState("");
  const [err, setErr] = useState("");
  const [dialog, setDialog] = useState<{ open: boolean; action: string; title: string; desc: string } | null>(null);

  const canControl = ["INVESTIGATING_OFFICER", "SUPERVISOR"].includes(user?.role || "");

  const loadList = async () => {
    try {
      const [cv, cn, cr, pr] = await Promise.all([
        apiFetch<any>("/api/c/conversations"),
        apiFetch<any>("/api/c/connectors/status"),
        apiFetch<any>("/api/c/correlations"),
        apiFetch<any>("/api/c/profiles"),
      ]);
      setConvs(cv.conversations || []);
      setConnectors(cn.connectors || []);
      setCorrs(cr.correlations || []);
      setProfiles(pr.profiles || []);
      if (cv.conversations?.length && !activeId) setActiveId(cv.conversations[0].id);
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const loadDetail = async (id: string) => {
    if (!id) return;
    try {
      const d = await apiFetch<any>(`/api/c/conversations/${id}`);
      setDetail(d);
    } catch (e: any) {
      setErr(e.message);
    }
  };

  useEffect(() => {
    loadList();
  }, []);

  useEffect(() => {
    if (activeId) loadDetail(activeId);
  }, [activeId]);

  // Live WebSocket auto-refresh hook (skipped in static GitHub Pages preview)
  useEffect(() => {
    if (IS_STATIC_DEMO) {
      setWsLive(false);
      return;
    }
    const proto = window.location.protocol === "https:" ? "wss" : "ws";
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(`${proto}://${window.location.host}/api/c/ws`);
      ws.onopen = () => setWsLive(true);
      ws.onclose = () => setWsLive(false);
      ws.onerror = () => setWsLive(false);
      ws.onmessage = () => {
        loadList();
        if (activeId) loadDetail(activeId);
      };
    } catch {
      setWsLive(false);
    }
    return () => {
      ws?.close();
    };
  }, [activeId]);

  const sendMsg = async (senderType: "INVESTIGATOR" | "COUNTERPARTY") => {
    if (!activeId || !msgText.trim()) return;
    setErr("");
    setNotice("");
    try {
      const res = await apiFetch<any>(`/api/c/conversations/${activeId}/message`, {
        method: "POST",
        body: JSON.stringify({ text: msgText, sender_type: senderType }),
      });
      setMsgText("");
      setNotice(
        senderType === "COUNTERPARTY"
          ? `Inbound hashed & extracted ${res.extracted?.length || 0} indicator(s). Suggested reply ready.`
          : "Outbound passed all 25 Policy Guard checks and dispatched."
      );
      await loadDetail(activeId);
      await loadList();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const runControl = async (action: string, reason: string) => {
    if (!activeId) return;
    setErr("");
    setNotice("");
    try {
      await apiFetch(`/api/c/conversations/${activeId}/${action}`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      });
      setNotice(`Control action ${action.toUpperCase()} recorded in append-only audit log.`);
      setDialog(null);
      await loadDetail(activeId);
      await loadList();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const submitNewCase = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    try {
      const r = await apiFetch<any>("/api/c/cases", { method: "POST", body: JSON.stringify(newCase) });
      setNotice(`Case registered (status: ${r.status}).`);
      setShowNewCase(false);
      setNewCase({ complaint_ref: "", sanction_ref: "", target_handle: "", objective: "" });
      await loadList();
    } catch (ex: any) {
      setErr(ex.message);
    }
  };

  const runMockInspection = async () => {
    setErr("");
    try {
      const r = await apiFetch<any>("/api/c/connectors/ecommerce/inspect", { method: "POST" });
      setMockRes(r.results || []);
      setNotice(`Adaptive DOM scanner inspected ${r.sites_inspected} authorised synthetic storefronts.`);
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const reviewCorr = async (id: string, decision: "ACCEPTED" | "REJECTED") => {
    try {
      await apiFetch(`/api/c/correlations/${id}/review`, { method: "POST", body: JSON.stringify({ decision }) });
      await loadList();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const testGuard = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const r = await apiFetch<any>("/api/c/policy/check", { method: "POST", body: JSON.stringify({ text: guardInput }) });
      setGuardResult(r);
    } catch (ex: any) {
      setErr(ex.message);
    }
  };

  const activeConv = detail?.conversation;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[22px] font-bold text-[#0B1F3A]">P3 · Interactive Honeypots & Suspect Profiling</h1>
          <p className="text-[13px] text-[#4B5563] flex flex-wrap items-center gap-2">
            <span>Zone C · Authorised accounts only · 25 Policy Guard blocks</span>
            <StatusBadge label={wsLive ? "WS LIVE" : "WS POLLING"} tone={wsLive ? "ok" : "neutral"} />
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canControl && (
            <Button variant="secondary" size="sm" onClick={() => setShowNewCase(!showNewCase)}>
              <Plus className="w-4 h-4" aria-hidden="true" /> New Case
            </Button>
          )}
          {canControl && activeConv && (
            <Button
              variant="danger"
              size="sm"
              onClick={() =>
                setDialog({
                  open: true,
                  action: "kill-switch",
                  title: "Activate Instant Kill Switch?",
                  desc: `Immediately halt all AI & outbound messages for ${activeConv.counterparty_handle}. Action logged permanently.`,
                })
              }
            >
              <ShieldAlert className="w-4 h-4" aria-hidden="true" /> {t("killSwitch")}
            </Button>
          )}
        </div>
      </div>

      {showNewCase && (
        <Panel title="Register Sanctioned Engagement Case">
          <form onSubmit={submitNewCase} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            <input placeholder="Complaint Ref" value={newCase.complaint_ref} onChange={(e) => setNewCase({ ...newCase, complaint_ref: e.target.value })} className="min-h-[40px] rounded border border-[#DDD9CE] px-3 text-[13px]" required />
            <input placeholder="Sanction Ref (mandatory)" value={newCase.sanction_ref} onChange={(e) => setNewCase({ ...newCase, sanction_ref: e.target.value })} className="min-h-[40px] rounded border border-[#DDD9CE] px-3 text-[13px]" required />
            <input placeholder="Target Handle / Site" value={newCase.target_handle} onChange={(e) => setNewCase({ ...newCase, target_handle: e.target.value })} className="min-h-[40px] rounded border border-[#DDD9CE] px-3 text-[13px]" required />
            <input placeholder="Approved Objective" value={newCase.objective} onChange={(e) => setNewCase({ ...newCase, objective: e.target.value })} className="min-h-[40px] rounded border border-[#DDD9CE] px-3 text-[13px]" required />
            <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2">
              <Button type="submit" size="sm">Create Engagement</Button>
            </div>
          </form>
        </Panel>
      )}

      <div className="tab-strip" role="tablist">
        {(
          [
            ["inbox", `Inbox (${convs.length})`],
            ["connectors", `Connectors (${connectors.length})`],
            ["correlations", `Correlations (${corrs.length})`],
            ["profiles", `Profiles (${profiles.length})`],
            ["guard", "Policy Guard (25)"],
          ] as const
        ).map(([k, lbl]) => (
          <button key={k} role="tab" aria-selected={section === k} type="button" onClick={() => setSection(k)} className={`min-h-[40px] lg:min-h-[34px] px-3.5 rounded-[6px] text-[13px] font-semibold ${section === k ? "bg-[#0B1F3A] text-white" : "bg-white border border-[#DDD9CE] text-[#0B1F3A] hover:bg-[#EDEAE0]"}`}>
            {lbl}
          </button>
        ))}
      </div>

      {notice && <div className="rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] text-[#166534] px-3 py-2 text-[13px]" role="status">{notice}</div>}
      {err && <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] text-[#9B1C1C] px-3 py-2 text-[13px]" role="alert">{err}</div>}

      {section === "inbox" && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-1 lg:hidden bg-[#EDEAE0] p-1 rounded-[8px]">
            {(["list", "chat", "controls"] as const).map((p) => (
              <button key={p} type="button" onClick={() => setMobilePane(p)} className={`min-h-[40px] rounded-[6px] text-[13px] font-semibold capitalize ${mobilePane === p ? "bg-[#0B1F3A] text-white" : "text-[#0B1F3A]"}`}>{p}</button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className={`${mobilePane === "list" ? "block" : "hidden"} lg:block lg:col-span-3`}>
              <Panel title="Engagements">
                <div className="space-y-2">
                  {convs.map((cv) => (
                    <button key={cv.id} type="button" onClick={() => { setActiveId(cv.id); setMobilePane("chat"); }} className={`w-full text-left rounded-[6px] border p-2.5 ${activeId === cv.id ? "border-[#0B1F3A] bg-[#E6ECF4]/50" : "border-[#DDD9CE] bg-white hover:bg-[#FAF9F5]"}`}>
                      <span className="font-bold text-[13px] text-[#0B1F3A] truncate block">{cv.counterparty_handle}</span>
                      <div className="flex flex-wrap gap-1 mt-1"><StatusBadge label={cv.kill_switch_active ? "KILLED" : cv.status} /></div>
                      <p className="text-[11px] text-[#4B5563] truncate mt-1">{cv.platform} · {cv.complaint_ref}</p>
                    </button>
                  ))}
                </div>
              </Panel>
            </div>

            <div className={`${mobilePane === "chat" ? "block" : "hidden"} lg:block lg:col-span-6`}>
              <Panel
                title={activeConv ? activeConv.counterparty_handle : "Conversation"}
                subtitle={activeConv ? `Sanction: ${activeConv.sanction_ref} · ${activeConv.platform}` : ""}
                action={
                  activeConv && (
                    <div className="flex gap-1">
                      <Button size="sm" variant="secondary" onClick={() => apiDownload(`/api/c/conversations/${activeConv.id}/export?fmt=csv`, `p3_${activeConv.counterparty_handle}.csv`)}>CSV</Button>
                      <Button size="sm" variant="secondary" onClick={() => apiDownload(`/api/c/conversations/${activeConv.id}/export?fmt=xlsx`, `p3_${activeConv.counterparty_handle}.xlsx`)}>XLSX</Button>
                      <Button size="sm" variant="secondary" onClick={() => apiDownload(`/api/c/conversations/${activeConv.id}/export?fmt=pdf`, `p3_${activeConv.counterparty_handle}.pdf`)}><Download className="w-3.5 h-3.5" aria-hidden="true" /> PDF</Button>
                    </div>
                  )
                }
              >
                <div className="space-y-3">
                  <div className="min-h-[260px] max-h-[380px] overflow-y-auto space-y-2.5 bg-[#FAF9F5] border border-[#EDEAE0] rounded-[6px] p-3">
                    {(detail?.messages || []).map((m: any) => (
                      <div key={m.id} className={`rounded-[6px] p-2.5 text-[13px] ${m.direction === "INBOUND" ? "bg-white border border-[#DDD9CE] mr-6" : "bg-[#0B1F3A] text-white ml-6"}`}>
                        <div className="flex items-center justify-between gap-2 text-[11px] opacity-80 mb-1">
                          <span className="font-semibold">{m.sender_type}</span>
                          <span className="mono">{m.sha256.slice(0, 10)}…</span>
                        </div>
                        <p>{m.body_text}</p>
                      </div>
                    ))}
                  </div>
                  {canControl && activeConv && (
                    <div className="space-y-2">
                      <label htmlFor="p3-msg" className="sr-only">Message text</label>
                      <textarea id="p3-msg" rows={2} value={msgText} onChange={(e) => setMsgText(e.target.value)} placeholder="Type manual reply (checked by 25 Policy Guard rules) or simulate inbound…" className="w-full rounded-[6px] border border-[#DDD9CE] px-3 py-2 text-[13px]" />
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" onClick={() => sendMsg("INVESTIGATOR")}><Send className="w-3.5 h-3.5" aria-hidden="true" /> Send (Guard Checked)</Button>
                        <Button size="sm" variant="secondary" onClick={() => sendMsg("COUNTERPARTY")}>Simulate Inbound</Button>
                      </div>
                    </div>
                  )}
                </div>
              </Panel>
            </div>

            <div className={`${mobilePane === "controls" ? "block" : "hidden"} lg:block lg:col-span-3 space-y-4`}>
              <Panel title="Investigator Controls">
                {activeConv && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[13px]">
                      <span>Status</span>
                      <StatusBadge label={activeConv.kill_switch_active ? "KILLED" : activeConv.status} />
                    </div>
                    <div className="text-[12px] text-[#4B5563]">MO Suggestion: <strong>{activeConv.suggested_mo}</strong></div>
                    {canControl && (
                      <div className="grid grid-cols-2 gap-1.5 pt-2">
                        <Button size="sm" variant="secondary" onClick={() => setDialog({ open: true, action: "pause", title: "Pause Conversation", desc: "Pause AI/outbound temporarily." })}><Pause className="w-3.5 h-3.5" aria-hidden="true" /> {t("pause")}</Button>
                        <Button size="sm" variant="secondary" onClick={() => runControl("resume", "Resumed by officer")}><Play className="w-3.5 h-3.5" aria-hidden="true" /> {t("resume")}</Button>
                        <Button size="sm" variant="brass" onClick={() => runControl("takeover", "Manual investigator takeover")}><UserCheck className="w-3.5 h-3.5" aria-hidden="true" /> {t("takeover")}</Button>
                        <Button size="sm" variant="danger" onClick={() => setDialog({ open: true, action: "stop", title: "Stop Engagement", desc: "Permanently halt engagement & lock kill switch." })}><Square className="w-3.5 h-3.5" aria-hidden="true" /> {t("stop")}</Button>
                      </div>
                    )}
                  </div>
                )}
              </Panel>
              <Panel title="Extracted Indicators" subtitle="Linked to raw_msg_id">
                <div className="space-y-2">
                  {(detail?.indicators || []).map((i: any) => (
                    <div key={i.id} className="border border-[#DDD9CE] rounded p-2 text-[12px] space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-semibold text-[#0B1F3A]">{i.indicator_type}</span>
                        <StatusBadge label={i.classification} />
                      </div>
                      <div className="mono break-all text-[#111827]" translate="no">{i.value}</div>
                    </div>
                  ))}
                </div>
              </Panel>
            </div>
          </div>
        </div>
      )}

      {section === "connectors" && (
        <div className="space-y-4">
          <Panel
            title="Truthful Platform Connector Matrix (NC-12)"
            subtitle="Only genuinely tested & authorised integrations report CONNECTED"
            action={canControl ? <Button size="sm" onClick={runMockInspection}><Globe className="w-4 h-4" aria-hidden="true" /> Run Adaptive DOM Agent (Mocksites A & B)</Button> : undefined}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {connectors.map((c) => (
                <div key={c.platform} className="border border-[#DDD9CE] rounded-[6px] p-3.5 bg-[#FAF9F5] space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[14px] text-[#0B1F3A]">{c.platform.replace(/_/g, " ")}</span>
                    <StatusBadge label={c.status} />
                  </div>
                  <p className="text-[12px] text-[#4B5563]">{c.status_reason}</p>
                  <div className="text-[11px] mono text-[#4B5563]">{c.integration_mode} · can_send={String(c.can_send)}</div>
                </div>
              ))}
            </div>
          </Panel>
          {mockRes.length > 0 && (
            <Panel title="Adaptive E-Commerce DOM Results" subtitle="Zero hardcoded site-specific selectors">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {mockRes.map((s) => (
                  <div key={s.site_file} className="border border-[#DDD9CE] rounded-[6px] p-3 space-y-2 text-[13px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#0B1F3A]">{s.title}</span>
                      <StatusBadge label={s.detected_interface} tone="ok" />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {s.extracted_indicators.map((ex: any, i: number) => (
                        <span key={i} className="mono text-[11px] bg-[#E6ECF4] text-[#0B1F3A] px-2 py-0.5 rounded">{ex.type}: {ex.value}</span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </div>
      )}

      {section === "correlations" && (
        <Panel title="Cross-Platform Correlations" subtitle="EXACT vs FUZZY labelled clearly. Shared indicator ≠ proven same person.">
          <div className="space-y-2.5">
            {corrs.map((c) => (
              <div key={c.id} className="border border-[#DDD9CE] rounded-[6px] p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge label={c.match_type} tone={c.match_type === "EXACT" ? "info" : "warn"} />
                    <span className="mono font-bold text-[#0B1F3A]" translate="no">{c.indicator_value}</span>
                    <StatusBadge label={c.human_status} />
                  </div>
                  <div className="text-[12px] text-[#4B5563]">{c.handle_a} ({c.platform_a}) ↔ {c.handle_b} ({c.platform_b}) · score={c.score}</div>
                </div>
                {canControl && (
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => reviewCorr(c.id, "ACCEPTED")}><Check className="w-3.5 h-3.5" aria-hidden="true" /> Accept</Button>
                    <Button size="sm" variant="danger" onClick={() => reviewCorr(c.id, "REJECTED")}><X className="w-3.5 h-3.5" aria-hidden="true" /> Reject</Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Panel>
      )}

      {section === "profiles" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {profiles.map((p) => (
            <Panel key={p.conversation_id} title={p.handle} subtitle={`${p.platform} · MO: ${p.suggested_mo}`} action={<StatusBadge label={p.status} />}>
              <div className="space-y-2 text-[13px]">
                <div className="text-[12px] text-[#4B5563]">Cross-platform matches: <strong>{p.correlations_count}</strong></div>
                <div className="flex flex-wrap gap-1.5">
                  {p.indicators.map((i: any, idx: number) => (
                    <span key={idx} className="mono text-[11px] bg-[#E6ECF4] text-[#0B1F3A] px-2 py-0.5 rounded">{i.type}: {i.value} ({i.classification})</span>
                  ))}
                </div>
                <p className="text-[11px] text-[#854D0E] bg-[#FEFCE8] border border-[#FDE68A] rounded p-2">{p.note}</p>
              </div>
            </Panel>
          ))}
        </div>
      )}

      {section === "guard" && (
        <Panel title="Deterministic Policy Guard Tester" subtitle="25 hard-blocked outbound categories run before every dispatch">
          <form onSubmit={testGuard} className="space-y-3">
            <label htmlFor="guard-test" className="block text-[13px] font-semibold text-[#111827]">Test Outbound Message Text</label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input id="guard-test" value={guardInput} onChange={(e) => setGuardInput(e.target.value)} className="flex-1 min-h-[44px] rounded-[6px] border border-[#DDD9CE] px-3 text-[14px]" />
              <Button type="submit"><ShieldCheck className="w-4 h-4" aria-hidden="true" /> Dry-Run Check</Button>
            </div>
            {guardResult && (
              <div className={`rounded-[6px] border p-3 text-[13px] ${guardResult.allowed ? "bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]" : "bg-[#FEF2F2] border-[#FECACA] text-[#9B1C1C]"}`}>
                <div className="font-bold">{guardResult.allowed ? "ALLOWED" : "BLOCKED"} · {guardResult.rule}</div>
                <div>{guardResult.reason}</div>
              </div>
            )}
          </form>
        </Panel>
      )}

      <ConfirmDialog
        open={Boolean(dialog?.open)}
        title={dialog?.title || ""}
        description={dialog?.desc || ""}
        confirmLabel={dialog?.action === "kill-switch" ? "Activate Kill Switch" : "Confirm"}
        onConfirm={(reason) => dialog && runControl(dialog.action, reason)}
        onCancel={() => setDialog(null)}
      />
    </div>
  );
}
