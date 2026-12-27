import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, Copy, Eye, Info, Loader2, ShieldAlert, ShieldCheck, Clock } from "lucide-react";
import tnPoliceLogo from "../../assets/tn-police-logo.jpg";

export function TnpShieldMark({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <img
      src={tnPoliceLogo}
      alt="Tamil Nadu Police Emblem"
      className={`${className} object-contain rounded-full bg-white p-0.5 ring-2 ring-[#D4A23C]/80 shrink-0`}
    />
  );
}

/* ---------------------------------------------------------------- Status */
type Tone = "neutral" | "ok" | "warn" | "critical" | "info";

function toneForStatus(status: string): Tone {
  const s = (status || "").toUpperCase();
  if (
    ["BLACKLISTED_CONFIRMED", "HIGH", "CRITICAL", "ERROR", "FAILED", "REJECTED", "STOPPED", "KILLED", "HASH_MISMATCH", "BLOCK"].some((k) =>
      s.includes(k)
    )
  ) {
    return "critical";
  }
  if (
    ["WHITELISTED", "LOW", "CONFIRMED", "VERIFIED", "PARSED", "CONNECTED", "ACCEPTED", "ALLOW", "ACTIVE", "BENIGN", "VALID", "APPROVED"].some((k) =>
      s.includes(k)
    )
  ) {
    return "ok";
  }
  if (
    ["PREVIOUSLY_REPORTED", "SUSPECTED", "MEDIUM", "PENDING", "AWAITING", "PAUSED", "NEEDS_OCR", "RESTRICTED", "WARNING", "CLAIMED", "MODIFIED", "TAKEOVER", "FURTHER"].some((k) =>
      s.includes(k)
    )
  ) {
    return "warn";
  }
  if (["UNDER_MONITORING", "NOT_RUN_OFFLINE", "ADVISORY", "OBSERVED", "INFERRED", "NOT_ASSESSED", "LOCAL_MOCKSITE"].some((k) => s.includes(k))) {
    return "info";
  }
  return "neutral";
}

const TONE_CLASSES: Record<Tone, string> = {
  neutral: "bg-[#F1F0EA] text-[#374151] border-[#DDD9CE]",
  ok: "bg-[#ECFDF3] text-[#166534] border-[#BBF7D0]",
  warn: "bg-[#FFF8E6] text-[#854D0E] border-[#F3DFA2]",
  critical: "bg-[#FEF2F2] text-[#9B1C1C] border-[#FECACA]",
  info: "bg-[#EAF1FB] text-[#1E40AF] border-[#BFD3F2]",
};

export function StatusBadge({ label, tone }: { label: string; tone?: Tone }) {
  const t = tone || toneForStatus(label);
  const Icon = t === "critical" ? ShieldAlert : t === "ok" ? ShieldCheck : t === "warn" ? AlertTriangle : t === "info" ? Eye : Clock;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border pl-1.5 pr-2.5 py-0.5 text-[12px] font-semibold leading-tight whitespace-nowrap ${TONE_CLASSES[t]}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label.replace(/_/g, " ")}</span>
    </span>
  );
}

/* ----------------------------------------------------------------- Panel */
export function Panel({
  title,
  subtitle,
  action,
  children,
  className = "",
}: {
  title?: string;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`bg-white border border-[#E4E0D4] rounded-[14px] overflow-hidden transition-shadow duration-200 hover:shadow-[var(--shadow-2)] ${className}`}>
      {(title || action) && (
        <header className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 pt-4 pb-3">
          <div className="min-w-0">
            {title && <h2 className="text-[15px] sm:text-[16px] font-bold text-[#0B1F3A] text-balance tracking-tight">{title}</h2>}
            {subtitle && <p className="text-[12.5px] text-[#4B5563] break-words mt-0.5">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0 flex flex-wrap items-center gap-1.5">{action}</div>}
        </header>
      )}
      <div className={`px-4 sm:px-5 pb-4 sm:pb-5 ${title || action ? "" : "pt-4 sm:pt-5"}`}>{children}</div>
    </section>
  );
}

/* ---------------------------------------------------------------- Button */
export function Spinner({ className = "w-4 h-4" }: { className?: string }) {
  return <Loader2 className={`${className} anim-spin`} aria-hidden="true" />;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  className = "",
  children,
  disabled,
  onPointerDown,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger" | "brass" | "ghost";
  size?: "sm" | "md";
  loading?: boolean;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const base =
    "btn inline-flex items-center justify-center gap-2 rounded-[10px] font-semibold disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap select-none";
  const sz = size === "sm" ? "min-h-[40px] lg:min-h-[34px] px-3.5 text-[13px]" : "min-h-[46px] lg:min-h-[40px] px-5 text-[14px]";
  const vars: Record<string, string> = {
    primary: "bg-[#0B1F3A] text-white shadow-[var(--shadow-1)] hover:bg-[#132F56] hover:shadow-[var(--shadow-2)] hover:-translate-y-px",
    secondary: "bg-white text-[#0B1F3A] border border-[#D3CFC2] hover:bg-[#F6F5F0] hover:border-[#B9B4A4]",
    danger: "bg-[#9B1C1C] text-white shadow-[var(--shadow-1)] hover:bg-[#7F1D1D] hover:-translate-y-px",
    brass: "bg-[#D4A23C] text-[#0B1F3A] shadow-[var(--shadow-1)] hover:bg-[#C4932E] hover:-translate-y-px",
    ghost: "bg-transparent text-[#0B1F3A] hover:bg-[#EDEAE0]",
  };

  const ripple = (e: React.PointerEvent<HTMLButtonElement>) => {
    onPointerDown?.(e);
    const el = ref.current;
    if (!el || el.disabled) return;
    const r = el.getBoundingClientRect();
    const d = Math.max(r.width, r.height) * 2;
    const s = document.createElement("span");
    s.className = "btn-ripple";
    s.style.width = s.style.height = `${d}px`;
    s.style.left = `${e.clientX - r.left - d / 2}px`;
    s.style.top = `${e.clientY - r.top - d / 2}px`;
    el.appendChild(s);
    window.setTimeout(() => s.remove(), 600);
  };

  return (
    <button
      ref={ref}
      className={`${base} ${sz} ${vars[variant]} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      onPointerDown={ripple}
      {...props}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

/* ------------------------------------------------------- Page scaffolding */
export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[22px] sm:text-[26px] font-bold text-[#0B1F3A] tracking-tight text-balance">{title}</h1>
        {subtitle && <p className="text-[13px] text-[#4B5563] mt-0.5 max-w-3xl">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Skeleton({ className = "h-4 w-full" }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />;
}

/** Animated integer count-up (eases out, respects reduced motion). */
export function CountUp({ value, duration = 900 }: { value: number; duration?: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setN(value);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setN(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <>{n.toLocaleString("en-IN")}</>;
}

/* ------------------------------------------------------------- HashBadge */
export function HashBadge({ value }: { value: string | null | undefined }) {
  const [copied, setCopied] = useState(false);
  if (!value) return <span className="text-[12px] text-[#4B5563]">—</span>;
  const copy = () => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <button
      type="button"
      onClick={copy}
      title={value}
      aria-label={`Copy SHA-256 hash ${value.slice(0, 12)}`}
      translate="no"
      className="inline-flex items-center gap-1.5 mono tabular-nums text-[12px] px-2.5 py-1 rounded-full bg-[#F6F5F0] border border-[#DDD9CE] text-[#111827] hover:bg-[#EDEAE0]"
    >
      <span>{value.slice(0, 12)}…</span>
      {copied ? <Check className="w-3 h-3 text-[#166534] anim-badge" aria-hidden="true" /> : <Copy className="w-3 h-3 text-[#4B5563]" aria-hidden="true" />}
    </button>
  );
}

/* --------------------------------------------------------- ConfirmDialog */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  danger = true,
  requireReason = true,
  reasonLabel = "Mandatory Audit Reason",
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  requireReason?: boolean;
  reasonLabel?: string;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      setReason("");
      setErr("");
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (requireReason && reason.trim().length < 3) {
      setErr("Enter at least 3 characters for the audit trail.");
      return;
    }
    onConfirm(reason.trim() || "Confirmed by officer");
  };

  return (
    <dialog ref={ref} className="tnp-dialog" onCancel={onCancel}>
      <form onSubmit={submit}>
        <div className="authority-strip" />
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className={`p-2.5 rounded-[10px] ${danger ? "bg-[#FEF2F2] text-[#9B1C1C]" : "bg-[#E6ECF4] text-[#0B1F3A]"}`}>
              {danger ? <ShieldAlert className="w-5 h-5" aria-hidden="true" /> : <Info className="w-5 h-5" aria-hidden="true" />}
            </div>
            <div>
              <h3 className="text-[17px] font-bold text-[#0B1F3A]">{title}</h3>
              <p className="text-[13px] text-[#4B5563] mt-1">{description}</p>
            </div>
          </div>
          {requireReason && (
            <div>
              <label htmlFor="confirm-reason" className="field-label">
                {reasonLabel}
              </label>
              <textarea
                id="confirm-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                placeholder="State operational reason…"
                aria-invalid={!!err}
                className="w-full text-[14px]"
              />
              {err && (
                <p className="text-[12px] text-[#9B1C1C] mt-1 anim-shake" role="alert">
                  {err}
                </p>
              )}
            </div>
          )}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" onClick={onCancel}>
              Cancel
            </Button>
            <Button type="submit" variant={danger ? "danger" : "primary"}>
              {confirmLabel}
            </Button>
          </div>
        </div>
      </form>
    </dialog>
  );
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return (
    <div className="border-2 border-dashed border-[#DDD9CE] rounded-[14px] bg-[#FAF9F5] p-8 text-center space-y-2 anim-fade-in">
      <p className="font-bold text-[#0B1F3A]">{title}</p>
      <p className="text-[13px] text-[#4B5563] max-w-md mx-auto">{description}</p>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

/** Plain-language explainer banner for non-technical officers. */
export function PageGuide({
  title = "What you can do here",
  summary,
  action,
}: {
  title?: string;
  summary: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-[14px] bg-[#EEF3F9] border border-[#C9D8EC] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
      <div className="flex items-start gap-2.5 min-w-0">
        <Info className="w-4 h-4 text-[#0B1F3A] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-[13px] text-[#1E3A5F] leading-snug">
          <strong className="font-bold text-[#0B1F3A]">{title}: </strong>
          {summary}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** Inline plain-language explanation on hover or tap for technical/police terms. */
export function TermHint({ term, meaning }: { term: string; meaning: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
        aria-expanded={open}
        title={meaning}
        className="inline border-b border-dashed border-[#926212] text-[#0B1F3A] font-semibold hover:text-[#926212] px-0.5"
      >
        {term}
      </button>
      {open && (
        <span
          role="tooltip"
          className="anim-pop absolute left-0 bottom-full mb-1.5 z-40 w-[230px] rounded-[10px] bg-[#0B1F3A] text-white text-[12px] font-normal leading-snug p-2.5 shadow-[var(--shadow-3)] text-left"
        >
          <strong className="block text-[#D4A23C] text-[11px] uppercase tracking-wide mb-0.5">{term}</strong>
          {meaning}
        </span>
      )}
    </span>
  );
}
