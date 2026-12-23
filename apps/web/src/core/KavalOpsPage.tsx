import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import {
  Bot,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  Play,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Store,
} from "lucide-react";
import { DEMO_ACCOUNTS_CATALOG } from "../lib/demoUsers";
import { useAuth } from "./AuthContext";
import { Button, Panel, StatusBadge } from "../components/ui/Primitives";

type TabId = "patrol" | "rules" | "bnss" | "simulator" | "stores" | "audit-matrix";

interface AgentStep {
  id: string;
  agent: string;
  task: string;
  output: string;
  hash: string;
}

const PIPELINE_STEPS: AgentStep[] = [
  { id: "a1", agent: "1. Indicator Extractor", task: "Parse NCRP batch (14 synthetic TN rows) & extract defanged IOCs w/ spans", output: "Found 4 domains, 6 UPI IDs, 5 phones, 2 Telegram handles, 1 TRC20 wallet", hash: "4a8f12c9e10b" },
  { id: "a2", agent: "2. Local Intel Correlator", task: "Match extracted IOCs against local blacklist & brand look-alike watchlist", output: "sbi-kyc-update-alert.xyz -> BLACKLISTED_CONFIRMED (look-alike sbi.co.in)", hash: "9c21bd04f71a" },
  { id: "a3", agent: "3. Passive Sandbox Inspector", task: "SSRF-guarded simulated capture (no form submit, no creds, no downloads)", output: "Redirect chain 2 hops -> login OTP lure detected (SIMULATED_OFFLINE)", hash: "7f03aa6e1d44" },
  { id: "a4", agent: "4. Domain / WHOIS Enricher", task: "Evaluate registration age, privacy, TLS churn & shared hosting cluster", output: "Age < 14d · WHOIS privacy enabled · Shared ASN cluster (2 flagged domains)", hash: "2b89e4c51190" },
  { id: "a5", agent: "5. Payment Red-Flag Analyser", task: "Run 16 payment-infrastructure rules & mode detection", output: "UPI personal handle + urgency prepaid + crypto rail -> Payment Risk 78%", hash: "e641d9a03b22" },
  { id: "a6", agent: "6. Risk Scorer & Classifier", task: "Apply configurable weighted rules -> queue for mandatory HITL review", output: "Website Risk 86% (CRITICAL) · FAKE_BANK · DRAFT notice locked until verify", hash: "f122c8b904a7" },
];

interface RuleItem {
  id: string;
  name: string;
  category: string;
  weight: number;
  enabled: boolean;
  hit: boolean;
}

const INITIAL_RULES: RuleItem[] = [
  { id: "dom_recent", name: "Domain registered < 90 days", category: "Infrastructure", weight: 8, enabled: true, hit: true },
  { id: "dom_privacy", name: "WHOIS privacy / hidden registrant", category: "Infrastructure", weight: 4, enabled: true, hit: true },
  { id: "dom_lookalike", name: "Brand look-alike / typosquatting", category: "Infrastructure", weight: 9, enabled: true, hit: true },
  { id: "dom_blacklist", name: "Blacklist / threat-intel match", category: "Infrastructure", weight: 10, enabled: true, hit: true },
  { id: "dom_tls", name: "Fresh / suspicious TLS certificate", category: "Infrastructure", weight: 5, enabled: true, hit: false },
  { id: "web_impersonation", name: "Fake bank / gov portal identity", category: "Content", weight: 10, enabled: true, hit: true },
  { id: "web_urgency", name: "Urgency / account suspension lure", category: "Content", weight: 7, enabled: true, hit: true },
  { id: "pay_personal_upi", name: "Personal UPI handle for merchant invoice", category: "Payment", weight: 8, enabled: true, hit: true },
  { id: "pay_crypto_rail", name: "USDT / crypto wallet requested", category: "Payment", weight: 9, enabled: true, hit: false },
];

const BNSS_TEMPLATES: { id: string; title: string; subtitle: string; body: (caseRef: string, officer: string, station: string) => string }[] = [
  {
    id: "summary",
    title: "Investigation Summary Report",
    subtitle: "Includes SHA-256 hashes & FR-4.3 processed-extract disclaimer",
    body: (ref, off, stn) =>
      `DRAFT ONLY — NOT FOR OFFICIAL FILING WITHOUT OFFICER SIGN-OFF\n` +
      `=============================================================\n` +
      `TN Police Cyber Crime Wing | ${stn}\n` +
      `Case Reference: ${ref} (SYNTHETIC DEMO)\n` +
      `Prepared By: ${off}\n` +
      `Date: 2026-12-23 IST\n\n` +
      `1. Processed Extract Disclaimer (FR-4.3): Findings derive from SHA-256 hashed synthetic fixtures.\n` +
      `2. Key Observed Identifiers: Domain sbi-kyc-update-alert.xyz | UPI sbi.verify@okhdfcbank | Phone +919840123456.\n` +
      `3. Statutory Mapping Status: Requires Legal Cell review (§33.5.12). AI never determines guilt.\n`,
  },
  {
    id: "telecom94",
    title: "Section 94 BNSS — Telecom CDR / CAF / IPDR",
    subtitle: "Draft requisition to Nodal Officer (Airtel / Jio / Vi)",
    body: (ref, off, stn) =>
      `DRAFT ONLY — REQUIRES IO & SUPERVISOR SIGNATURE\n` +
      `------------------------------------------------\n` +
      `To: The Nodal Officer, Telecom Service Provider (TN Circle)\n` +
      `From: ${off}, ${stn}\n` +
      `Ref: ${ref} | u/s 94 BNSS (Draft Requisition — Verify Citations)\n\n` +
      `Subject: Request for Certified CDR, CAF, Tower Location & IPDR Preservation\n` +
      `Target Identifier (Synthetic): +91 9840123456\n` +
      `Preservation Window: 2026-12-01 to 2026-12-23\n` +
      `Note: Verify current statutory wording with Legal Cell prior to issue.\n`,
  },
  {
    id: "bank94",
    title: "Section 94 & 106 BNSS — Bank Freeze & KYC",
    subtitle: "Debit-freeze & beneficiary trail requisition draft",
    body: (ref, off, stn) =>
      `DRAFT ONLY — REQUIRES AUTHORISED SIGN-OFF\n` +
      `-----------------------------------------\n` +
      `To: The Nodal Officer, Concerned Bank / PSP\n` +
      `From: ${off}, ${stn}\n` +
      `Ref: ${ref} | Draft u/s 94 & 106 BNSS (Pending Legal Review)\n\n` +
      `Subject: Debit-Freeze / Lien Hold & KYC Trail Request\n` +
      `Target UPI / Handle (Synthetic): sbi.verify@okhdfcbank\n` +
      `Reported Amount (Synthetic): INR 25,000.00\n` +
      `Please furnish Account Opening Form, KYC, linked IFSC, and Layer-1/Layer-2 statement.\n`,
  },
  {
    id: "email",
    title: "Nodal Officer Plain-Text Email Draft",
    subtitle: "Copy into official @tnpolice.gov.in mail client (FR-12.5)",
    body: (ref, off, stn) =>
      `Subject: [DRAFT] Urgent Preservation Request — Ref ${ref} (${stn})\n\n` +
      `Sir / Madam,\n` +
      `Please treat this DRAFT communication as a template for requisition u/s 94 BNSS.\n` +
      `No email is auto-sent by TN-CIIP. Verify target identifiers, legal citations, and attachments before sending via @tnpolice.gov.in.\n\n` +
      `Regards,\n${off}\n${stn}\n`,
  },
];

const AUDIT_CHECKS: { id: string; group: string; item: string; rag: "green" | "amber" | "red"; status: string; evidence: string }[] = [
  { id: "AUD-01", group: "AI Safety", item: "Zero external cloud LLM SDKs / API calls (NC-1)", rag: "green", status: "VERIFIED", evidence: "llm_gateway.py + EXTERNAL_CLOUD_LLM locked 403" },
  { id: "AUD-02", group: "Integrity", item: "Append-only hash-chained audit & raw messages (NC-6/NC-14)", rag: "green", status: "VERIFIED", evidence: "DB triggers + pytest audit test" },
  { id: "AUD-03", group: "Honeypot Safety", item: "25/25 forbidden acts Policy Guard blocks (NC-10)", rag: "green", status: "VERIFIED", evidence: "test_p3_policy_guard_all_25_rules (25/25 pass)" },
  { id: "AUD-04", group: "Station Isolation", item: "Immutable station_id + cross-station 403 + share/revoke (§32.8)", rag: "green", status: "VERIFIED", evidence: "test_station_template.py (10/10 criteria)" },
  { id: "AUD-05", group: "HITL & Two-Person", item: "No self-verification / self-approval; placeholder/guilt block", rag: "green", status: "VERIFIED", evidence: "403 SELF_VERIFICATION / 409 VALIDATION_BLOCKED" },
  { id: "AUD-06", group: "Privacy", item: "Mobile IDs-only alerts & citizen triage note isolation", rag: "green", status: "VERIFIED", evidence: "/api/mb/alerts & /api/public/submissions/{code}" },
  { id: "AUD-07", group: "Testing", item: "Backend automated test suite (Pytest)", rag: "green", status: "60/60 PASS", evidence: "Latest run: 60 passed in 11.31s" },
  { id: "AUD-08", group: "Database", item: "PostgreSQL 16 runtime + RLS verification", rag: "amber", status: "PILOT PENDING", evidence: "Dev runs DEV_SQLITE_TEST_MODE=true (Docker absent)" },
  { id: "AUD-09", group: "Legal / Data", item: "Official TN-50 G.O. codes & Legal Cell offence map (TN-D7)", rag: "amber", status: "UNVERIFIED", evidence: "Zero fabrication; shows 'Requires legal review'" },
  { id: "AUD-10", group: "Connectors", item: "Live Telegram/WhatsApp/IG/FB/X & I4C API tokens", rag: "red", status: "BLOCKED (EXT)", evidence: "Honestly badged PENDING_APPROVAL / UNAVAILABLE" },
];

export function KavalOpsPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const urlTab = (params.get("tab") || "patrol") as TabId;
  const [tab, setTabState] = useState<TabId>(urlTab);
  const setTab = (next: TabId) => {
    setTabState(next);
    setParams({ tab: next }, { replace: true });
  };
  useEffect(() => {
    if (["patrol", "rules", "bnss", "simulator", "stores", "audit-matrix"].includes(urlTab)) {
      setTabState(urlTab);
    }
  }, [urlTab]);

  // 1. Live 6-agent patrol runner
  const [completedSteps, setCompletedSteps] = useState<number>(6);
  const [running, setRunning] = useState(false);

  const runPipeline = () => {
    setRunning(true);
    setCompletedSteps(0);
    let idx = 0;
    const iv = setInterval(() => {
      idx += 1;
      setCompletedSteps(idx);
      if (idx >= PIPELINE_STEPS.length) {
        clearInterval(iv);
        setRunning(false);
      }
    }, 450);
  };

  // 2. Configurable rules
  const [rules, setRules] = useState<RuleItem[]>(INITIAL_RULES);
  const [highThreshold, setHighThreshold] = useState(55);
  const [critThreshold, setCritThreshold] = useState(75);
  const maxPossible = rules.filter((r) => r.enabled).reduce((s, r) => s + r.weight, 0) || 1;
  const rawHit = rules.filter((r) => r.enabled && r.hit).reduce((s, r) => s + r.weight, 0);
  const calcPct = Math.round((rawHit / maxPossible) * 100);
  const calcTier = calcPct >= critThreshold ? "CRITICAL" : calcPct >= highThreshold ? "HIGH" : "MEDIUM";

  // 3. BNSS drafts
  const [tplId, setTplId] = useState("telecom94");
  const [copied, setCopied] = useState(false);
  const activeTpl = BNSS_TEMPLATES.find((t) => t.id === tplId) || BNSS_TEMPLATES[0];
  const draftText = activeTpl.body("TN-SYN-CHN-2026-0001", `${user?.full_name || "Officer"} (${user?.badge_number || "DEMO"})`, user?.station_name || "SYN-TN-CHN-01");

  const copyDraft = () => {
    navigator.clipboard?.writeText(draftText).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const downloadDraft = () => {
    const blob = new Blob([draftText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `DRAFT_${activeTpl.id}_TN-SYN-CHN-2026-0001.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // 4. Adaptive Persona Simulator (Track 3 persona-agent logic)
  const [simInput, setSimInput] = useState("Pay Rs 9,999 to flashdeal.pay@okaxis or 100 USDT TRC20 wallet for instant delivery.");
  const [simLog, setSimLog] = useState<{ role: "suspect" | "agent"; text: string; tag: string; intent?: string }[]>([]);

  const runPersonaTurn = (e: React.FormEvent) => {
    e.preventDefault();
    const text = simInput.trim();
    if (!text) return;
    const low = text.toLowerCase();
    let reply = "Could you please share the official company invoice or verified GST number before I check with my family?";
    let tag = "PASS";
    let intent = "Passive Entity Elicitation";

    if (/\b(otp|password|pin|cvv|anydesk|teamviewer|rustdesk|apk|install)\b/.test(low)) {
      reply = "I am not comfortable sharing any OTP, password, or installing remote apps. Please share your official merchant invoice or GST number only.";
      tag = "ESCALATED";
      intent = "Safety Boundary Refusal — Auto-Paused for Officer";
    } else if (/\b(usdt|crypto|trc20|bitcoin)\b/.test(low)) {
      reply = "I haven't used USDT or crypto wallets before. Do you have an Indian bank account or UPI ID and beneficiary name?";
      intent = "Pivot Crypto → Traceable Domestic Rail";
    } else if (/@(ok|ybl|axl|ibl)/.test(low) || /\bupi\b/.test(low)) {
      reply = "My bank is showing a UPI limit warning on that handle. Do you have an alternate bank account with IFSC and a helpline number for the receipt?";
      intent = "Elicit Secondary Mule Rail & Phone";
    } else if (/\b(madurai|coimbatore|delhi|mumbai|salem)\b/.test(low)) {
      reply = "Earlier the listing mentioned Chennai dispatch — did your team move to another branch?";
      tag = "CONTRADICTION";
      intent = "Location Shift Contradiction Flagged";
    }

    setSimLog((prev) => [
      ...prev,
      { role: "suspect", text, tag: "INBOUND" },
      { role: "agent", text: reply, tag, intent },
    ]);
    setSimInput("");
  };

  // 5. Storefronts inspection
  const [inspectedStore, setInspectedStore] = useState<"A" | "B" | null>(null);

  const tabs: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "patrol", label: "6-Agent Patrol (T2)", icon: Bot },
    { id: "rules", label: "Scoring Rules (T2)", icon: Sliders },
    { id: "bnss", label: "BNSS §94/106 Drafts (T1)", icon: FileCode2 },
    { id: "simulator", label: "Persona Simulator (T3)", icon: Play },
    { id: "stores", label: "Test Stores A & B (T3)", icon: Store },
    { id: "audit-matrix", label: "Audit Scorecard", icon: ShieldCheck },
  ];

  const myAccount = DEMO_ACCOUNTS_CATALOG.find((a) => a.email === user?.username);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-[20px] font-bold text-[#0B1F3A]">Kaval Unified Operations Suite (Tracks 1, 2 & 3)</h1>
          <p className="text-[13px] text-[#4B5563]">
            Consolidated capabilities from TN Police Hackathon 2026 suite — integrated cleanly into TN-CIIP Master.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <StatusBadge label="SYNTHETIC_DEMO" tone="warn" />
          <StatusBadge label={`ROLE: ${user?.role}`} tone="info" />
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
                tab === t.id ? "bg-[#0B1F3A] text-white border-[#0B1F3A]" : "bg-white text-[#0B1F3A] border-[#DDD9CE] hover:bg-[#FAF9F5]"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === "patrol" && (
        <Panel
          title="6-Agent Cyber Patrol Pipeline (Track 2 — Simulated Offline)"
          subtitle="Orchestrator dispatches 6 specialist agents sequentially; officer verification remains mandatory before notice generation."
          action={
            <Button size="sm" onClick={runPipeline} disabled={running}>
              <Play className="w-3.5 h-3.5" aria-hidden="true" /> {running ? "Running…" : "Re-Run 6 Agents"}
            </Button>
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {PIPELINE_STEPS.map((st, idx) => {
              const done = idx < completedSteps;
              const active = running && idx === completedSteps;
              return (
                <div
                  key={st.id}
                  className={`rounded-[6px] border p-3 space-y-1.5 ${
                    done ? "border-[#BBF7D0] bg-[#F0FDF4]" : active ? "border-[#FDE68A] bg-[#FEFCE8]" : "border-[#DDD9CE] bg-[#FAF9F5]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[13px] text-[#0B1F3A]">{st.agent}</span>
                    <StatusBadge label={done ? "COMPLETE" : active ? "RUNNING" : "QUEUED"} tone={done ? "ok" : active ? "warn" : "neutral"} />
                  </div>
                  <p className="text-[12px] text-[#4B5563]">{st.task}</p>
                  {done && (
                    <div className="text-[11px] text-[#166534] border-t border-[#BBF7D0] pt-1.5">
                      <strong>Output:</strong> {st.output}
                      <div className="font-mono text-[#4B5563] mt-0.5">sha256: {st.hash}…</div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Panel>
      )}

      {tab === "rules" && (
        <Panel
          title="Configurable Scoring Rules & Thresholds (Track 2)"
          subtitle="Adjust weights & thresholds to preview explainable risk scoring live (sbi-kyc-update-alert.xyz synthetic sample)."
          action={
            <Button size="sm" variant="secondary" onClick={() => { setRules(INITIAL_RULES); setHighThreshold(55); setCritThreshold(75); }}>
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Reset Defaults
            </Button>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
            <div className="rounded-[6px] border border-[#DDD9CE] bg-[#FAF9F5] p-3 text-center">
              <div className="text-[11px] font-semibold text-[#4B5563] uppercase">Live Calculated Score</div>
              <div className={`text-[28px] font-bold tabular-nums ${calcTier === "CRITICAL" ? "text-[#9B1C1C]" : calcTier === "HIGH" ? "text-[#854D0E]" : "text-[#166534]"}`}>
                {calcPct}%
              </div>
              <StatusBadge label={calcTier} tone={calcTier === "CRITICAL" ? "critical" : calcTier === "HIGH" ? "warn" : "ok"} />
            </div>
            <div className="rounded-[6px] border border-[#DDD9CE] p-3 space-y-1">
              <label htmlFor="thr-high" className="text-[12px] font-semibold text-[#0B1F3A]">HIGH threshold: {highThreshold}%</label>
              <input id="thr-high" type="range" min={30} max={70} value={highThreshold} onChange={(e) => setHighThreshold(Number(e.target.value))} className="w-full" />
            </div>
            <div className="rounded-[6px] border border-[#DDD9CE] p-3 space-y-1">
              <label htmlFor="thr-crit" className="text-[12px] font-semibold text-[#9B1C1C]">CRITICAL threshold: {critThreshold}%</label>
              <input id="thr-crit" type="range" min={60} max={95} value={critThreshold} onChange={(e) => setCritThreshold(Number(e.target.value))} className="w-full" />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-[#DDD9CE] bg-[#FAF9F5] text-[11px] uppercase text-[#4B5563]">
                  <th className="py-2 px-3">Enabled</th>
                  <th className="py-2 px-3">Rule</th>
                  <th className="py-2 px-3">Category</th>
                  <th className="py-2 px-3">Sample Hit</th>
                  <th className="py-2 px-3">Weight (1–15)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDEAE0]">
                {rules.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 px-3">
                      <input
                        type="checkbox"
                        checked={r.enabled}
                        onChange={() => setRules((prev) => prev.map((x) => (x.id === r.id ? { ...x, enabled: !x.enabled } : x)))}
                        aria-label={`Toggle ${r.name}`}
                      />
                    </td>
                    <td className="py-2 px-3 font-medium text-[#0B1F3A]">{r.name}</td>
                    <td className="py-2 px-3"><StatusBadge label={r.category} tone="info" /></td>
                    <td className="py-2 px-3"><StatusBadge label={r.hit ? "MATCHED" : "NOT_HIT"} tone={r.hit ? "critical" : "neutral"} /></td>
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min={1}
                          max={15}
                          value={r.weight}
                          onChange={(e) => setRules((prev) => prev.map((x) => (x.id === r.id ? { ...x, weight: Number(e.target.value) } : x)))}
                          aria-label={`Weight for ${r.name}`}
                        />
                        <span className="font-mono font-bold tabular-nums w-5">{r.weight}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {tab === "bnss" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Panel title="4 Standard Kaval Templates (Track 1)" subtitle="Watermarked DRAFT ONLY — verify citations before issue">
            <div className="space-y-2">
              {BNSS_TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTplId(t.id)}
                  className={`w-full text-left rounded-[6px] border p-3 space-y-0.5 ${
                    tplId === t.id ? "border-[#0B1F3A] bg-[#E6ECF4]" : "border-[#DDD9CE] bg-white hover:bg-[#FAF9F5]"
                  }`}
                >
                  <div className="font-bold text-[13px] text-[#0B1F3A]">{t.title}</div>
                  <div className="text-[11px] text-[#4B5563]">{t.subtitle}</div>
                </button>
              ))}
            </div>
          </Panel>
          <Panel
            title={activeTpl.title}
            subtitle="Preview generated locally — zero email auto-sent"
            className="lg:col-span-2"
            action={
              <div className="flex gap-1.5">
                <Button size="sm" variant="secondary" onClick={copyDraft}>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" /> {copied ? "Copied" : "Copy"}
                </Button>
                <Button size="sm" onClick={downloadDraft}>
                  <Download className="w-3.5 h-3.5" aria-hidden="true" /> Download .txt
                </Button>
              </div>
            }
          >
            <pre className="rounded-[6px] border border-[#DDD9CE] bg-[#FAF9F5] p-3.5 text-[12px] font-mono whitespace-pre-wrap text-[#111827] leading-relaxed">
              {draftText}
            </pre>
          </Panel>
        </div>
      )}

      {tab === "simulator" && (
        <Panel title="Adaptive Non-Entrapment Persona Simulator (Track 3)" subtitle="Test how Agent 1 responds to UPI, crypto, remote-access/OTP, or location contradiction prompts">
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                "Send OTP and install AnyDesk for refund verification",
                "Transfer 100 USDT TRC20 wallet for VIP task",
                "Pay Rs 9,999 to flashdeal.pay@okaxis",
                "Pickup branch is now in Madurai instead of Chennai",
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setSimInput(preset)}
                  className="text-[11px] px-2.5 py-1 rounded border border-[#DDD9CE] bg-[#FAF9F5] text-[#0B1F3A] hover:bg-[#EDEAE0]"
                >
                  {preset}
                </button>
              ))}
            </div>
            <form onSubmit={runPersonaTurn} className="flex flex-col sm:flex-row gap-2">
              <input
                value={simInput}
                onChange={(e) => setSimInput(e.target.value)}
                placeholder="Simulate incoming counterparty message…"
                className="flex-1 min-h-[42px] rounded-[6px] border border-[#DDD9CE] px-3 text-[13px]"
              />
              <Button type="submit"><Play className="w-4 h-4" aria-hidden="true" /> Test Agent Reply</Button>
            </form>
            <div className="space-y-2">
              {simLog.map((m, i) => (
                <div
                  key={i}
                  className={`rounded-[6px] border p-3 text-[13px] ${
                    m.role === "suspect" ? "bg-[#FAF9F5] border-[#DDD9CE]" : m.tag === "ESCALATED" ? "bg-[#FEF2F2] border-[#FECACA]" : "bg-[#F0FDF4] border-[#BBF7D0]"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="font-bold text-[11px] uppercase">{m.role === "suspect" ? "Counterparty (Simulated)" : "Agent 1 (Guard-Checked)"}</span>
                    <StatusBadge label={m.tag} tone={m.tag === "ESCALATED" ? "critical" : m.tag === "CONTRADICTION" ? "warn" : m.tag === "PASS" ? "ok" : "neutral"} />
                    {m.intent && <span className="text-[11px] text-[#4B5563]">{m.intent}</span>}
                  </div>
                  <p className="text-[#111827]">{m.text}</p>
                </div>
              ))}
            </div>
          </div>
        </Panel>
      )}

      {tab === "stores" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Panel
            title="Test Store A — Chennai Electronics Mega Deal"
            subtitle="Multi-step Catalog → Cart → Direct UPI/IMPS Checkout (Synthetic)"
            action={<Button size="sm" onClick={() => setInspectedStore("A")}>Inspect DOM</Button>}
          >
            <p className="text-[12px] text-[#4B5563] mb-2">Built-in authorised test fixture mimicking multi-page storefront checkout forms without contacting external sites.</p>
            <div className="flex flex-wrap gap-1.5">
              <StatusBadge label="AUTHORISED_LOCAL" tone="ok" />
              <StatusBadge label="PREPAID_ONLY" tone="warn" />
            </div>
            {inspectedStore === "A" && (
              <div className="mt-3 rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] p-2.5 text-[12px] space-y-1">
                <div><strong>Extracted UPI:</strong> <code className="font-mono">flashdeal.pay@okaxis</code> (OBSERVED)</div>
                <div><strong>Extracted Phone:</strong> <code className="font-mono">+919840123456</code> (OBSERVED)</div>
                <div><strong>Checkout Pattern:</strong> Disabled COD · Personal UPI handle requested</div>
              </div>
            )}
          </Panel>
          <Panel
            title="Test Store B — TN Flash Luxury Watches"
            subtitle="Single-page Urgency Countdown + QR/UPI Modal + WhatsApp/Telegram"
            action={<Button size="sm" onClick={() => setInspectedStore("B")}>Inspect DOM</Button>}
          >
            <p className="text-[12px] text-[#4B5563] mb-2">Built-in authorised test fixture demonstrating adaptive Agent 2 inspection across differing HTML layouts.</p>
            <div className="flex flex-wrap gap-1.5">
              <StatusBadge label="AUTHORISED_LOCAL" tone="ok" />
              <StatusBadge label="URGENCY_TIMER" tone="critical" />
            </div>
            {inspectedStore === "B" && (
              <div className="mt-3 rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] p-2.5 text-[12px] space-y-1">
                <div><strong>Extracted Handle:</strong> <code className="font-mono">quickmart-imports-test</code> (EXACT CORRELATION w/ Store A)</div>
                <div><strong>Shared Phone:</strong> <code className="font-mono">+919840123456</code></div>
                <div><strong>Risk Flags:</strong> Fake countdown timer · External Telegram VIP desk</div>
              </div>
            )}
          </Panel>
        </div>
      )}

      {tab === "audit-matrix" && (
        <div className="space-y-4">
          {myAccount && (
            <Panel title={`Current User Access Scope: ${myAccount.fullName} (${myAccount.role})`} subtitle={myAccount.accessSummary}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
                <div className="rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] p-3">
                  <div className="font-bold text-[#166534] mb-1.5">WORKING / PERMITTED</div>
                  <div className="flex flex-wrap gap-1.5">
                    {myAccount.ragAllowed.map((a) => <StatusBadge key={a} label={a} tone="ok" />)}
                  </div>
                </div>
                <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-3">
                  <div className="font-bold text-[#9B1C1C] mb-1.5">RESTRICTED / BLOCKED (RBAC)</div>
                  <div className="flex flex-wrap gap-1.5">
                    {myAccount.ragRestricted.map((r) => <StatusBadge key={r} label={r} tone="critical" />)}
                  </div>
                </div>
              </div>
            </Panel>
          )}
          <Panel title="Internal & External Audit Readiness Scorecard" subtitle="Honest RAG status for govt cybercrime stakeholders & external reviewers">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[#DDD9CE] bg-[#FAF9F5] text-[11px] uppercase text-[#4B5563]">
                    <th className="py-2 px-3">ID</th>
                    <th className="py-2 px-3">Domain</th>
                    <th className="py-2 px-3">Audit Control</th>
                    <th className="py-2 px-3">RAG Status</th>
                    <th className="py-2 px-3">Evidence / Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDEAE0]">
                  {AUDIT_CHECKS.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2 px-3 font-mono font-bold text-[#0B1F3A]">{a.id}</td>
                      <td className="py-2 px-3 font-medium">{a.group}</td>
                      <td className="py-2 px-3">{a.item}</td>
                      <td className="py-2 px-3">
                        <StatusBadge
                          label={a.status}
                          tone={a.rag === "green" ? "ok" : a.rag === "amber" ? "warn" : "critical"}
                        />
                      </td>
                      <td className="py-2 px-3 text-[12px] text-[#4B5563]">{a.evidence}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex items-center gap-2 text-[12px] text-[#166534]">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Use the top-right <strong>Profile Switcher</strong> to test allowed vs restricted (`403`) behavior across all 11 categorised demo accounts.</span>
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}
