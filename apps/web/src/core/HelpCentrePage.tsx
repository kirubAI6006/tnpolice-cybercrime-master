import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { BookOpen, CircleHelp, ExternalLink, FileText, Plus, Search, ShieldCheck } from "lucide-react";
import { apiFetch } from "../lib/api";
import { useAuth } from "./AuthContext";
import { Button, Panel, StatusBadge } from "../components/ui/Primitives";

interface HelpArticleItem {
  slug: string;
  category_no: number;
  category_title: string;
  title: string;
  description: string;
  content_class: string;
  diagram_type: string;
  related_route: string;
  tutorial: {
    purpose?: string;
    why?: string;
    who?: string;
    inputs?: string;
    steps?: string[];
    outcome?: string;
    example?: string;
    mistakes?: string;
    security_legal?: string;
  };
  version_no: number;
  author: string;
  reviewer: string;
  approval_status: string;
}

function VisualDiagram({ type }: { type: string }) {
  const flows: Record<string, { nodes: string[]; accent: string; subtitle: string }> = {
    FINANCIAL_FLOW: {
      nodes: ["L0 Victim Origin", "L1 UPI / Mule", "L2 Split / Escrow", "L3 Aggregation", "L4 ATM / VDA Exit"],
      accent: "#9B1C1C",
      subtitle: "Victim Loss (L0/L1) ≠ Multi-Layer Gross Throughput — Zero Double Counting",
    },
    BANK_LIFECYCLE: {
      nodes: ["1. Draft", "2. 2nd-Officer Approval", "3. Authorised Dispatch", "4. Bank Ack", "5. Response", "6. Review", "7. Closure"],
      accent: "#0B1F3A",
      subtitle: "App prepares drafts & tracks responses — never auto-freezes or auto-sends",
    },
    EVIDENCE_LIFECYCLE: {
      nodes: ["Seizure & Seal", "Read-Only Hash (SHA-256)", "Append-Only Custody", "Parsed/OCR Copy", "Signed Export Package"],
      accent: "#166534",
      subtitle: "Original evidence preserved read-only; derivative AI/OCR stored separately",
    },
    HONEYPOT_WORKFLOW: {
      nodes: ["Objective", "Written Sanction", "Scope", "Zone C", "25-Rule Guard", "Observe", "Hash Log", "Correlate", "Human Verify", "Intel Report"],
      accent: "#B47B1A",
      subtitle: "Safe controlled engagement — interaction alone never establishes guilt",
    },
    TELECOM_CORR: {
      nodes: ["CDR / IPDR / CAF Import", "Reject Bad Rows", "Repeated Contacts", "Bank Timestamp Link", "Officer Corroboration"],
      accent: "#0B1F3A",
      subtitle: "Subscriber / IP / Cell Tower ≠ Physical Handset Operator",
    },
    CRYPTO_CHAIN: {
      nodes: ["Exchange CSV Reply", "SHA-256 Provenance", "Ordered Timeline", "Wallet Graph", "VASP KYC Request"],
      accent: "#9B1C1C",
      subtitle: "Strict offline import boundary (CRYPTO_PUBLIC_CHAIN OFF pending D-2)",
    },
  };
  const cfg = flows[type] || {
    nodes: ["Intake & Provenance", "Deterministic Analysis", "Human Verification", "2nd-Person Approval", "Audited Action"],
    accent: "#0B1F3A",
    subtitle: "TN-CIIP Human-in-the-Loop Operational Flow",
  };
  const w = Math.max(680, cfg.nodes.length * 136);
  return (
    <div className="rounded-[8px] border border-[#DDD9CE] bg-[#FAF9F5] p-3 overflow-x-auto">
      <div className="text-[11px] font-bold text-[#0B1F3A] mb-2">{cfg.subtitle}</div>
      <svg viewBox={`0 0 ${w} 86`} className="w-full min-w-[600px] h-[86px]" role="img" aria-label={cfg.subtitle}>
        {cfg.nodes.map((n, i) => {
          const x = 10 + i * 134;
          return (
            <g key={n}>
              <rect x={x} y={18} width={114} height={46} rx={7} fill="#FFFFFF" stroke={cfg.accent} strokeWidth={1.6} />
              <text x={x + 57} y={45} textAnchor="middle" fontSize="10" fontWeight="700" fill="#0B1F3A">
                {n.length > 18 ? `${n.slice(0, 17)}…` : n}
              </text>
              {i < cfg.nodes.length - 1 && (
                <g>
                  <line x1={x + 114} y1={41} x2={x + 132} y2={41} stroke="#B47B1A" strokeWidth={2} />
                  <polygon points={`${x + 134},41 ${x + 127},37 ${x + 127},45`} fill="#B47B1A" />
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function HelpCentrePage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const urlCat = params.get("category") || "";
  const [q, setQ] = useState("");
  const [articles, setArticles] = useState<HelpArticleItem[]>([]);
  const [glossary, setGlossary] = useState<{ term: string; definition: string }[]>([]);
  const [faq, setFaq] = useState<{ q: string; a: string }[]>([]);
  const [selectedSlug, setSelectedSlug] = useState(urlCat || "platform-introduction");
  const [view, setView] = useState<"tutorials" | "glossary" | "cms">("tutorials");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // CMS form
  const [cmsSlug, setCmsSlug] = useState("");
  const [cmsTitle, setCmsTitle] = useState("");
  const [cmsCat, setCmsCat] = useState("Financial Trail");
  const [cmsClass, setCmsClass] = useState("OFFICIAL_GUIDANCE");
  const [cmsDesc, setCmsDesc] = useState("");

  const load = (query = "") => {
    apiFetch<any>(`/api/core/help/articles${query ? `?q=${encodeURIComponent(query)}` : ""}`)
      .then((r) => {
        const list: HelpArticleItem[] = r.articles || [];
        setArticles(list);
        setGlossary(r.glossary || []);
        setFaq(r.faq || []);
        if (urlCat && list.some((a) => a.slug === urlCat)) {
          setSelectedSlug(urlCat);
        } else if (list.length && !list.some((a) => a.slug === selectedSlug)) {
          setSelectedSlug(list[0].slug);
        }
      })
      .catch((e: any) => setErr(e?.message || "Failed to load Help Centre"));
  };

  useEffect(() => {
    load();
  }, [urlCat]);

  const active = articles.find((a) => a.slug === selectedSlug) || articles[0];
  const canCms = ["ADMIN", "SUPERVISOR", "LEGAL_CELL"].includes(user?.role || "");

  const saveCms = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(""); setErr("");
    try {
      const r = await apiFetch<any>("/api/core/help/articles", {
        method: "POST",
        body: JSON.stringify({
          slug: cmsSlug.trim().toLowerCase().replace(/\s+/g, "-"),
          category_no: 13,
          category_title: cmsCat,
          title: cmsTitle,
          description: cmsDesc,
          content_class: cmsClass,
          diagram_type: "PLATFORM_OVERVIEW",
          related_route: "/",
          tutorial: { purpose: cmsDesc, steps: ["Review official guidance", "Apply workflow in module"] },
        }),
      });
      setMsg(`Saved article '${r.slug}' v${r.version_no} (${r.approval_status} — prior versions preserved).`);
      setCmsSlug(""); setCmsTitle(""); setCmsDesc("");
      load(q);
    } catch (ex: any) {
      setErr(ex?.message || "CMS save failed");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-[20px] font-bold text-[#0B1F3A] flex items-center gap-2">
            <CircleHelp className="w-5 h-5 text-[#9B1C1C]" aria-hidden="true" />
            Help & Learning Centre (12 Operational Categories)
          </h1>
          <p className="text-[13px] text-[#4B5563]">
            Visual investigation tutorials, process diagrams, bilingual examples, glossary, FAQ & versioned guidance CMS
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant={view === "tutorials" ? "primary" : "secondary"} onClick={() => setView("tutorials")}>
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" /> 12 Categories
          </Button>
          <Button size="sm" variant={view === "glossary" ? "primary" : "secondary"} onClick={() => setView("glossary")}>
            <FileText className="w-3.5 h-3.5" aria-hidden="true" /> Glossary & FAQ
          </Button>
          {canCms && (
            <Button size="sm" variant={view === "cms" ? "primary" : "secondary"} onClick={() => setView("cms")}>
              <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Content CMS
            </Button>
          )}
        </div>
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#4B5563] absolute left-3 top-3" aria-hidden="true" />
          <input
            value={q}
            onChange={(e) => { setQ(e.target.value); load(e.target.value); }}
            placeholder="Search documentation, workflows, CDR, money trail, honeypot, SHA-256..."
            className="w-full min-h-[40px] pl-9 pr-3 rounded-[6px] border border-[#DDD9CE] bg-white text-[13px]"
          />
        </div>
      </div>

      {msg && <div className="rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-[12px] text-[#166534]">{msg}</div>}
      {err && <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12px] text-[#9B1C1C]">{err}</div>}

      {view === "tutorials" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 space-y-1.5">
            {articles.map((a) => (
              <button
                key={a.slug}
                type="button"
                onClick={() => {
                  setSelectedSlug(a.slug);
                  setParams({ category: a.slug }, { replace: true });
                }}
                className={`w-full text-left rounded-[6px] border p-2.5 transition ${
                  active?.slug === a.slug
                    ? "bg-[#0B1F3A] text-white border-[#0B1F3A]"
                    : "bg-white text-[#0B1F3A] border-[#DDD9CE] hover:bg-[#FAF9F5]"
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono font-bold">CAT {String(a.category_no).padStart(2, "0")}</span>
                  <span className={active?.slug === a.slug ? "text-[#D4A23C]" : "text-[#4B5563]"}>v{a.version_no}</span>
                </div>
                <div className="font-bold text-[13px] mt-0.5">{a.category_title}</div>
                <div className={`text-[11px] line-clamp-1 ${active?.slug === a.slug ? "text-[#D6DCE5]" : "text-[#4B5563]"}`}>{a.title}</div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8">
            {active ? (
              <Panel
                title={`Category ${active.category_no}: ${active.title}`}
                subtitle={`${active.category_title} · v${active.version_no} · Author: ${active.author}`}
                action={
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge label={active.content_class} tone={active.content_class === "OFFICIAL_GUIDANCE" ? "ok" : active.content_class === "LEGAL_REFERENCE" ? "warn" : "info"} />
                    <Link to={active.related_route} className="inline-flex items-center gap-1 rounded bg-[#0B1F3A] text-white px-2.5 py-1 text-[11px] font-semibold hover:bg-[#132F56]">
                      Open Module <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </Link>
                  </div>
                }
              >
                <div className="space-y-4 text-[13px]">
                  <p className="text-[#4B5563]">{active.description}</p>
                  <VisualDiagram type={active.diagram_type} />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="rounded-[6px] border border-[#EDEAE0] bg-[#FAF9F5] p-3">
                      <div className="text-[11px] font-bold uppercase text-[#0B1F3A]">1. Purpose & 2. Why Used</div>
                      <p className="mt-1 text-[12px] text-[#111827]">{active.tutorial.purpose}</p>
                      <p className="mt-1 text-[12px] text-[#4B5563]">{active.tutorial.why}</p>
                    </div>
                    <div className="rounded-[6px] border border-[#EDEAE0] bg-[#FAF9F5] p-3">
                      <div className="text-[11px] font-bold uppercase text-[#0B1F3A]">3. Who Is Involved & 4. Inputs</div>
                      <p className="mt-1 text-[12px] text-[#111827]"><strong>Roles:</strong> {active.tutorial.who}</p>
                      <p className="mt-1 text-[12px] text-[#4B5563]"><strong>Inputs:</strong> {active.tutorial.inputs}</p>
                    </div>
                  </div>

                  <div className="rounded-[6px] border border-[#EDEAE0] p-3">
                    <div className="text-[11px] font-bold uppercase text-[#0B1F3A] mb-1.5">5. Step-by-Step Instructions</div>
                    <ol className="list-decimal list-inside space-y-1 text-[12px] text-[#111827]">
                      {(active.tutorial.steps || []).map((st, idx) => (
                        <li key={idx}>{st}</li>
                      ))}
                    </ol>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] p-3">
                      <div className="text-[11px] font-bold uppercase text-[#166534]">6. Expected Outcome & 7. Synthetic Example</div>
                      <p className="mt-1 text-[12px] text-[#111827]">{active.tutorial.outcome}</p>
                      <p className="mt-1 text-[12px] text-[#166534]"><strong>Example:</strong> {active.tutorial.example}</p>
                    </div>
                    <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-3">
                      <div className="text-[11px] font-bold uppercase text-[#9B1C1C]">8. Common Mistakes & 9. Security / Legal</div>
                      <p className="mt-1 text-[12px] text-[#111827]"><strong>Avoid:</strong> {active.tutorial.mistakes}</p>
                      <p className="mt-1 text-[12px] text-[#9B1C1C]"><strong>Guardrail:</strong> {active.tutorial.security_legal}</p>
                    </div>
                  </div>
                </div>
              </Panel>
            ) : (
              <Panel title="No Matching Articles">Try clearing the search query.</Panel>
            )}
          </div>
        </div>
      )}

      {view === "glossary" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Panel title="Investigation Glossary" subtitle="Standard cybercrime & digital forensics terminology">
            <div className="space-y-2.5 text-[12px]">
              {glossary.map((g) => (
                <div key={g.term} className="rounded-[6px] border border-[#EDEAE0] bg-[#FAF9F5] p-3">
                  <div className="font-bold text-[#0B1F3A]">{g.term}</div>
                  <p className="text-[#4B5563] mt-0.5">{g.definition}</p>
                </div>
              ))}
            </div>
          </Panel>
          <Panel title="Frequently Asked Questions" subtitle="Governance, AI boundaries & operational safeguards">
            <div className="space-y-2.5 text-[12px]">
              {faq.map((f) => (
                <div key={f.q} className="rounded-[6px] border border-[#EDEAE0] p-3">
                  <div className="font-bold text-[#0B1F3A] flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#166534] shrink-0" aria-hidden="true" /> {f.q}
                  </div>
                  <p className="text-[#4B5563] mt-1">{f.a}</p>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      )}

      {view === "cms" && canCms && (
        <Panel title="Help Content Administration (Versioned CMS)" subtitle="Distinguishes Official Guidance vs Educational Material vs Legal References; preserves previous versions">
          <form onSubmit={saveCms} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
            <input value={cmsSlug} onChange={(e) => setCmsSlug(e.target.value)} placeholder="Article slug (e.g. bank-sop-v2)" className="min-h-[38px] rounded-[6px] border border-[#DDD9CE] px-3" required />
            <input value={cmsCat} onChange={(e) => setCmsCat(e.target.value)} placeholder="Category title" className="min-h-[38px] rounded-[6px] border border-[#DDD9CE] px-3" required />
            <input value={cmsTitle} onChange={(e) => setCmsTitle(e.target.value)} placeholder="Article title" className="min-h-[38px] rounded-[6px] border border-[#DDD9CE] px-3" required />
            <select value={cmsClass} onChange={(e) => setCmsClass(e.target.value)} className="min-h-[38px] rounded-[6px] border border-[#DDD9CE] px-3 bg-white">
              <option value="OFFICIAL_GUIDANCE">OFFICIAL_GUIDANCE</option>
              <option value="EDUCATIONAL">EDUCATIONAL</option>
              <option value="LEGAL_REFERENCE">LEGAL_REFERENCE</option>
            </select>
            <textarea value={cmsDesc} onChange={(e) => setCmsDesc(e.target.value)} rows={3} placeholder="Summary / guidance content..." className="sm:col-span-2 rounded-[6px] border border-[#DDD9CE] p-2.5" required />
            <div className="sm:col-span-2 flex justify-end"><Button size="sm" type="submit">Save Draft Version</Button></div>
          </form>
        </Panel>
      )}
    </div>
  );
}
