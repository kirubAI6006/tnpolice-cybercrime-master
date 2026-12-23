import React, { useEffect, useState } from "react";
import { Link } from "react-router";
import { ArrowLeft, Eye, Lock, Scale, Search, Send, ShieldCheck } from "lucide-react";
import { apiFetch } from "../lib/api";
import { Button, Panel, StatusBadge, TnpShieldMark } from "../components/ui/Primitives";

interface PubAdvisory {
  adv_id: string;
  title: string;
  category: string;
  body: string;
  lang: string;
}

interface TrackResult {
  tracking_code: string;
  status: string;
  district: string;
  category: string;
  updated_at: string;
}

/**
 * §13.5 & §25.2 Public Information & Citizen Intake Portal.
 * ZERO operational case records, internal triage notes, or suspect profiles exposed.
 */
export function PublicInfoPage() {
  const [advisories, setAdvisories] = useState<PubAdvisory[]>([]);
  const [district, setDistrict] = useState("Chennai");
  const [category, setCategory] = useState("UPI / Financial Mule Fraud");
  const [summary, setSummary] = useState("");
  const [submittedCode, setSubmittedCode] = useState("");
  const [submitErr, setSubmitErr] = useState("");
  const [busy, setBusy] = useState(false);

  const [lookupCode, setLookupCode] = useState("TN-SUB-2026-DEMO01");
  const [trackRes, setTrackRes] = useState<TrackResult | null>(null);
  const [trackErr, setTrackErr] = useState("");

  useEffect(() => {
    apiFetch<{ advisories: PubAdvisory[] }>("/api/public/advisories")
      .then((r) => setAdvisories(r.advisories || []))
      .catch(() => {});
  }, []);

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitErr("");
    setSubmittedCode("");
    setBusy(true);
    try {
      const r = await apiFetch<{ tracking_code: string }>("/api/public/submissions", {
        method: "POST",
        body: JSON.stringify({ district, category, summary }),
      });
      setSubmittedCode(r.tracking_code);
      setLookupCode(r.tracking_code);
      setSummary("");
    } catch (ex: any) {
      setSubmitErr(ex?.message || "Could not submit report.");
    } finally {
      setBusy(false);
    }
  };

  const trackReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackErr("");
    setTrackRes(null);
    try {
      const r = await apiFetch<TrackResult>(`/api/public/submissions/${encodeURIComponent(lookupCode.trim())}`);
      setTrackRes(r);
    } catch (ex: any) {
      setTrackErr(ex?.message || "Tracking code not found.");
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#F6F5F0] flex flex-col">
      <div className="authority-strip" />
      <header className="bg-[#0B1F3A] text-white px-4 lg:px-8 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <TnpShieldMark className="w-9 h-9 shrink-0" />
          <div className="min-w-0">
            <div className="text-[14px] sm:text-[15px] font-bold truncate">Tamil Nadu Police · Cyber Crime Wing</div>
            <div className="text-[11px] text-[#D4A23C] truncate">TN-CIIP Public Safety & Citizen Portal</div>
          </div>
        </div>
        <Link to="/" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#D4A23C] hover:underline shrink-0">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Console
        </Link>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto p-4 lg:p-8 space-y-5">
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <StatusBadge label="PROTOTYPE · DECISION SUPPORT ONLY" tone="warn" />
            <StatusBadge label="NO INTERNAL CASE DATA EXPOSED" tone="ok" />
          </div>
          <h1 className="text-[24px] sm:text-[26px] font-bold text-[#0B1F3A] text-balance">
            Public Cybercrime Advisories & Citizen Intake
          </h1>
          <p className="text-[14px] text-[#4B5563]">
            Submit an unverified cyber incident notice for triage, track status using your opaque tracking code, and read officer-approved cyber safety advisories.
          </p>
        </div>

        {/* Citizen Submission & Tracking */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Panel title="Submit Cyber Incident Notice (Demo)" subtitle="Recorded separately from police cases — no auto-case registration">
            <form onSubmit={submitReport} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select value={district} onChange={(e) => setDistrict(e.target.value)} className="min-h-[42px] rounded-[6px] border border-[#DDD9CE] px-3 text-[13px] bg-white">
                  {["Chennai", "Avadi", "Coimbatore City", "Madurai", "Salem", "Tiruchirappalli"].map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="min-h-[42px] rounded-[6px] border border-[#DDD9CE] px-3 text-[13px] bg-white">
                  {[
                    "UPI / Financial Mule Fraud",
                    "Banking / KYC Phishing",
                    "E-Commerce Prepaid Fraud",
                    "Part-Time Task / Crypto Scam",
                    "Social Media Impersonation",
                  ].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <textarea
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                rows={3}
                minLength={10}
                placeholder="Describe incident (synthetic demo only — do NOT enter real OTP, PIN, or passwords)"
                className="w-full rounded-[6px] border border-[#DDD9CE] p-3 text-[13px]"
                required
              />
              {submitErr && <p className="text-[12px] text-[#9B1C1C]" role="alert">{submitErr}</p>}
              {submittedCode && (
                <div className="rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] p-2.5 text-[12px] text-[#166534]">
                  Submitted. Save tracking code: <strong className="font-mono">{submittedCode}</strong>
                </div>
              )}
              <Button type="submit" disabled={busy} className="w-full sm:w-auto">
                <Send className="w-4 h-4" aria-hidden="true" /> {busy ? "Submitting…" : "Submit Notice"}
              </Button>
            </form>
          </Panel>

          <Panel title="Track Submission Status" subtitle="Shows public status only — internal officer notes are never exposed">
            <form onSubmit={trackReport} className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  value={lookupCode}
                  onChange={(e) => setLookupCode(e.target.value)}
                  placeholder="TN-SUB-2026-DEMO01"
                  className="flex-1 min-h-[42px] rounded-[6px] border border-[#DDD9CE] px-3 text-[13px] font-mono"
                  required
                />
                <Button type="submit" variant="secondary">
                  <Search className="w-4 h-4" aria-hidden="true" /> Track
                </Button>
              </div>
              {trackErr && <p className="text-[12px] text-[#9B1C1C]" role="alert">{trackErr}</p>}
              {trackRes && (
                <div className="rounded-[6px] border border-[#DDD9CE] bg-[#FAF9F5] p-3 text-[13px] space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[#0B1F3A]">{trackRes.tracking_code}</span>
                    <StatusBadge label={trackRes.status} tone={trackRes.status === "CLOSED" ? "ok" : "warn"} />
                  </div>
                  <div className="text-[12px] text-[#4B5563]">
                    District: <strong>{trackRes.district}</strong> · Category: <strong>{trackRes.category}</strong>
                  </div>
                </div>
              )}
            </form>
          </Panel>
        </div>

        {/* Approved Public Advisories Feed */}
        <Panel title="Approved Cyber Safety Advisories" subtitle="Only supervisor-approved advisories appear publicly">
          {advisories.length === 0 ? (
            <p className="text-[13px] text-[#4B5563]">No approved advisories published yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {advisories.map((a) => (
                <div key={a.adv_id} className="rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] p-3 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge label="APPROVED" tone="ok" />
                    <span className="text-[11px] font-mono text-[#4B5563]">{a.category}</span>
                  </div>
                  <h3 className="text-[14px] font-bold text-[#0B1F3A]">{a.title}</h3>
                  <p className="text-[12px] text-[#111827]">{a.body}</p>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Panel title="Human Oversight First">
            <div className="flex gap-3 text-[13px] text-[#111827]">
              <ShieldCheck className="w-5 h-5 text-[#166534] shrink-0 mt-0.5" aria-hidden="true" />
              <p>AI assists with indicator extraction, pattern summaries, and drafting only. Authorised officers retain sole responsibility for verification, legal assessment, and enforcement actions.</p>
            </div>
          </Panel>
          <Panel title="Local-First Privacy">
            <div className="flex gap-3 text-[13px] text-[#111827]">
              <Lock className="w-5 h-5 text-[#0B1F3A] shrink-0 mt-0.5" aria-hidden="true" />
              <p>Case records never leave authorised police infrastructure. Module 2 operates on air-gapped local workstations with zero cloud AI API calls and zero telemetry.</p>
            </div>
          </Panel>
          <Panel title="Evidence Integrity">
            <div className="flex gap-3 text-[13px] text-[#111827]">
              <Eye className="w-5 h-5 text-[#1E40AF] shrink-0 mt-0.5" aria-hidden="true" />
              <p>Original evidence stays unaltered and hashed using SHA-256. Processed extracts and AI summaries are clearly separated from raw records inside append-only audit chains.</p>
            </div>
          </Panel>
          <Panel title="Legal & Platform Boundaries">
            <div className="flex gap-3 text-[13px] text-[#111827]">
              <Scale className="w-5 h-5 text-[#B47B1A] shrink-0 mt-0.5" aria-hidden="true" />
              <p>No automated blocking, CAPTCHA bypass, password/OTP solicitation, or financial transactions are permitted. Legal guidance is advisory only pending Legal Cell verification.</p>
            </div>
          </Panel>
        </div>
      </main>
    </div>
  );
}
