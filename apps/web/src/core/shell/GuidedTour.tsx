import React, { useEffect } from "react";
import { useNavigate } from "react-router";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  CircleHelp,
  GitFork,
  LayoutDashboard,
  MessageSquareWarning,
  Radar,
  Scale,
  Search,
  X,
} from "lucide-react";
import { Button } from "../../components/ui/Primitives";

export interface TourStep {
  id: string;
  route: string;
  zone: string;
  title: string;
  description: string;
  tip: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: "dashboard",
    route: "/",
    zone: "Command Centre",
    title: "Command Dashboard",
    description:
      "Start here for a live operational view of open station cases, overdue SLAs, pending P1 domain verifications, active honeypots, and cross-module IOCs.",
    tip: "Use the top-right profile menu anytime to switch between all 11 demo officer roles and see RBAC permissions update live.",
    icon: LayoutDashboard,
  },
  {
    id: "patrol",
    route: "/patrol",
    zone: "Zone A · P1 Patrol",
    title: "Cyber Patrolling & HITL Gate",
    description:
      "Import NCRP complaints, inspect suspicious domains passively, review deterministic 37+16 scoring rules, and enforce 2-person officer confirmation before §79(3)(b) notices.",
    tip: "AI only recommends risk scores — human officer confirmation is strictly enforced on the backend before notice generation.",
    icon: Radar,
  },
  {
    id: "search",
    route: "/search",
    zone: "IOC Registry",
    title: "Indicator Registry (Ctrl+K)",
    description:
      "Search phone numbers, UPI handles, bank accounts, domains, and crypto addresses across patrol, investigation, and honeypot modules in one place.",
    tip: "Press Ctrl+K (or tap the search icon on mobile) from any screen to jump straight here.",
    icon: Search,
  },
  {
    id: "stations",
    route: "/stations",
    zone: "TN Police Stations",
    title: "Stations, Cases & 13 Forms",
    description:
      "Manage station-scoped cybercrime cases across the 12-stage investigation lifecycle, track overdue SLA tasks, and review versioned operational forms.",
    tip: "Station scoping is enforced automatically — Chennai officers cannot open Madurai cases (HTTP 403).",
    icon: Building2,
  },
  {
    id: "financial",
    route: "/financial",
    zone: "Financial Ops",
    title: "Money Trail Intelligence",
    description:
      "Trace multi-layer fund flows from L0 victim origin to L4 exit using exact decimal arithmetic, track bank freeze/hold requests, and prevent double-counting.",
    tip: "Drafts and bank responses are tracked end-to-end with mandatory officer sign-off.",
    icon: Scale,
  },
  {
    id: "workbench",
    route: "/workbench",
    zone: "Zone B · P2 Evidence",
    title: "5-View Workbench & Custody",
    description:
      "Correlate timelines, entity graphs, money trails, and infrastructure alongside SHA-256 read-only chain-of-custody records and grounded local AI CoWork.",
    tip: "Source evidence folders are read-only and every factual AI answer cites [Case | File | Row/Page].",
    icon: GitFork,
  },
  {
    id: "honeypot",
    route: "/honeypot",
    zone: "Zone C · P3 Engagement",
    title: "Interactive Honeypots & Audit",
    description:
      "Run authorised suspect engagements behind the 25-rule Policy Guard, monitor immutable raw message logs, and trigger the <5s supervisor kill-switch if needed.",
    tip: "Every action across all modules is recorded in the append-only, SHA-256 hash-chained audit trail.",
    icon: MessageSquareWarning,
  },
];

export function GuidedTour({
  open,
  stepIndex,
  onStepChange,
  onClose,
}: {
  open: boolean;
  stepIndex: number;
  onStepChange: (nextIndex: number) => void;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const step = TOUR_STEPS[stepIndex] || TOUR_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;
  const Icon = step.icon;

  // Navigate to the active step's route whenever the tour opens or step changes
  useEffect(() => {
    if (!open) return;
    navigate(step.route);
  }, [open, step.route, navigate]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowRight" && !isLast) {
        onStepChange(stepIndex + 1);
      } else if (e.key === "ArrowLeft" && !isFirst) {
        onStepChange(stepIndex - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, stepIndex, isFirst, isLast, onStepChange, onClose]);

  if (!open) return null;

  const pct = ((stepIndex + 1) / TOUR_STEPS.length) * 100;

  return (
    <div
      role="dialog"
      aria-label={`Guided tour step ${stepIndex + 1} of ${TOUR_STEPS.length}: ${step.title}`}
      className="fixed inset-x-3 bottom-[calc(var(--bottomnav-h)+0.75rem)] sm:inset-x-auto sm:right-6 sm:bottom-6 z-[60] sm:w-[410px] bg-white border border-[#D3CFC2] rounded-[18px] shadow-[var(--shadow-3)] overflow-hidden anim-fade-up"
    >
      {/* Top progress bar */}
      <div className="h-1 bg-[#EDEAE0] w-full overflow-hidden">
        <div
          className="h-full bg-[#D4A23C] transition-[width] duration-300 ease-[var(--ease-out)]"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Navy header */}
      <div className="bg-[#0B1F3A] text-white px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-[10px] bg-white/10 text-[#D4A23C] inline-flex items-center justify-center shrink-0">
            <Icon className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#D4A23C] truncate">
              Step {stepIndex + 1} of {TOUR_STEPS.length} · {step.zone}
            </div>
            <h2 className="text-[15px] font-bold leading-tight truncate">{step.title}</h2>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close guided tour"
          className="w-8 h-8 rounded-full inline-flex items-center justify-center text-white/75 hover:bg-white/10 hover:text-white shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div key={step.id} className="p-4 space-y-3 anim-fade-in">
        <p className="text-[13.5px] text-[#111827] leading-relaxed">{step.description}</p>
        <div className="rounded-[10px] bg-[#FDF8EC] border border-[#EBD9A8] px-3 py-2 text-[12px] text-[#6B4A0C] leading-snug">
          <strong className="font-semibold text-[#0B1F3A]">Tip: </strong>
          {step.tip}
        </div>

        {/* Step dots */}
        <div className="flex items-center justify-center gap-1.5 pt-1" role="tablist" aria-label="Tour steps">
          {TOUR_STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={idx === stepIndex}
              aria-label={`Go to step ${idx + 1}: ${s.title}`}
              onClick={() => onStepChange(idx)}
              className={`h-2 rounded-full transition-all duration-200 ${
                idx === stepIndex ? "w-6 bg-[#0B1F3A]" : idx < stepIndex ? "w-2 bg-[#D4A23C]" : "w-2 bg-[#D3CFC2] hover:bg-[#9CA3AF]"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Footer actions */}
      <div className="px-4 py-3 bg-[#FAF9F5] border-t border-[#EDEAE0] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {!isFirst ? (
            <Button size="sm" variant="secondary" onClick={() => onStepChange(stepIndex - 1)}>
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Back
            </Button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 h-9 rounded-[8px] text-[12.5px] font-semibold text-[#4B5563] hover:text-[#0B1F3A] hover:bg-[#EDEAE0]"
            >
              Skip tour
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {isLast ? (
            <>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  onClose();
                  navigate("/help");
                }}
              >
                <CircleHelp className="w-3.5 h-3.5" aria-hidden="true" />
                Help Centre
              </Button>
              <Button size="sm" variant="primary" onClick={onClose}>
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                Finish
              </Button>
            </>
          ) : (
            <Button size="sm" variant="primary" onClick={() => onStepChange(stepIndex + 1)}>
              Next
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
