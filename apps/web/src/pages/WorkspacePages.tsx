import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Banknote,
  Building2,
  ChevronRight,
  CreditCard,
  FolderKanban,
  User,
} from "lucide-react";
import {
  PAYMENT_METHOD_LABELS,
  PROJECT_STATUS_LABELS,
  type Client,
  type ClientCompany,
  type Project,
  type ProjectStatus,
} from "@secondmind/shared";
import {
  PageHeader,
  SectionCard,
  EmptyState,
  Spinner,
} from "@/components/ui";
import { ModulePlaceholder } from "@/components/ModulePlaceholder";
import {
  useAllProjects,
  useAllPayments,
  useAllCompanies,
} from "@/hooks/useProjects";
import { useClients } from "@/hooks/useClients";
import { formatCurrency, todayISO } from "@/lib/format";
import { cn } from "@/lib/cn";

export function ProjetosPage() {
  return (
    <ModulePlaceholder
      title="Projetos"
      subtitle="Acompanhe seus projetos e entregas."
      icon={<FolderKanban size={26} />}
      bullets={[
        "Criar projetos com status, prazos e responsáveis",
        "Quadro kanban e visão de progresso",
        "Vincular tarefas e clientes a cada projeto",
      ]}
    />
  );
}

const STATUS_FILTERS: { value: "all" | ProjectStatus; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "open", label: "Em andamento" },
  { value: "done", label: "Concluídos" },
  { value: "canceled", label: "Cancelados" },
];

const STATUS_TONE: Record<ProjectStatus, string> = {
  open: "bg-accent/15 text-accent",
  done: "bg-success/15 text-success",
  canceled: "bg-white/5 text-zinc-400",
};

interface ProjectRow {
  project: Project;
  clientName: string;
  companyName: string | null;
  total: number;
  received: number;
  pct: number;
}

function ProjectListItem({ row }: { row: ProjectRow }) {
  const { project: p } = row;
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
    >
      <Link
        to={`/workspace/projetos/${p.id}`}
        className="group flex flex-col gap-3 rounded-xl border border-white/5 bg-white/[0.02] p-4 transition-colors hover:border-white/10 sm:flex-row sm:items-center"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate font-medium text-zinc-100 group-hover:text-white">
              {p.title}
            </h3>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[11px] font-medium",
                STATUS_TONE[p.status],
              )}
            >
              {PROJECT_STATUS_LABELS[p.status]}
            </span>
            <span className="flex items-center gap-1 rounded-full bg-white/5 px-2 py-0.5 text-[11px] text-zinc-400">
              {p.payment_method === "credito" ? (
                <CreditCard size={11} />
              ) : (
                <Banknote size={11} />
              )}
              {PAYMENT_METHOD_LABELS[p.payment_method]}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-zinc-500">
            <span className="flex items-center gap-1">
              <User size={12} /> {row.clientName}
            </span>
            {row.companyName && (
              <span className="flex items-center gap-1">
                <Building2 size={12} /> {row.companyName}
              </span>
            )}
          </div>
        </div>

        {/* Progresso financeiro */}
        <div className="w-full sm:w-56">
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="text-zinc-500">
              <span className="font-medium text-success">
                {formatCurrency(row.received)}
              </span>{" "}
              / {formatCurrency(row.total)}
            </span>
            <span className="font-medium text-zinc-300">{row.pct}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/5">
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${row.pct}%` }}
            />
          </div>
        </div>

        <ChevronRight
          size={16}
          className="hidden shrink-0 text-zinc-600 group-hover:text-accent sm:block"
        />
      </Link>
    </motion.div>
  );
}

export function CrmPage() {
  const projects = useAllProjects();
  const payments = useAllPayments();
  const clients = useClients();
  const companies = useAllCompanies();

  const [filter, setFilter] = useState<"all" | ProjectStatus>("all");

  const rows = useMemo<ProjectRow[]>(() => {
    const today = todayISO();
    const clientById = new Map(
      (clients.data ?? []).map((c: Client) => [c.id, c]),
    );
    const companyById = new Map(
      (companies.data ?? []).map((c: ClientCompany) => [c.id, c]),
    );
    const paidByProject = new Map<string, number>();
    for (const p of payments.data ?? []) {
      const realized: boolean = p.paid || p.due_on <= today;
      if (!realized) continue;
      paidByProject.set(
        p.project_id,
        (paidByProject.get(p.project_id) ?? 0) + p.amount_cents,
      );
    }
    return (projects.data ?? []).map((project: Project) => {
      const total = project.total_amount_cents;
      const received = paidByProject.get(project.id) ?? 0;
      return {
        project,
        clientName: project.client_id
          ? (clientById.get(project.client_id)?.name ?? "Cliente")
          : "Sem cliente",
        companyName: project.company_id
          ? (companyById.get(project.company_id)?.name ?? null)
          : null,
        total,
        received,
        pct: total > 0 ? Math.round((received / total) * 100) : 0,
      };
    });
  }, [projects.data, payments.data, clients.data, companies.data]);

  const filtered = useMemo(
    () =>
      filter === "all"
        ? rows
        : rows.filter((r) => r.project.status === filter),
    [rows, filter],
  );

  const kpis = useMemo(() => {
    const total = rows.reduce((s, r) => s + r.total, 0);
    const received = rows.reduce((s, r) => s + r.received, 0);
    const open = rows.filter((r) => r.project.status === "open").length;
    return { count: rows.length, open, total, received };
  }, [rows]);

  const isLoading =
    projects.isLoading || payments.isLoading || clients.isLoading;

  return (
    <div className="space-y-6">
      <PageHeader
        title="CRM"
        subtitle="Todos os projetos e o andamento de cada cliente."
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <SectionCard className="!p-4">
          <p className="text-xs text-zinc-500">Projetos</p>
          <p className="text-xl font-semibold text-white">{kpis.count}</p>
        </SectionCard>
        <SectionCard className="!p-4">
          <p className="text-xs text-zinc-500">Em andamento</p>
          <p className="text-xl font-semibold text-accent">{kpis.open}</p>
        </SectionCard>
        <SectionCard className="!p-4">
          <p className="text-xs text-zinc-500">Faturado</p>
          <p className="text-xl font-semibold text-white">
            {formatCurrency(kpis.total)}
          </p>
        </SectionCard>
        <SectionCard className="!p-4">
          <p className="text-xs text-zinc-500">Recebido</p>
          <p className="text-xl font-semibold text-success">
            {formatCurrency(kpis.received)}
          </p>
        </SectionCard>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-sm transition-colors",
              filter === f.value
                ? "bg-white/10 font-medium text-white"
                : "text-zinc-400 hover:bg-white/5 hover:text-zinc-200",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <Spinner label="Carregando projetos..." />
      ) : filtered.length === 0 ? (
        <SectionCard>
          <EmptyState
            icon={<FolderKanban size={26} />}
            title={
              rows.length === 0
                ? "Nenhum projeto ainda"
                : "Nenhum projeto neste filtro"
            }
            hint={
              rows.length === 0
                ? "Crie projetos na ficha de um cliente — eles aparecem aqui."
                : undefined
            }
          />
        </SectionCard>
      ) : (
        <motion.div layout className="flex flex-col gap-3">
          <AnimatePresence>
            {filtered.map((r) => (
              <ProjectListItem key={r.project.id} row={r} />
            ))}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
}
