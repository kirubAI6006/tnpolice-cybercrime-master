import React from "react";
import { Link } from "react-router";
import { ArrowLeft, Eye, Lock, Scale, ShieldCheck } from "lucide-react";
import { Panel, StatusBadge, TnpShieldMark } from "../components/ui/Primitives";

/**
 * §13.5 Public Information Page — ZERO operational records, case data, or suspect profiles exposed.
 */
export function PublicInfoPage() {
  return (
    <div className="min-h-screen bg-[#F6F5F0] flex flex-col">
      <div className="authority-strip" />
      <header className="bg-[#0B1F3A] text-white px-4 lg:px-8 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <TnpShieldMark className="w-9 h-9" />
          <div>
            <div className="text-[15px] font-bold">Tamil Nadu Police · Cyber Crime Wing</div>
            <div className="text-[11px] text-[#D4A23C]">TN-CIIP Public Overview</div>
          </div>
        </div>
        <Link to="/" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#D4A23C] hover:underline">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Sign In
        </Link>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto p-4 lg:p-8 space-y-5">
        <div className="space-y-2">
          <StatusBadge label="PROTOTYPE · DECISION SUPPORT ONLY" tone="warn" />
          <h1 className="text-[26px] font-bold text-[#0B1F3A] text-balance">
            Cybercrime Intelligence & Investigation Platform (TN-CIIP)
          </h1>
          <p className="text-[15px] text-[#4B5563]">
            This informational page explains the purpose, safeguards, scope, and limitations of TN-CIIP. No operational case records, complaint data, screenshots, or suspect profiles are accessible publicly.
          </p>
        </div>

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

        <Panel title="What TN-CIIP Is Not">
          <ul className="list-disc pl-5 text-[14px] text-[#111827] space-y-1">
            <li>Not an autonomous decision-maker or substitute for Investigating Officers.</li>
            <li>Not a system that determines guilt or conclusively establishes identity.</li>
            <li>Not an automatic website takedown, blocking, or prosecution engine.</li>
            <li>Not approved for live operational deployment until departmental legal and security reviews conclude.</li>
          </ul>
        </Panel>
      </main>
    </div>
  );
}
