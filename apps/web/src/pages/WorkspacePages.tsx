import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { isPast, isToday } from "date-fns";
import {
  Banknote,
  Building2,
  CreditCard,
  GripVertical,
  ListTodo,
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
import { PageHeader, Spinner } from "@/components/ui";
import {
  useAllProjects,
  useAllPayments,
  useAllCompanies,
  useUpdateProject,
} from "@/hooks/useProjects";
import { useClients } from "@/hooks/useClients";
import { useTasks } from "@/hooks/useTasks";
import { formatCurrency, todayISO } from "@/lib/format";
import { cn } from "@/lib/cn";

const COLUMNS: { status: ProjectStatus; label: string; accent: string }[] = [
  { status: "open", label: "Em andamento", accent: "text-accent" },
  { status: "done", label: "Concluídos", accent: "text-success" },
  { status: "canceled", label: "Cancelados", accent: "text-zinc-400" },
];

interface ProjectRow {
  project: Project;
  clientName: string;
  companyName: string | null;
  total: number;
  received: number;
  pct: number;
  taskPending: number;
  taskOverdue: number;
}

function KanbanCard({
  row,
  onOpen,
  onDragStart,
}: {
  row: ProjectRow;
  onOpen: () => void;
  onDragStart: () => void;
}) {
  const { project: p } = row;
  const isMonthly = p.billing_type === "monthly";
  const isNone = p.billing_type === "none";
  return (
    <motion.div
      layout
      draggable
      onDragStart={onDragStart}
      onClick={onOpen}
      className="group cursor-pointer rounded-xl border border-white/5 bg-white/[0.03] p-3 transition-colors hover:border-white/15"
    >
      <div className="flex items-start gap-2">
        <GripVertical
          size={14}
          className="mt-0.5 shrink-0 text-zinc-600 group-hover:text-zinc-400"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-zinc-100">
            {p.title}
          </p>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-zinc-500">
            <span className="flex items-center gap-1">
              <User size={11} /> {row.clientName}
            </span>
            {row.companyName && (
              <span className="flex items-center gap-1">
                <Building2 size={11} /> {row.companyName}
              </span>
            )}
          </div>
          <div className="mt-2 flex items-center gap-1 text-[11px] text-zinc-500">
            {isMonthly ? (
              <>
                <Banknote size={11} />
                {formatCurrency(p.monthly_amount_cents)}/mês
              </>
            ) : isNone ? (
              <span>Sem cobrança</span>
            ) : (
              <>
                {p.payment_method === "credito" ? (
                  <CreditCard size={11} />
                ) : (
                  <Banknote size={11} />
                )}
                {PAYMENT_METHOD_LABELS[p.payment_method]}
              </>
            )}
          </div>
          {/* Tarefas pendentes vinculadas ao projeto */}
          {row.taskPending > 0 && (
            <div className="mt-2 flex items-center gap-1 text-[11px] text-zinc-500">
              <ListTodo size={11} />
              {row.taskPending} tarefa{row.taskPending === 1 ? "" : "s"}
              {row.taskOverdue > 0 && (
                <span className="text-danger">
                  {" · "}
                  {row.taskOverdue} atrasada{row.taskOverdue === 1 ? "" : "s"}
                </span>
              )}
            </div>
          )}
          {/* Progresso (não se aplica a projeto sem cobrança) */}
          {!isNone && (
            <div className="mt-2">
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="text-zinc-500">
                  <span className="font-medium text-success">
                    {formatCurrency(row.received)}
                  </span>
                  {isMonthly ? " recebido" : ` / ${formatCurrency(row.total)}`}
                </span>
                {!isMonthly && (
                  <span className="font-medium text-zinc-400">{row.pct}%</span>
                )}
              </div>
              {!isMonthly && (
                <div className="h-1.5 overflow-hidden rounded-full bg-white/5">
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export function CrmPage() {
  const projects = useAllProjects();
  const payments = useAllPayments();
  const clients = useClients();
  const companies = useAllCompanies();
  const tasks = useTasks();
  const updateProject = useUpdateProject();
  const navigate = useNavigate();

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<ProjectStatus | null>(null);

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
      if (!(p.paid || (p.due_on != null && p.due_on <= today))) continue;
      paidByProject.set(
        p.project_id,
        (paidByProject.get(p.project_id) ?? 0) + p.amount_cents,
      );
    }
    // Tarefas pendentes (e atrasadas) por projeto.
    const tasksByProject = new Map<string, { pending: number; overdue: number }>();
    for (const t of tasks.data ?? []) {
      if (!t.project_id || t.status === "done") continue;
      const acc = tasksByProject.get(t.project_id) ?? { pending: 0, overdue: 0 };
      acc.pending += 1;
      if (
        t.due_date != null &&
        !isToday(new Date(t.due_date)) &&
        isPast(new Date(t.due_date))
      )
        acc.overdue += 1;
      tasksByProject.set(t.project_id, acc);
    }
    return (projects.data ?? []).map((project: Project) => {
      const total = project.total_amount_cents;
      const received = paidByProject.get(project.id) ?? 0;
      const taskCounts = tasksByProject.get(project.id);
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
        taskPending: taskCounts?.pending ?? 0,
        taskOverdue: taskCounts?.overdue ?? 0,
      };
    });
  }, [projects.data, payments.data, clients.data, companies.data, tasks.data]);

  const byStatus = useMemo(() => {
    const map: Record<ProjectStatus, ProjectRow[]> = {
      open: [],
      done: [],
      canceled: [],
    };
    for (const r of rows) map[r.project.status].push(r);
    return map;
  }, [rows]);

  function moveTo(status: ProjectStatus) {
    setOverColumn(null);
    const id = draggingId;
    setDraggingId(null);
    if (!id) return;
    const row = rows.find((r) => r.project.id === id);
    if (!row || row.project.status === status) return;
    updateProject.mutate({ id, patch: { status } });
  }

  const isLoading =
    projects.isLoading || payments.isLoading || clients.isLoading;

  return (
    <div className="space-y-6">
      <PageHeader
        title="CRM"
        subtitle="Quadro dos seus projetos — arraste os cards para mudar o status."
      />

      {isLoading ? (
        <Spinner label="Carregando projetos..." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {COLUMNS.map((col) => {
            const list = byStatus[col.status];
            const isOver = overColumn === col.status;
            return (
              <div
                key={col.status}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (overColumn !== col.status) setOverColumn(col.status);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node))
                    setOverColumn((c) => (c === col.status ? null : c));
                }}
                onDrop={() => moveTo(col.status)}
                className={cn(
                  "flex flex-col rounded-2xl border p-3 transition-colors",
                  isOver
                    ? "border-accent/40 bg-accent/[0.04]"
                    : "border-white/5 bg-white/[0.01]",
                )}
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <span className={cn("text-sm font-semibold", col.accent)}>
                    {col.label}
                  </span>
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-white/5 px-1.5 text-[11px] text-zinc-400">
                    {list.length}
                  </span>
                </div>

                <div className="flex min-h-24 flex-col gap-2">
                  {list.length === 0 ? (
                    <p className="px-1 py-6 text-center text-xs text-zinc-600">
                      {isOver ? "Solte aqui" : "Nenhum projeto"}
                    </p>
                  ) : (
                    list.map((r) => (
                      <KanbanCard
                        key={r.project.id}
                        row={r}
                        onOpen={() =>
                          navigate(`/workspace/projetos/${r.project.id}`)
                        }
                        onDragStart={() => setDraggingId(r.project.id)}
                      />
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-center text-[11px] text-zinc-600">
        {PROJECT_STATUS_LABELS.open} · {PROJECT_STATUS_LABELS.done} ·{" "}
        {PROJECT_STATUS_LABELS.canceled} — arraste entre as colunas para
        atualizar.
      </p>
    </div>
  );
}
