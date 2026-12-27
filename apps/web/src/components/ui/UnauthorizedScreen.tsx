import React from "react";
import { Link } from "react-router";
import { ArrowLeft, CircleHelp, ShieldAlert } from "lucide-react";
import { useAuth } from "../../core/AuthContext";
import { DEMO_ACCOUNTS_CATALOG } from "../../lib/demoUsers";
import { Button, StatusBadge } from "./Primitives";

interface UnauthorizedScreenProps {
  moduleName: string;
  allowedRoles: string[];
  reason?: string;
}

export function UnauthorizedScreen({ moduleName, allowedRoles, reason }: UnauthorizedScreenProps) {
  const { user } = useAuth();
  const acct = DEMO_ACCOUNTS_CATALOG.find((a) => a.email === user?.username);
  const designation = acct?.label || user?.role.replace(/_/g, " ") || "Officer";

  return (
    <div className="max-w-2xl mx-auto py-8 px-2" role="alert" aria-live="polite">
      <div className="bg-white rounded-[10px] border-2 border-[#FECACA] shadow-sm overflow-hidden">
        <div className="authority-strip" />
        <div className="bg-[#FEF2F2] border-b border-[#FECACA] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-[#9B1C1C] text-white flex items-center justify-center shrink-0">
              <ShieldAlert className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#9B1C1C]">
                Access Denied · HTTP 403 Forbidden
              </div>
              <h1 className="text-[20px] font-bold text-[#0B1F3A] leading-tight">
                Unauthorised
              </h1>
            </div>
          </div>
          <StatusBadge label="ACCESS RESTRICTED" tone="critical" />
        </div>

        <div className="p-5 space-y-4 text-[13px] text-[#111827]">
          <p className="text-[14px] leading-relaxed text-[#111827]">
            You are not authorised to view or operate <strong className="text-[#0B1F3A]">{moduleName}</strong>.{" "}
            {reason || "Strict Role-Based Access Control (RBAC) is enforced across all users in both the UI and backend API."}
          </p>

          <div className="rounded-[8px] border border-[#EDEAE0] bg-[#FAF9F5] p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wide text-[#4B5563]">Signed-In Officer</div>
              <div className="font-bold text-[#0B1F3A] mt-0.5">{user?.full_name || "Unknown"}</div>
              <div className="text-[#B47B1A] font-semibold">{designation}</div>
              <div className="font-mono text-[11px] text-[#4B5563] mt-0.5">
                {user?.role} · {acct?.station || user?.station_name || "TN-CCW"}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wide text-[#4B5563]">Permitted Roles for This Page</div>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {allowedRoles.map((r) => (
                  <span
                    key={r}
                    className="px-2 py-0.5 rounded bg-[#E6ECF4] text-[#0B1F3A] border border-[#CBD5E1] font-mono text-[11px] font-semibold"
                  >
                    {r.replace(/_/g, " ")}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <p className="text-[12px] text-[#4B5563]">
            This restriction applies to all accounts outside the permitted roles above. For demo testing or audit verification, you may switch to an authorised demo officer from the top-right profile menu.
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <Link to="/">
              <Button size="sm">
                <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Back to Command Dashboard
              </Button>
            </Link>
            <Link to="/help?cat=user-roles-security">
              <Button size="sm" variant="secondary">
                <CircleHelp className="w-4 h-4" aria-hidden="true" /> Roles & Permissions Guide
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
