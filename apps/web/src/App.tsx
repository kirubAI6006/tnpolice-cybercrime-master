import React, { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { AuthProvider, useAuth } from "./core/AuthContext";
import { AppShell } from "./core/AppShell";
import { LoginPage } from "./core/LoginPage";
import { PublicInfoPage } from "./core/PublicInfoPage";
import { UnauthorizedScreen } from "./components/ui/UnauthorizedScreen";
import tnPoliceLogo from "./assets/tn-police-logo.jpg";

const DashboardPage = lazy(() => import("./core/DashboardPage").then((m) => ({ default: m.DashboardPage })));
const SearchPage = lazy(() => import("./core/SearchPage").then((m) => ({ default: m.SearchPage })));
const DirectoryPage = lazy(() => import("./core/DirectoryPage").then((m) => ({ default: m.DirectoryPage })));
const StationsPage = lazy(() => import("./core/StationsPage").then((m) => ({ default: m.StationsPage })));
const WorkbenchPage = lazy(() => import("./core/WorkbenchPage").then((m) => ({ default: m.WorkbenchPage })));
const GovernancePage = lazy(() => import("./core/GovernancePage").then((m) => ({ default: m.GovernancePage })));
const KavalOpsPage = lazy(() => import("./core/KavalOpsPage").then((m) => ({ default: m.KavalOpsPage })));
const FinancialTrailPage = lazy(() => import("./core/FinancialTrailPage").then((m) => ({ default: m.FinancialTrailPage })));
const HelpCentrePage = lazy(() => import("./core/HelpCentrePage").then((m) => ({ default: m.HelpCentrePage })));
const MessagesPage = lazy(() => import("./core/MessagesPage").then((m) => ({ default: m.MessagesPage })));
const AdminAuditPage = lazy(() => import("./core/AdminAuditPage").then((m) => ({ default: m.AdminAuditPage })));
const PatrolPage = lazy(() => import("./modules/patrol/PatrolPage").then((m) => ({ default: m.PatrolPage })));
const InvestigatePage = lazy(() => import("./modules/investigate/InvestigatePage").then((m) => ({ default: m.InvestigatePage })));
const HoneypotPage = lazy(() => import("./modules/honeypot/HoneypotPage").then((m) => ({ default: m.HoneypotPage })));
const M4DashboardPage = lazy(() => import("./modules/dashboard/M4DashboardPage").then((m) => ({ default: m.M4DashboardPage })));

const Loader = () => (
  <div className="space-y-4" role="status" aria-label="Loading module">
    <div className="skeleton h-8 w-64" />
    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="skeleton h-24" style={{ animationDelay: `${i * 90}ms` }} />
      ))}
    </div>
    <div className="skeleton h-64" />
  </div>
);

function RequireRole({
  allowed,
  moduleName,
  reason,
  children,
}: {
  allowed: string[];
  moduleName: string;
  reason?: string;
  children: React.ReactElement;
}) {
  const { user } = useAuth();
  if (!user || !allowed.includes(user.role)) {
    return <UnauthorizedScreen moduleName={moduleName} allowedRoles={allowed} reason={reason} />;
  }
  return children;
}

function GuardedApp() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-[#0B1F3A] flex flex-col items-center justify-center gap-4 text-white" role="status">
        <img src={tnPoliceLogo} alt="" className="w-16 h-16 rounded-full bg-white p-1 ring-2 ring-[#D4A23C] anim-fade-in" />
        <div className="w-40 h-1 rounded-full bg-white/15 overflow-hidden">
          <div className="h-full bg-[#D4A23C] origin-left [animation:draw-bar_1.2s_var(--ease-out)_infinite]" />
        </div>
        <span className="text-[13px] text-white/70">Loading TN-CIIP…</span>
      </div>
    );
  }
  if (!user) {
    return (
      <Routes>
        <Route path="/about" element={<PublicInfoPage />} />
        <Route path="*" element={<LoginPage />} />
      </Routes>
    );
  }
  return (
    <Routes>
      <Route path="/about" element={<PublicInfoPage />} />
      <Route
        path="*"
        element={
          <AppShell>
            <Suspense fallback={<Loader />}>
              <Routes>
                <Route path="/" element={<DashboardPage />} />
                <Route
                  path="/patrol"
                  element={
                    <RequireRole
                      allowed={["PATROL_ANALYST", "INVESTIGATING_OFFICER", "SUPERVISOR", "LEGAL_CELL", "AUDITOR"]}
                      moduleName="P1 Cyber Patrolling (Zone A)"
                      reason="System Administrators are separated from operational P1 patrolling and NCRP complaint intake."
                    >
                      <PatrolPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="/investigate"
                  element={
                    <RequireRole
                      allowed={["INVESTIGATING_OFFICER"]}
                      moduleName="P2 AI Investigation & CoWork (Zone B)"
                      reason="Role separation (NC-13): only Investigating Officers may access P2 raw evidence parsing, grounded chat, and document generation."
                    >
                      <InvestigatePage />
                    </RequireRole>
                  }
                />
                <Route
                  path="/honeypot"
                  element={
                    <RequireRole
                      allowed={["INVESTIGATING_OFFICER", "SUPERVISOR", "LEGAL_CELL"]}
                      moduleName="P3 Interactive Honeypots (Zone C)"
                      reason="Controlled honeypot engagements and kill-switch controls are restricted to authorised Investigation, Supervisory, and Legal Cell officers."
                    >
                      <HoneypotPage />
                    </RequireRole>
                  }
                />
                <Route path="/m4" element={<M4DashboardPage />} />
                <Route
                  path="/search"
                  element={
                    <RequireRole
                      allowed={["PATROL_ANALYST", "INVESTIGATING_OFFICER", "SUPERVISOR", "LEGAL_CELL", "AUDITOR"]}
                      moduleName="Indicator Registry (IOC Search)"
                      reason="System Administrators cannot query operational case/patrol IOC intelligence."
                    >
                      <SearchPage />
                    </RequireRole>
                  }
                />
                <Route path="/directory" element={<DirectoryPage />} />
                <Route path="/stations" element={<StationsPage />} />
                <Route
                  path="/workbench"
                  element={
                    <RequireRole
                      allowed={["PATROL_ANALYST", "INVESTIGATING_OFFICER", "SUPERVISOR", "LEGAL_CELL", "AUDITOR"]}
                      moduleName="5-View Investigation Workbench & Custody"
                      reason="System Administrators are restricted from raw case evidence views and chain-of-custody records."
                    >
                      <WorkbenchPage />
                    </RequireRole>
                  }
                />
                <Route path="/governance" element={<GovernancePage />} />
                <Route path="/kaval-ops" element={<KavalOpsPage />} />
                <Route path="/help" element={<HelpCentrePage />} />
                <Route
                  path="/financial"
                  element={
                    <RequireRole
                      allowed={["PATROL_ANALYST", "INVESTIGATING_OFFICER", "SUPERVISOR", "LEGAL_CELL", "AUDITOR"]}
                      moduleName="Money Trail Intelligence (Financial Workbench)"
                      reason="System Administrators cannot access victim financial trails, bank/telecom records, or hold/recovery ledgers."
                    >
                      <FinancialTrailPage />
                    </RequireRole>
                  }
                />
                <Route path="/messages" element={<MessagesPage />} />
                <Route
                  path="/admin"
                  element={
                    <RequireRole
                      allowed={["ADMIN", "SUPERVISOR", "LEGAL_CELL", "AUDITOR"]}
                      moduleName="Audit Chain, Feature Flags & Administration"
                      reason="Audit governance, feature flags, and officer management are restricted to Admin, Supervisory, Legal Cell, and Auditor roles."
                    >
                      <AdminAuditPage />
                    </RequireRole>
                  }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </AppShell>
        }
      />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <GuardedApp />
      </BrowserRouter>
    </AuthProvider>
  );
}
