import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, Copy, Eye, Info, ShieldAlert, ShieldCheck, Clock } from "lucide-react";

export function TnpShieldMark({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path
        d="M32 4L10 13V30.5C10 44.8 19.3 56.8 32 60.5C44.7 56.8 54 44.8 54 30.5V13L32 4Z"
        fill="#0B1F3A"
        stroke="#D4A23C"
        strokeWidth="3.2"
      />
      <path
        d="M32 12L18 17.8V30.2C18 40.3 24.1 49.1 32 52C39.9 49.1 46 40.3 46 30.2V17.8L32 12Z"
        fill="#9B1C1C"
      />
      <circle cx="32" cy="31" r="7.5" fill="#D4A23C" />
      <path
        d="M32 20L34.4 27.2H42L35.9 31.6L38.2 38.8L32 34.4L25.8 38.8L28.1 31.6L22 27.2H29.6L32 20Z"
        fill="#0B1F3A"
      />
    </svg>
  );
}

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
  neutral: "bg-gray-100 text-gray-800 border-gray-300",
  ok: "bg-[#F0FDF4] text-[#166534] border-[#BBF7D0]",
  warn: "bg-[#FEFCE8] text-[#854D0E] border-[#FDE68A]",
  critical: "bg-[#FEF2F2] text-[#9B1C1C] border-[#FECACA]",
  info: "bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]",
};

export function StatusBadge({ label, tone }: { label: string; tone?: Tone }) {
  const t = tone || toneForStatus(label);
  const Icon =
    t === "critical" ? ShieldAlert : t === "ok" ? ShieldCheck : t === "warn" ? AlertTriangle : t === "info" ? Eye : Clock;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[6px] border px-2 py-0.5 text-[12px] font-semibold leading-tight whitespace-nowrap ${TONE_CLASSES[t]}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label.replace(/_/g, " ")}</span>
    </span>
  );
}

export function Panel({
  title,
  subtitle,
  action,
  children,
  className = "",
}: {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`bg-white border border-[#DDD9CE] rounded-[8px] overflow-hidden ${className}`}>
      {(title || action) && (
        <header className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5 sm:py-3 border-b border-[#EDEAE0] bg-[#FAF9F5]">
          <div className="min-w-0">
            {title && <h2 className="text-[14px] sm:text-[15px] font-bold text-[#0B1F3A] text-balance">{title}</h2>}
            {subtitle && <p className="text-[12px] text-[#4B5563] break-words">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0 flex flex-wrap items-center gap-1.5">{action}</div>}
        </header>
      )}
      <div className="p-3 sm:p-4">{children}</div>
    </section>
  );
}

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger" | "brass" | "ghost";
  size?: "sm" | "md";
}) {
  const base =
    "inline-flex items-center justify-center gap-1.5 rounded-[6px] font-semibold disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap";
  const sz = size === "sm" ? "min-h-[38px] lg:min-h-[34px] px-3 text-[13px]" : "min-h-[44px] lg:min-h-[38px] px-4 text-[14px]";
  const vars: Record<string, string> = {
    primary: "bg-[#0B1F3A] text-white hover:bg-[#132F56]",
    secondary: "bg-white text-[#111827] border border-[#DDD9CE] hover:bg-[#F6F5F0]",
    danger: "bg-[#9B1C1C] text-white hover:bg-[#7F1D1D]",
    brass: "bg-[#B47B1A] text-white hover:bg-[#926212]",
    ghost: "bg-transparent text-[#0B1F3A] hover:bg-[#EDEAE0]",
  };
  return <button className={`${base} ${sz} ${vars[variant]} ${className}`} {...props} />;
}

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
      className="inline-flex items-center gap-1 mono tabular-nums text-[12px] px-2 py-0.5 rounded bg-[#F6F5F0] border border-[#DDD9CE] text-[#111827] hover:bg-[#EDEAE0]"
    >
      <span>{value.slice(0, 12)}…</span>
      {copied ? <Check className="w-3 h-3 text-[#166534]" aria-hidden="true" /> : <Copy className="w-3 h-3 text-[#4B5563]" aria-hidden="true" />}
    </button>
  );
}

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
        <div className="p-5 space-y-4">
          <div className="flex items-start gap-3">
            <div className={`p-2 rounded-[6px] ${danger ? "bg-[#FEF2F2] text-[#9B1C1C]" : "bg-[#E6ECF4] text-[#0B1F3A]"}`}>
              {danger ? <ShieldAlert className="w-5 h-5" aria-hidden="true" /> : <Info className="w-5 h-5" aria-hidden="true" />}
            </div>
            <div>
              <h3 className="text-[16px] font-bold text-[#0B1F3A]">{title}</h3>
              <p className="text-[13px] text-[#4B5563] mt-1">{description}</p>
            </div>
          </div>
          {requireReason && (
            <div>
              <label htmlFor="confirm-reason" className="block text-[13px] font-semibold text-[#111827] mb-1">
                {reasonLabel}
              </label>
              <textarea
                id="confirm-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={2}
                placeholder="State operational reason…"
                className="w-full rounded-[6px] border border-[#DDD9CE] px-3 py-2 text-[14px] text-[#111827]"
              />
              {err && <p className="text-[12px] text-[#9B1C1C] mt-1" role="alert">{err}</p>}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-1">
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
    <div className="border border-dashed border-[#DDD9CE] rounded-[8px] bg-[#FAF9F5] p-6 text-center space-y-2">
      <p className="font-semibold text-[#0B1F3A]">{title}</p>
      <p className="text-[13px] text-[#4B5563] max-w-md mx-auto">{description}</p>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}
