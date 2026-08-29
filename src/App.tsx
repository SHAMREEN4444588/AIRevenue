import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { useEffect, type ReactNode } from "react";
import AppShell, { Logo } from "./components/layout/AppShell";
import { client } from "./services/apiClient";
import { useApp } from "./store/appStore";
import Login from "./pages/Login";
import Onboarding from "./pages/Onboarding";
import CommandCenter from "./pages/CommandCenter";
import Opportunities from "./pages/Opportunities";
import OpportunityDetail from "./pages/OpportunityDetail";
import AgentsPage from "./pages/AgentsPage";
import Approvals from "./pages/Approvals";
import Insights from "./pages/Insights";
import Audit from "./pages/Audit";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { refetchOnWindowFocus: false, retry: 1, staleTime: 20_000 },
  },
});

function BootScreen() {
  return (
    <div className="grid min-h-screen place-items-center bg-ink">
      <div className="flex flex-col items-center gap-5">
        <div className="animate-pulse"><Logo /></div>
        <p className="mono-label text-ai">Establishing uplink to revenue agents…</p>
      </div>
    </div>
  );
}

function Protected({ children }: { children: ReactNode }) {
  const user = useApp((s) => s.user);
  const bootstrapped = useApp((s) => s.bootstrapped);
  if (!bootstrapped) return <BootScreen />;
  if (!user) return <Navigate to="/login" replace />;
  if (!user.merchant.onboarded) return <Navigate to="/onboarding" replace />;
  return <>{children}</>;
}

function PublicOnly({ children }: { children: ReactNode }) {
  const user = useApp((s) => s.user);
  const bootstrapped = useApp((s) => s.bootstrapped);
  if (!bootstrapped) return <BootScreen />;
  if (user) return <Navigate to={user.merchant.onboarded ? "/" : "/onboarding"} replace />;
  return <>{children}</>;
}

function OnboardRoute() {
  const user = useApp((s) => s.user);
  const bootstrapped = useApp((s) => s.bootstrapped);
  if (!bootstrapped) return <BootScreen />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.merchant.onboarded) return <Navigate to="/" replace />;
  return <Onboarding />;
}

function NotFound() {
  return <Navigate to="/" replace />;
}

export default function App() {
  const setUser = useApp((s) => s.setUser);
  const setBootstrapped = useApp((s) => s.setBootstrapped);

  useEffect(() => {
    let live = true;
    client
      .me()
      .then((s) => live && setUser(s))
      .catch(() => live && setUser(null))
      .finally(() => live && setBootstrapped(true));
    return () => {
      live = false;
    };
  }, [setUser, setBootstrapped]);

  return (
    <QueryClientProvider client={queryClient}>
      <HashRouter>
        <Routes>
          <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
          <Route path="/onboarding" element={<OnboardRoute />} />
          <Route element={<Protected><AppShell /></Protected>}>
            <Route path="/" element={<CommandCenter />} />
            <Route path="/opportunities" element={<Opportunities />} />
            <Route path="/opportunities/:id" element={<OpportunityDetail />} />
            <Route path="/agents" element={<AgentsPage />} />
            <Route path="/approvals" element={<Approvals />} />
            <Route path="/insights" element={<Insights />} />
            <Route path="/audit" element={<Audit />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </HashRouter>
    </QueryClientProvider>
  );
}
