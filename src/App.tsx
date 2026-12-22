import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import { useApp } from "./context/AppContext";
import { AppShell, NotFoundPage } from "./components/Layout";
import { LoginPage } from "./pages/LoginPage";

const DashboardPage = lazy(() => import("./pages/DashboardPage").then((module) => ({ default: module.DashboardPage })));
const AccountsPage = lazy(() => import("./pages/AccountsPage").then((module) => ({ default: module.AccountsPage })));
const JournalsPage = lazy(() => import("./pages/JournalsPage").then((module) => ({ default: module.JournalsPage })));
const JournalComposerPage = lazy(() =>
  import("./pages/JournalComposerPage").then((module) => ({ default: module.JournalComposerPage })),
);
const JournalDetailPage = lazy(() =>
  import("./pages/JournalDetailPage").then((module) => ({ default: module.JournalDetailPage })),
);
const RevenuePage = lazy(() => import("./pages/RevenuePage").then((module) => ({ default: module.RevenuePage })));
const ReceiptsPage = lazy(() => import("./pages/RevenuePage").then((module) => ({ default: module.ReceiptsPage })));
const ExpensesPage = lazy(() => import("./pages/ExpensesPage").then((module) => ({ default: module.ExpensesPage })));
const BillsPage = lazy(() => import("./pages/BillsPage").then((module) => ({ default: module.BillsPage })));
const BankingPage = lazy(() => import("./pages/BankingPage").then((module) => ({ default: module.BankingPage })));
const ReconcilePage = lazy(() => import("./pages/ReconcilePage").then((module) => ({ default: module.ReconcilePage })));
const ReportsPage = lazy(() => import("./pages/ReportsPage").then((module) => ({ default: module.ReportsPage })));
const SuppliersPage = lazy(() => import("./pages/SuppliersPage").then((module) => ({ default: module.SuppliersPage })));
const CustomersPage = lazy(() => import("./pages/CustomersPage").then((module) => ({ default: module.CustomersPage })));
const TeamPage = lazy(() => import("./pages/TeamPage").then((module) => ({ default: module.TeamPage })));
const FeedbackPage = lazy(() => import("./pages/FeedbackPage").then((module) => ({ default: module.FeedbackPage })));
const FeedbackSharePage = lazy(() =>
  import("./pages/FeedbackSharePage").then((module) => ({ default: module.FeedbackSharePage })),
);

function ProtectedShell() {
  const { user } = useApp();
  const location = useLocation();
  if (!user) {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }
  return <AppShell />;
}

export default function App() {
  return (
    <>
      <Suspense
        fallback={
          <div className="standalone-loading">
            <span className="page-loading__dot" /> Loading…
          </div>
        }
      >
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/feedback" element={<FeedbackPage />} />
          <Route path="/feedback/share" element={<FeedbackSharePage />} />
          <Route element={<ProtectedShell />}>
            <Route index element={<DashboardPage />} />
            <Route path="/accounts" element={<AccountsPage />} />
            <Route path="/journals" element={<JournalsPage />} />
            <Route path="/journals/new" element={<JournalComposerPage />} />
            <Route path="/journals/:id/edit" element={<JournalComposerPage />} />
            <Route path="/journals/:id" element={<JournalDetailPage />} />
            <Route path="/revenue" element={<RevenuePage />} />
            <Route path="/receipts" element={<ReceiptsPage />} />
            <Route path="/expenses" element={<ExpensesPage />} />
            <Route path="/bills" element={<BillsPage />} />
            <Route path="/banking" element={<BankingPage />} />
            <Route path="/reconcile" element={<ReconcilePage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/suppliers" element={<SuppliersPage />} />
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/team" element={<TeamPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
      <Toaster
        position="bottom-right"
        richColors
        closeButton
        toastOptions={{
          style: {
            fontFamily: "'Manrope Variable', Manrope, sans-serif",
            fontSize: "13px",
            borderRadius: "12px",
            boxShadow: "0 16px 40px rgba(10, 36, 29, 0.16)",
          },
        }}
      />
    </>
  );
}
