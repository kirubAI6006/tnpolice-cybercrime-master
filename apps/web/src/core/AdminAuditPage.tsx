import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { Download, ShieldCheck } from "lucide-react";
import { apiDownload, apiFetch } from "../lib/api";
import { useAuth } from "./AuthContext";
import { Button, HashBadge, Panel, StatusBadge } from "../components/ui/Primitives";

export function AdminAuditPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") || "audit") as "audit" | "flags" | "rules" | "ops" | "users";
  const setTab = (t: string) => setParams({ tab: t }, { replace: true });

  const [audit, setAudit] = useState<any | null>(null);
  const [flags, setFlags] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [models, setModels] = useState<any | null>(null);
  const [rules, setRules] = useState<any | null>(null);
  const [metrics, setMetrics] = useState<any | null>(null);
  const [retention, setRetention] = useState<any | null>(null);
  const [pilotPh, setPilotPh] = useState<any | null>(null);
  const [pkgText, setPkgText] = useState("");
  const [pkgResult, setPkgResult] = useState<any | null>(null);
  const [anonMsg, setAnonMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    apiFetch<any>("/api/core/audit?limit=80").then(setAudit).catch((e) => setErr(e.message));
    apiFetch<any>("/api/core/flags").then((r) => setFlags(r.flags || [])).catch(() => {});
    apiFetch<any>("/api/core/models").then(setModels).catch(() => {});
    apiFetch<any>("/api/core/config/rules").then(setRules).catch(() => {});
    apiFetch<any>("/api/core/metrics?format=json").then(setMetrics).catch(() => {});
    apiFetch<any>("/api/core/governance/retention-summary").then(setRetention).catch(() => {});
    apiFetch<any>("/api/core/governance/pilot-placeholders").then(setPilotPh).catch(() => {});
    if (user?.role === "ADMIN") {
      apiFetch<any>("/api/core/users").then((r) => setUsers(r.users || [])).catch(() => {});
    }
  }, [user?.role]);

  const verifyPkg = async () => {
    setErr(""); setPkgResult(null);
    try {
      const parsed = JSON.parse(pkgText);
      const r = await apiFetch<any>("/api/core/common-cases/verify-package", { method: "POST", body: JSON.stringify({ package: parsed }) });
      setPkgResult(r);
    } catch (e: any) {
      setErr(e?.message || "Invalid JSON package");
    }
  };

  const runAnonExport = async () => {
    try {
      const r = await apiFetch<any>("/api/b/admin/anonymise", { method: "POST" });
      setAnonMsg(`Anonymised export ready: ${r.file_name} (${r.record_count} rows, SHA-256 ${r.sha256.slice(0, 12)}…)`);
    } catch (e: any) {
      setErr(e.message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[22px] font-bold text-[#0B1F3A]">Audit Chain, Rules & Administration</h1>
          <p className="text-[13px] text-[#4B5563]">Append-only SHA-256 hash chain — UPDATE/DELETE blocked at DB trigger level</p>
        </div>
        {user?.role === "ADMIN" && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={runAnonExport}>P2 Anonymised Export</Button>
            <Button size="sm" variant="secondary" onClick={() => apiDownload("/api/core/audit/export", "tnciip_audit.csv")}>
              <Download className="w-4 h-4" aria-hidden="true" /> Export CSV
            </Button>
          </div>
        )}
      </div>

      <div className="tab-strip" role="tablist">
        {(
          [
            ["audit", "Audit & Models"],
            ["flags", `Feature Flags (${flags.length})`],
            ["rules", "YAML Rules & 21 Categories"],
            ["ops", "Metrics & Retention"],
            ...(user?.role === "ADMIN" ? [["users", `Officers (${users.length})`]] : []),
          ] as [string, string][]
        ).map(([k, lbl]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            type="button"
            onClick={() => setTab(k)}
            className={`min-h-[40px] lg:min-h-[34px] px-3.5 rounded-[6px] text-[13px] font-semibold ${
              tab === k ? "bg-[#0B1F3A] text-white" : "bg-white border border-[#DDD9CE] text-[#0B1F3A] hover:bg-[#EDEAE0]"
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {anonMsg && <div className="rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] text-[#166534] px-3 py-2 text-[13px]" role="status">{anonMsg}</div>}
      {err && <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] text-[#9B1C1C] px-3 py-2 text-[13px]">{err}</div>}

      {tab === "audit" && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Panel title="Hash Chain Integrity" subtitle="Verified server-side across all events">
              <div className="flex items-center gap-3">
                <ShieldCheck className={`w-7 h-7 ${audit?.chain?.valid ? "text-[#166534]" : "text-[#9B1C1C]"}`} aria-hidden="true" />
                <div>
                  <StatusBadge label={audit?.chain?.valid ? "VALID" : "HASH_MISMATCH"} />
                  <div className="text-[12px] text-[#4B5563] mt-1 tabular-nums">
                    Checked {audit?.chain?.checked ?? 0} immutable rows
                  </div>
                </div>
              </div>
            </Panel>

            <Panel title="Local AI Model Registry" subtitle="Zero cloud APIs (NC-1)">
              <div className="space-y-1.5 text-[13px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#0B1F3A]">Ollama Runtime</span>
                  <StatusBadge label={models?.runtime?.status || "NOT_RUN_OFFLINE"} />
                </div>
                {(models?.models || []).map((m: any) => (
                  <div key={m.model_id} className="text-[12px] text-[#4B5563] flex flex-wrap items-center justify-between gap-2 border-t border-[#EDEAE0] pt-1.5">
                    <span className="mono">{m.model_name}</span>
                    <HashBadge value={m.weights_sha256} />
                  </div>
                ))}
              </div>
            </Panel>
          </div>

          <Panel title="Immutable Audit Events (Latest 80)">
            {/* Mobile ledger cards */}
            <div className="space-y-2 md:hidden">
              {(audit?.events || []).map((ev: any) => (
                <div key={ev.log_id} className="border border-[#DDD9CE] rounded-[6px] p-3 bg-[#FAF9F5] space-y-1 text-[12px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0B1F3A]">#{ev.log_id} · {ev.module_name}</span>
                    <span className="text-[#4B5563]">{ev.client_surface}</span>
                  </div>
                  <div className="font-semibold text-[#111827]">{ev.action_type}</div>
                  <div className="text-[#4B5563]">{ev.actor_role || "SYSTEM"}{ev.case_ref ? ` · ${ev.case_ref}` : ""}</div>
                  <HashBadge value={ev.entry_hash} />
                </div>
              ))}
            </div>
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-[12px] border-collapse">
                <thead>
                  <tr className="border-b border-[#DDD9CE] text-[#4B5563]">
                    <th className="py-2 pr-3">#</th>
                    <th className="py-2 pr-3">Module</th>
                    <th className="py-2 pr-3">Action</th>
                    <th className="py-2 pr-3">Role / Surface</th>
                    <th className="py-2 pr-3">Case Ref</th>
                    <th className="py-2">Entry Hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDEAE0]">
                  {(audit?.events || []).map((ev: any) => (
                    <tr key={ev.log_id}>
                      <td className="py-2 pr-3 tabular-nums mono">{ev.log_id}</td>
                      <td className="py-2 pr-3 font-semibold text-[#0B1F3A]">{ev.module_name}</td>
                      <td className="py-2 pr-3">{ev.action_type}</td>
                      <td className="py-2 pr-3 text-[#4B5563]">{ev.actor_role || "SYSTEM"} · {ev.client_surface}</td>
                      <td className="py-2 pr-3 mono">{ev.case_ref || "—"}</td>
                      <td className="py-2"><HashBadge value={ev.entry_hash} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}

      {tab === "flags" && (
        <Panel title="Approval-Gated Feature Flags (R4)" subtitle="Every legal, platform, and security flag defaults OFF. EXTERNAL_CLOUD_LLM permanently locked OFF.">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[12px]">
            {flags.map((f) => (
              <div key={f.flag_key} className="border border-[#DDD9CE] rounded-[6px] p-3 bg-[#FAF9F5] space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="mono font-bold text-[#0B1F3A]">{f.flag_key}</span>
                  <StatusBadge label={f.hard_locked_off ? "LOCKED OFF" : f.enabled ? "ON" : "OFF"} tone={f.hard_locked_off ? "critical" : f.enabled ? "ok" : "neutral"} />
                </div>
                <div className="text-[#111827]">{f.description}</div>
                <div className="text-[#4B5563]">Category: {f.category} · Gate: {f.decision_dep || "Approval Ref"}</div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {tab === "rules" && (
        <div className="space-y-4">
          <Panel title={`16 Payment Red-Flag Rules (${rules?.payment_risk?.version || "v1"})`}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[12px]">
              {(rules?.payment_risk?.rules || []).map((r: any) => (
                <div key={r.code} className="border border-[#DDD9CE] rounded p-2.5 bg-[#FAF9F5]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="mono font-bold text-[#0B1F3A]">{r.code} · {r.category}</span>
                    <span className="tabular-nums font-semibold text-[#854D0E]">w={r.weight}</span>
                  </div>
                  <div className="font-semibold text-[#111827] mt-0.5">{r.title}</div>
                  <div className="text-[#4B5563]">{r.explain}</div>
                </div>
              ))}
            </div>
          </Panel>
          <Panel title="21 Fraud Categories (Tamil & English)">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-[12px]">
              {(rules?.fraud_categories?.categories || []).map((c: any) => (
                <div key={c.code} className="border border-[#DDD9CE] rounded p-2.5">
                  <div className="mono font-bold text-[#0B1F3A]">{c.code}</div>
                  <div className="text-[#111827]">{c.label_en}</div>
                  <div className="text-[#4B5563]">{c.label_ta}</div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      )}

      {tab === "ops" && (
        <div className="space-y-4">
          <Panel title="Observability Metrics (§03.9)" subtitle={`Clock source: ${metrics?.clock_source || "SYSTEM_UTC_LOCAL"} · ${metrics?.clock_utc || "—"}`}>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-center">
              {[
                ["Audit Events", metrics?.audit_events_total ?? "—"],
                ["Security Alerts", metrics?.security_alerts_total ?? "—"],
                ["Active Users", metrics?.active_users ?? "—"],
                ["Devices", metrics?.registered_devices ?? "—"],
                ["Custody Events", metrics?.custody_events_total ?? "—"],
                ["Legal Holds", metrics?.active_legal_holds ?? "—"],
              ].map(([lbl, val]) => (
                <div key={String(lbl)} className="rounded-[6px] border border-[#EDEAE0] bg-[#FAF9F5] p-2.5">
                  <div className="text-[18px] font-bold text-[#0B1F3A] tabular-nums">{val}</div>
                  <div className="text-[11px] text-[#4B5563]">{lbl}</div>
                </div>
              ))}
            </div>
          </Panel>

          {pilotPh && (
            <Panel title="Live Infra & Govt Approvals — Demo Placeholder Readiness" subtitle={pilotPh.banner}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[12px]">
                {(pilotPh.items || []).map((it: any) => (
                  <div key={it.id} className="rounded-[6px] border border-[#FDE68A] bg-[#FEFCE8] p-3 space-y-1">
                    <div className="flex flex-wrap justify-between gap-2 items-center">
                      <span className="font-bold text-[#0B1F3A]">{it.id} · {it.area}</span>
                      <StatusBadge label={it.status} tone={it.status === "CONNECTED" ? "ok" : "warn"} />
                    </div>
                    <p className="text-[#4B5563] text-[11px]">{it.detail}</p>
                  </div>
                ))}
              </div>
            </Panel>
          )}

          <Panel title="Retention & Legal Hold Registry (§07.4)" subtitle={retention?.note || "Cases on legal hold cannot be purged."}>
            <div className="space-y-2 text-[12px]">
              {(retention?.records || []).map((r: any) => (
                <div key={r.case_id} className="rounded-[6px] border border-[#EDEAE0] p-2.5 flex flex-wrap justify-between gap-2 items-center">
                  <div>
                    <span className="font-mono font-bold text-[#0B1F3A]">{r.case_ref}</span>
                    <span className="text-[#4B5563]"> · {r.station_id} · Review: {r.review_date || "—"}</span>
                    <div className="text-[#4B5563]">{r.reason}</div>
                  </div>
                  <div className="flex gap-1.5">
                    <StatusBadge label={r.retention_category} tone="info" />
                    <StatusBadge label={r.legal_hold ? "LEGAL HOLD" : "STANDARD"} tone={r.legal_hold ? "critical" : "neutral"} />
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="Signed Case Package Verifier (SRD-006)" subtitle="Paste exported JSON package to verify SHA-256 digest & HMAC signature">
            <textarea
              value={pkgText}
              onChange={(e) => setPkgText(e.target.value)}
              rows={4}
              placeholder='{"payload": {...}, "content_sha256": "...", "signature_hmac_sha256": "..."}'
              className="w-full rounded-[6px] border border-[#DDD9CE] p-2.5 font-mono text-[11px]"
            />
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <Button size="sm" onClick={verifyPkg}>Verify Integrity</Button>
              {pkgResult && (
                <StatusBadge
                  label={`${pkgResult.status} (sha:${pkgResult.sha256_ok ? "OK" : "FAIL"} · sig:${pkgResult.signature_ok ? "OK" : "FAIL"})`}
                  tone={pkgResult.verified ? "ok" : "critical"}
                />
              )}
            </div>
          </Panel>
        </div>
      )}

      {tab === "users" && user?.role === "ADMIN" && (
        <Panel title="Officer Accounts (RBAC)" subtitle="Admin is strictly blocked (HTTP 403) from P2 case ops">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {users.map((u) => (
              <div key={u.user_id} className="border border-[#DDD9CE] rounded-[6px] p-3 text-[13px]">
                <div className="font-bold text-[#0B1F3A]">{u.full_name}</div>
                <div className="mono text-[12px] text-[#4B5563]">{u.username}</div>
                <div className="mt-1.5"><StatusBadge label={u.role} tone="info" /></div>
              </div>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}
