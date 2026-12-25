import React, { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { AuthProvider, useAuth } from "./core/AuthContext";
import { AppShell } from "./core/AppShell";
import { LoginPage } from "./core/LoginPage";
import { PublicInfoPage } from "./core/PublicInfoPage";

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
  <div className="min-h-[240px] flex items-center justify-center text-[#0B1F3A] text-[14px] font-semibold">
    Loading module…
  </div>
);

function GuardedApp() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F6F5F0] flex items-center justify-center text-[#0B1F3A] font-semibold">
        Loading TN-CIIP…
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
                <Route path="/patrol" element={<PatrolPage />} />
                <Route path="/investigate" element={<InvestigatePage />} />
                <Route path="/honeypot" element={<HoneypotPage />} />
                <Route path="/m4" element={<M4DashboardPage />} />
                <Route path="/search" element={<SearchPage />} />
                <Route path="/directory" element={<DirectoryPage />} />
                <Route path="/stations" element={<StationsPage />} />
                <Route path="/workbench" element={<WorkbenchPage />} />
                <Route path="/governance" element={<GovernancePage />} />
                <Route path="/kaval-ops" element={<KavalOpsPage />} />
                <Route path="/help" element={<HelpCentrePage />} />
                <Route path="/financial" element={<FinancialTrailPage />} />
                <Route path="/messages" element={<MessagesPage />} />
                <Route path="/admin" element={<AdminAuditPage />} />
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
