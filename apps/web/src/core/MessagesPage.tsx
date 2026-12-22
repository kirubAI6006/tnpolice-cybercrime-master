import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { CheckCheck, MessageSquare, Send } from "lucide-react";
import { apiFetch, IS_STATIC_DEMO } from "../lib/api";
import { useAuth } from "./AuthContext";
import { Button, Panel, StatusBadge } from "../components/ui/Primitives";

const CHANNELS = [
  { id: "patrol-triage", label: "#patrol-triage", desc: "P1 domain & NCRP handoffs" },
  { id: "supervisor-escalations", label: "#supervisor-escalations", desc: "Approvals & urgent alerts" },
  { id: "legal-review", label: "#legal-review", desc: "Sec 79(3)(b) & sanction queries" },
  { id: "system-alerts", label: "#system-alerts", desc: "Operational status & audit notes" },
];

export function MessagesPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const channel = params.get("channel") || "supervisor-escalations";
  const setChannel = (c: string) => setParams({ channel: c }, { replace: true });

  const [messages, setMessages] = useState<any[]>([]);
  const [wsLive, setWsLive] = useState(false);
  const [body, setBody] = useState("");
  const [caseRef, setCaseRef] = useState("");
  const [priority, setPriority] = useState<"NORMAL" | "HIGH" | "URGENT">("NORMAL");
  const [err, setErr] = useState("");

  const load = async (ch = channel) => {
    try {
      const res = await apiFetch<any>(`/api/core/messages?channel=${encodeURIComponent(ch)}`);
      setMessages(res.messages || []);
    } catch (e: any) {
      setErr(e.message);
    }
  };

  useEffect(() => {
    load(channel);
  }, [channel]);

  useEffect(() => {
    if (IS_STATIC_DEMO) {
      setWsLive(false);
      return;
    }
    const proto = window.location.protocol === "https:" ? "wss" : "ws";
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(`${proto}://${window.location.host}/api/core/ws`);
      ws.onopen = () => setWsLive(true);
      ws.onclose = () => setWsLive(false);
      ws.onmessage = () => load(channel);
    } catch {
      setWsLive(false);
    }
    return () => ws?.close();
  }, [channel]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    setErr("");
    try {
      await apiFetch("/api/core/messages", {
        method: "POST",
        body: JSON.stringify({ channel, case_ref: caseRef || undefined, priority, body }),
      });
      setBody("");
      setCaseRef("");
      await load(channel);
    } catch (ex: any) {
      setErr(ex.message);
    }
  };

  const markRead = async () => {
    await apiFetch(`/api/core/messages/${encodeURIComponent(channel)}/read`, { method: "POST" });
    await load(channel);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[22px] font-bold text-[#0B1F3A]">Internal Officer Messaging & Alerts</h1>
          <p className="text-[13px] text-[#4B5563] flex flex-wrap items-center gap-2">
            <span>Audited departmental handoffs</span>
            <StatusBadge label={wsLive ? "WS LIVE" : "WS POLLING"} tone={wsLive ? "ok" : "neutral"} />
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={markRead}>
          <CheckCheck className="w-4 h-4" aria-hidden="true" /> Mark Channel Read
        </Button>
      </div>

      <div className="bg-[#FDF8EC] border border-[#E7D3A3] rounded-[6px] px-3 py-2 text-[12px] text-[#854D0E]">
        NC-3 Boundary: Reference case IDs only — never paste raw P2 CDR/IPDR/CAF/bank evidence into remote/mobile messaging.
      </div>

      {err && <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] text-[#9B1C1C] px-3 py-2 text-[13px]" role="alert">{err}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Panel title="Channels" className="lg:col-span-3">
          <div className="space-y-1.5">
            {CHANNELS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setChannel(c.id)}
                className={`w-full text-left rounded-[6px] border p-2.5 ${
                  channel === c.id ? "border-[#0B1F3A] bg-[#E6ECF4]/60" : "border-[#DDD9CE] bg-white hover:bg-[#FAF9F5]"
                }`}
              >
                <div className="font-bold text-[13px] text-[#0B1F3A] flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" /> {c.label}
                </div>
                <div className="text-[11px] text-[#4B5563] mt-0.5">{c.desc}</div>
              </button>
            ))}
          </div>
        </Panel>

        <Panel title={`#${channel}`} subtitle="All messages stamped in core audit log" className="lg:col-span-9">
          <div className="space-y-3">
            <div className="min-h-[280px] max-h-[420px] overflow-y-auto space-y-2.5 bg-[#FAF9F5] border border-[#EDEAE0] rounded-[6px] p-3">
              {messages.length === 0 ? (
                <p className="text-[13px] text-[#4B5563]">No messages in this channel yet.</p>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className={`rounded-[6px] border p-3 text-[13px] ${m.sender_id === user?.user_id ? "bg-[#0B1F3A] text-white border-[#0B1F3A] ml-6" : "bg-white border-[#DDD9CE] mr-6"}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] mb-1 opacity-90">
                      <span className="font-bold">{m.sender_name} · {m.sender_role.replace(/_/g, " ")}</span>
                      <div className="flex items-center gap-1.5">
                        {m.priority !== "NORMAL" && <StatusBadge label={m.priority} />}
                        {m.case_ref && <span className="mono px-1.5 py-0.5 rounded bg-black/10">{m.case_ref}</span>}
                      </div>
                    </div>
                    <p className="whitespace-pre-wrap">{m.body}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={send} className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  placeholder="Optional Case Ref (e.g. NCRP-2026-TN-9001)"
                  value={caseRef}
                  onChange={(e) => setCaseRef(e.target.value)}
                  className="sm:col-span-2 min-h-[40px] rounded-[6px] border border-[#DDD9CE] px-3 text-[13px]"
                />
                <select aria-label="Message priority" value={priority} onChange={(e) => setPriority(e.target.value as any)} className="min-h-[40px] rounded-[6px] border border-[#DDD9CE] px-3 text-[13px]">
                  <option value="NORMAL">Normal</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </select>
              </div>
              <div className="flex gap-2">
                <label htmlFor="msg-body" className="sr-only">Message text</label>
                <input
                  id="msg-body"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Type internal operational message…"
                  className="flex-1 min-h-[44px] rounded-[6px] border border-[#DDD9CE] px-3 text-[14px]"
                  required
                />
                <Button type="submit">
                  <Send className="w-4 h-4" aria-hidden="true" /> Send
                </Button>
              </div>
            </form>
          </div>
        </Panel>
      </div>
    </div>
  );
}
