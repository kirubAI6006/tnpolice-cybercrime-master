import React, { useCallback, useEffect, useRef, useState } from "react";
import { Container, Download, RefreshCw } from "lucide-react";
import { apiDownload, apiFetch, getToken } from "../../lib/api";
import { Button, EmptyState, HashBadge, Panel, StatusBadge } from "../../components/ui/Primitives";

const words = (s: string) => s.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());
const isRunning = (c: any) => c.status === "QUEUED" || c.status === "RUNNING";

/** Screenshot fetched with the officer's token; the captured page itself is never rendered here. */
function Screenshot({ captureId }: { captureId: string }) {
  const [src, setSrc] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => {
    let url = "";
    let live = true;
    setSrc("");
    setErr("");
    fetch(`/api/a/captures/${captureId}/screenshot`, { headers: { Authorization: `Bearer ${getToken()}` } })
      .then(async (r) => {
        if (!r.ok) throw new Error((await r.json().catch(() => null))?.detail || `HTTP ${r.status}`);
        url = URL.createObjectURL(await r.blob());
        if (live) setSrc(url);
        else URL.revokeObjectURL(url);
      })
      .catch((e) => live && setErr(e.message));
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [captureId]);
  if (err) return <p className="text-[12px] text-[#9B1C1C]" role="alert">Screenshot unavailable: {err}</p>;
  if (!src) return <p className="text-[12px] text-[#4B5563]">Loading screenshot…</p>;
  return (
    <div className="max-h-[320px] overflow-y-auto border border-[#DDD9CE] rounded-[6px]">
      <img src={src} alt="Screenshot of the suspicious site, taken in the sandbox" className="w-full" />
    </div>
  );
}

export function SiteCapturePanel({ domainId, canOpen, onDone }: { domainId: string; canOpen: boolean; onDone: () => void }) {
  const [data, setData] = useState<any | null>(null);
  const [url, setUrl] = useState("");
  const [device, setDevice] = useState("desktop");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await apiFetch<any>(`/api/a/domains/${domainId}/captures`);
      setData(r);
      setUrl((u) => (r.reported_urls.includes(u) ? u : r.reported_urls[0] || ""));
    } catch (e: any) {
      setErr(e.message);
    }
  }, [domainId]);

  useEffect(() => {
    setData(null);
    setNote("");
    setErr("");
    load();
  }, [load]);

  const latest = data?.captures?.[0];
  const running = !!latest && isRunning(latest);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [running, load]);

  // Refresh the dossier only when a visit we watched has finished, not when the officer moves to another site.
  const watched = useRef("");
  useEffect(() => {
    if (!latest) return;
    if (isRunning(latest)) watched.current = latest.id;
    else if (watched.current === latest.id) {
      watched.current = "";
      onDone();
    }
  }, [latest, onDone]);

  const open = async () => {
    setBusy(true);
    setErr("");
    setNote("");
    try {
      const r = await apiFetch<any>(`/api/a/domains/${domainId}/capture`, { method: "POST", body: JSON.stringify({ url: url || null, device }) });
      if (r.status !== "QUEUED") setNote(r.note || r.detail || r.status);
      await load();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (!data) return <p className="text-[12px] text-[#4B5563]">{err || "Loading site captures…"}</p>;
  const { rdap = {}, tls = {}, hosting = {} } = latest?.intel || {};
  const facts: [string, React.ReactNode][] = latest
    ? [
        ["Opened", latest.requested_url],
        ["Ended at", latest.final_url && latest.final_url !== latest.requested_url ? latest.final_url : null],
        ["Page title", latest.title],
        ["Registrar", rdap.registrar],
        ["Registered", rdap.created?.slice(0, 10)],
        ["Abuse contact", rdap.abuse_email || hosting.abuse_email],
        ["Hosting", hosting.organisation || hosting.network],
        ["Certificate", tls.issuer && `${tls.trusted ? "Valid" : "Not trusted"} · ${tls.issuer}`],
      ]
    : [];

  return (
    <section className="border-t border-[#EDEAE0] pt-3 space-y-2.5" aria-label="Isolated site capture">
      <div className="font-semibold text-[#0B1F3A]">Isolated site capture</div>
      {!data.sandbox.ready && (
        <p className="text-[12px] text-[#854D0E] bg-[#FEFCE8] border border-[#FDE68A] rounded p-2">
          Sites cannot be opened on this machine: {words(data.sandbox.reason)}. {data.sandbox.fix}
        </p>
      )}
      {canOpen && data.sandbox.ready && (
        <div className="space-y-2">
          <label className="block text-[12px] text-[#4B5563]">
            Reported address
            <select value={url} onChange={(e) => setUrl(e.target.value)} className="mono mt-1 w-full min-h-[44px] lg:min-h-[34px] rounded-[6px] border border-[#DDD9CE] bg-white px-2 text-[12px]">
              {data.reported_urls.map((u: string) => <option key={u} value={u}>{u}</option>)}
            </select>
          </label>
          <div className="flex gap-2">
            <select aria-label="View site as" value={device} onChange={(e) => setDevice(e.target.value)} className="min-h-[44px] lg:min-h-[34px] rounded-[6px] border border-[#DDD9CE] bg-white px-2 text-[12px]">
              <option value="desktop">As desktop</option>
              <option value="mobile">As mobile</option>
            </select>
            <Button size="sm" onClick={open} disabled={busy || running}>
              <Container className="w-3.5 h-3.5" aria-hidden="true" /> {running ? "Opening in sandbox…" : "Open in sandbox"}
            </Button>
          </div>
        </div>
      )}
      {note && <p className="text-[12px] text-[#854D0E]" role="status">{note}</p>}
      {err && <p className="text-[12px] text-[#9B1C1C]" role="alert">{err}</p>}

      {latest && !running && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge label={latest.status} tone={latest.status === "CAPTURED" ? "ok" : "warn"} />
            <span className="text-[12px] text-[#4B5563]">{new Date(latest.finished_at || latest.created_at).toLocaleString("en-IN")}</span>
          </div>
          {latest.status === "SANDBOX_ERROR" && <p className="text-[12px] text-[#9B1C1C] break-words">{latest.error_detail}</p>}
          {latest.screenshot_sha256 && <Screenshot captureId={latest.id} />}
          <dl className="grid grid-cols-[92px_1fr] gap-x-2 gap-y-1 text-[12px]">
            {facts.filter(([, v]) => v).map(([k, v]) => (
              <React.Fragment key={k}>
                <dt className="text-[#4B5563]">{k}</dt>
                <dd className="break-all text-[#111827]">{v}</dd>
              </React.Fragment>
            ))}
          </dl>
          {latest.patterns.map((p: any) => (
            <p key={p.code} className="text-[12px] font-semibold text-[#9B1C1C] bg-[#FEF2F2] border border-[#FECACA] rounded px-2 py-1">{p.code}: {p.title}</p>
          ))}
          {Object.keys(latest.signals).length > 0 && (
            <ul className="space-y-1 text-[12px]">
              {Object.entries(latest.signals).map(([k, v]) => (
                <li key={k} className="break-words"><strong className="text-[#0B1F3A]">{words(k)}:</strong> <span className="text-[#4B5563]">{String(v)}</span></li>
              ))}
            </ul>
          )}
          {latest.manifest_sha256 && (
            <div className="flex flex-wrap items-center gap-2">
              <HashBadge value={latest.manifest_sha256} />
              <Button size="sm" variant="secondary" onClick={() => apiDownload(`/api/a/captures/${latest.id}/manifest`, `capture_${latest.id}.json`).catch((e) => setErr(e.message))}>
                <Download className="w-3.5 h-3.5" aria-hidden="true" /> Evidence manifest
              </Button>
            </div>
          )}
          {data.captures.length > 1 && <p className="text-[12px] text-[#4B5563]">{data.captures.length - 1} earlier visit(s) on record.</p>}
        </div>
      )}
    </section>
  );
}

export function PatternsTab({ onOpenDomain }: { onOpenDomain: (id: string) => void }) {
  const [data, setData] = useState<any | null>(null);
  const [err, setErr] = useState("");
  const load = () => {
    setErr("");
    apiFetch<any>("/api/a/patterns").then(setData).catch((e) => setErr(e.message));
  };
  useEffect(load, []);
  if (err) return <p className="text-[13px] text-[#9B1C1C]" role="alert">{err}</p>;
  if (!data) return <p className="text-[13px] text-[#4B5563]">Loading patterns…</p>;
  const seen = data.playbooks.filter((p: any) => p.domains.length > 0);
  const ncrb = data.ncrb_reference;

  return (
    <div className="space-y-4">
      <Panel
        title={`Linked sites (${data.clusters.length} groups)`}
        subtitle={data.relationship_note}
        action={<Button size="sm" variant="secondary" onClick={load}><RefreshCw className="w-3.5 h-3.5" aria-hidden="true" /> Refresh</Button>}
      >
        {data.clusters.length === 0 ? (
          <EmptyState title="No linked sites yet" description="Sites are grouped when they share payment IDs, tracker IDs, certificates, chat accounts or near-identical pages." />
        ) : (
          <div className="space-y-3">
            {data.clusters.map((c: any) => (
              <article key={c.cluster_id} className="border border-[#DDD9CE] rounded-[6px] p-3.5 space-y-2.5">
                <div className="text-[13px] text-[#4B5563]">
                  <strong className="text-[#0B1F3A]">{c.members.length} sites</strong> · {c.complaint_count} complaint(s)
                  {Object.keys(c.districts).length > 0 && ` · ${Object.keys(c.districts).join(", ")}`}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {c.members.map((m: any) => (
                    <button key={m.id} type="button" onClick={() => onOpenDomain(m.id)} className="mono text-[12px] min-h-[44px] lg:min-h-[30px] px-2 rounded border border-[#CBD5E1] bg-[#E6ECF4] text-[#0B1F3A] break-all hover:border-[#0B1F3A]" translate="no">
                      {m.fqdn} · {m.risk_level}
                    </button>
                  ))}
                </div>
                <ul className="text-[12px] space-y-1">
                  {c.shared_traits.slice(0, 8).map((t: any) => (
                    <li key={t.kind + t.value} className="break-all"><strong className="text-[#0B1F3A]">{words(t.kind)}</strong> <span className="mono">{t.value}</span> on {t.domains.length} sites</li>
                  ))}
                  {c.links.some((l: any) => l.reasons.some((r: any) => r.kind.endsWith("_SIMILAR"))) && <li><strong className="text-[#0B1F3A]">Near-identical pages</strong> between some of these sites</li>}
                </ul>
              </article>
            ))}
          </div>
        )}
      </Panel>

      <Panel title="Scam patterns seen" subtitle={`${data.sites_captured} site(s) captured so far. Advisory only; an officer must verify.`}>
        {seen.length === 0 ? (
          <EmptyState title="No patterns yet" description="Open a reported site in the sandbox from the Domains tab." />
        ) : (
          <ul className="space-y-2 text-[13px]">
            {seen.map((p: any) => (
              <li key={p.code} className="border border-[#DDD9CE] rounded-[6px] p-3">
                <strong className="text-[#0B1F3A]">{p.code}: {p.title}</strong>
                <div className="mono text-[12px] text-[#4B5563] break-all mt-1">{p.domains.join(", ")}</div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {ncrb && (
        <Panel title={`National context: NCRB ${ncrb.year}`} subtitle={`${ncrb.scope}. Reference only, never added to our own counts.`}>
          <p className="text-[13px] text-[#111827]">
            {ncrb.total_cyber_cases.toLocaleString("en-IN")} cyber crime cases were registered, up from {ncrb.previous_year_cases.toLocaleString("en-IN")} the year before. Leading motives:
          </p>
          <ul className="text-[13px] text-[#4B5563] mt-1.5 space-y-0.5">
            {Object.values(ncrb.motives).map((m: any) => (
              <li key={m.label}>{m.label}: {m.cases.toLocaleString("en-IN")} ({m.share_pct}%)</li>
            ))}
          </ul>
          <p className="text-[12px] text-[#4B5563] mt-2">Source: {ncrb.source}. {ncrb.note}</p>
        </Panel>
      )}
    </div>
  );
}
