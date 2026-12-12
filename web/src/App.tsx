import { lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./lib/auth";
import Layout from "./components/Layout";
import SageMark from "./components/SageMark";
import LoginPage from "./pages/LoginPage";
import DirectoryPage from "./pages/DirectoryPage";
import ProfilePage from "./pages/ProfilePage";
import OrgChartPage from "./pages/OrgChartPage";
import LeavePage from "./pages/LeavePage";
import ApprovalsPage from "./pages/ApprovalsPage";
import PolicyPage from "./pages/PolicyPage";
import type { RBACRole } from "./lib/types";

// Loaded on first visit: it brings the Markdown renderer with it.
const AgentPage = lazy(() => import("./pages/AgentPage"));

function Protected({ children, minRole }: { children: JSX.Element; minRole?: RBACRole }) {
  const { me, loading, hasRole } = useAuth();
  if (loading)
    return (
      <div role="status" className="grid h-dvh place-items-center">
        <SageMark size={44} className="animate-pulse" />
        <span className="sr-only">Signing you in</span>
      </div>
    );
  if (!me) return <Navigate to="/login" replace />;
  if (minRole && !hasRole(minRole)) return <Navigate to="/directory" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <Protected>
            <Layout />
          </Protected>
        }
      >
        <Route path="/directory" element={<DirectoryPage />} />
        <Route path="/directory/:id" element={<ProfilePage />} />
        <Route path="/org-chart" element={<OrgChartPage />} />
        <Route path="/leave" element={<LeavePage />} />
        <Route
          path="/approvals"
          element={
            <Protected minRole="manager">
              <ApprovalsPage />
            </Protected>
          }
        />
        <Route path="/policies" element={<PolicyPage />} />
        <Route path="/agent" element={<AgentPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/directory" replace />} />
    </Routes>
  );
}
