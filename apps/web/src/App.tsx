import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import { NotificationsProvider } from "@/notifications/NotificationsProvider";
import { AppShell } from "@/components/AppShell";
import { Spinner } from "@/components/ui";
import { LoginPage } from "@/pages/LoginPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { AssistantPage } from "@/pages/AssistantPage";
import { AgendaPage } from "@/pages/AgendaPage";
import { TasksPage } from "@/pages/TasksPage";
import { FinancePage } from "@/pages/FinancePage";
import { RotinaPage } from "@/pages/RotinaPage";
import { GoalsPage } from "@/pages/GoalsPage";
import { ApisPage } from "@/pages/ApisPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { CrmPage } from "@/pages/WorkspacePages";
import { ClientesPage } from "@/pages/ClientesPage";
import { ClientDetailPage } from "@/pages/ClientDetailPage";
import { ProjectDetailPage } from "@/pages/ProjectDetailPage";
import { WorkspaceFinanceiroPage } from "@/pages/WorkspaceFinanceiroPage";
import { VenturesDashboardPage } from "@/pages/VenturesDashboardPage";
import { VenturesKanbanPage } from "@/pages/VenturesKanbanPage";
import { VentureDetailPage } from "@/pages/VentureDetailPage";

export function App() {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Spinner label="Carregando sua segunda mente..." />
      </div>
    );
  }

  if (!session) {
    return (
      <BrowserRouter>
        <Routes>
          <Route path="*" element={<LoginPage />} />
        </Routes>
      </BrowserRouter>
    );
  }

  return (
    <BrowserRouter>
      <NotificationsProvider>
      <AppShell>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/assistente" element={<AssistantPage />} />
          <Route path="/agenda" element={<AgendaPage />} />
          <Route path="/tarefas" element={<TasksPage />} />
          <Route path="/tasks" element={<Navigate to="/tarefas" replace />} />
          <Route path="/financeiro" element={<FinancePage />} />
          <Route path="/rotina" element={<RotinaPage />} />
          <Route path="/metas" element={<GoalsPage />} />
          <Route path="/projetos" element={<VenturesDashboardPage />} />
          <Route path="/projetos/kanban" element={<VenturesKanbanPage />} />
          <Route path="/projetos/:id" element={<VentureDetailPage />} />
          <Route path="/workspace/crm" element={<CrmPage />} />
          <Route
            path="/workspace/financeiro"
            element={<WorkspaceFinanceiroPage />}
          />
          <Route path="/workspace/clientes" element={<ClientesPage />} />
          <Route
            path="/workspace/clientes/:id"
            element={<ClientDetailPage />}
          />
          <Route
            path="/workspace/projetos/:id"
            element={<ProjectDetailPage />}
          />
          <Route path="/apis" element={<ApisPage />} />
          <Route path="/config" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
      </NotificationsProvider>
    </BrowserRouter>
  );
}
