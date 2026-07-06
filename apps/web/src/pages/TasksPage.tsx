import { useMemo, useState } from "react";
import {
  differenceInCalendarDays,
  isPast,
  isToday,
  isTomorrow,
} from "date-fns";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flag,
  ListTodo,
  Plus,
  Search,
  Tag,
  X,
} from "lucide-react";
import type { Task, TaskPriority } from "@secondmind/shared";
import {
  PageHeader,
  SectionCard,
  StatCard,
  Spinner,
  EmptyState,
} from "@/components/ui";
import { TaskItem } from "@/components/TaskItem";
import { TaskModal } from "@/components/TaskModal";
import { useTasks, useToggleTask, useDeleteTask } from "@/hooks/useTasks";
import { useClients } from "@/hooks/useClients";
import { useAllProjects } from "@/hooks/useProjects";
import { formatDuration } from "@/lib/format";
import { cn } from "@/lib/cn";

const GOLD = "#c8a24a";

type StatusFilter = "all" | "todo" | "in_progress";
type GroupBy = "due" | "priority" | "category";

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Tudo" },
  { value: "todo", label: "A fazer" },
  { value: "in_progress", label: "Em andamento" },
];

const GROUP_OPTIONS: { value: GroupBy; label: string; icon: typeof Flag }[] = [
  { value: "due", label: "Prazo", icon: CalendarClock },
  { value: "priority", label: "Prioridade", icon: Flag },
  { value: "category", label: "Categoria", icon: Tag },
];

const PRIORITY_META: Record<
  TaskPriority,
  { label: string; rank: number; dot: string; bar: string }
> = {
  urgent: { label: "Urgente", rank: 0, dot: "bg-danger", bar: "#ef4444" },
  high: { label: "Alta", rank: 1, dot: "bg-warning", bar: "#f59e0b" },
  medium: { label: "Média", rank: 2, dot: "bg-accent", bar: GOLD },
  low: { label: "Baixa", rank: 3, dot: "bg-zinc-500", bar: "#71717a" },
};

const PRIORITY_ORDER: TaskPriority[] = ["urgent", "high", "medium", "low"];

/** Agrupa a task por proximidade do prazo — buckets acionáveis. */
function dueBucket(task: Task): { key: string; label: string; order: number } {
  if (!task.due_date) return { key: "someday", label: "Sem prazo", order: 5 };
  const d = new Date(task.due_date);
  if (!isToday(d) && isPast(d))
    return { key: "overdue", label: "Atrasadas", order: 0 };
  if (isToday(d)) return { key: "today", label: "Hoje", order: 1 };
  if (isTomorrow(d)) return { key: "tomorrow", label: "Amanhã", order: 2 };
  if (differenceInCalendarDays(d, new Date()) <= 7)
    return { key: "week", label: "Próximos 7 dias", order: 3 };
  return { key: "later", label: "Mais tarde", order: 4 };
}

/** Ordena: prioridade primeiro, depois prazo mais próximo (sem prazo por último). */
function compareTasks(a: Task, b: Task): number {
  const pr = PRIORITY_META[a.priority].rank - PRIORITY_META[b.priority].rank;
  if (pr !== 0) return pr;
  const da = a.due_date ? new Date(a.due_date).getTime() : Infinity;
  const db = b.due_date ? new Date(b.due_date).getTime() : Infinity;
  return da - db;
}

interface Group {
  key: string;
  label: string;
  tone?: "danger";
  tasks: Task[];
}

function buildGroups(tasks: Task[], groupBy: GroupBy): Group[] {
  if (groupBy === "priority") {
    return PRIORITY_ORDER.map((p) => ({
      key: p,
      label: PRIORITY_META[p].label,
      tasks: tasks.filter((t) => t.priority === p).sort(compareTasks),
    })).filter((g) => g.tasks.length > 0);
  }

  if (groupBy === "category") {
    const map = new Map<string, Task[]>();
    for (const t of tasks) {
      const key = t.category?.trim() || "Sem categoria";
      const list = map.get(key);
      if (list) list.push(t);
      else map.set(key, [t]);
    }
    return [...map.entries()]
      .sort(([a], [b]) => {
        if (a === "Sem categoria") return 1;
        if (b === "Sem categoria") return -1;
        return a.localeCompare(b);
      })
      .map(([label, ts]) => ({
        key: label,
        label,
        tasks: ts.sort(compareTasks),
      }));
  }

  // groupBy === "due"
  const map = new Map<string, Group & { order: number }>();
  for (const t of tasks) {
    const b = dueBucket(t);
    if (!map.has(b.key)) {
      map.set(b.key, {
        key: b.key,
        label: b.label,
        order: b.order,
        tone: b.key === "overdue" ? "danger" : undefined,
        tasks: [],
      });
    }
    map.get(b.key)!.tasks.push(t);
  }
  return [...map.values()]
    .sort((a, b) => a.order - b.order)
    .map(({ order: _order, ...g }) => ({ ...g, tasks: g.tasks.sort(compareTasks) }));
}

export function TasksPage() {
  const { data: tasks = [], isLoading } = useTasks();
  const { data: clients = [] } = useClients();
  const { data: projects = [] } = useAllProjects();
  const toggleTask = useToggleTask();
  const deleteTask = useDeleteTask();

  // Resolve nomes de cliente/projeto para o badge das tarefas de cliente.
  const clientName = useMemo(
    () => new Map(clients.map((c) => [c.id, c.name])),
    [clients],
  );
  const projectName = useMemo(
    () => new Map(projects.map((p) => [p.id, p.title])),
    [projects],
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);

  const [q, setQ] = useState("");
  const [statusF, setStatusF] = useState<StatusFilter>("all");
  const [priorityF, setPriorityF] = useState<"all" | TaskPriority>("all");
  const [categoryF, setCategoryF] = useState("all");
  const [groupBy, setGroupBy] = useState<GroupBy>("due");

  function openNew() {
    setEditing(null);
    setModalOpen(true);
  }
  function openEdit(t: Task) {
    setEditing(t);
    setModalOpen(true);
  }

  const pending = useMemo(
    () => tasks.filter((t) => t.status !== "done"),
    [tasks],
  );
  const done = useMemo(
    () =>
      tasks
        .filter((t) => t.status === "done")
        .sort(
          (a, b) =>
            new Date(b.completed_at ?? b.updated_at).getTime() -
            new Date(a.completed_at ?? a.updated_at).getTime(),
        ),
    [tasks],
  );

  // Categorias existentes entre as pendentes (para o select de filtro).
  const categories = useMemo(
    () =>
      Array.from(
        new Set(
          pending
            .map((t) => t.category?.trim())
            .filter((c): c is string => !!c),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    [pending],
  );

  // Métricas do topo.
  const stats = useMemo(() => {
    let overdue = 0;
    let today = 0;
    let estMinutes = 0;
    for (const t of pending) {
      if (t.estimated_minutes) estMinutes += t.estimated_minutes;
      if (!t.due_date) continue;
      const d = new Date(t.due_date);
      if (isToday(d)) today += 1;
      else if (isPast(d)) overdue += 1;
    }
    return { overdue, today, estMinutes };
  }, [pending]);

  // Distribuição das pendentes por prioridade (barrinhas laterais).
  const byPriority = useMemo(() => {
    const counts = PRIORITY_ORDER.map((p) => ({
      priority: p,
      count: pending.filter((t) => t.priority === p).length,
    }));
    const max = Math.max(1, ...counts.map((c) => c.count));
    return { counts, max };
  }, [pending]);

  const filterActive =
    q.trim() !== "" ||
    statusF !== "all" ||
    priorityF !== "all" ||
    categoryF !== "all";

  function clearFilters() {
    setQ("");
    setStatusF("all");
    setPriorityF("all");
    setCategoryF("all");
  }

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return pending.filter((t) => {
      if (statusF === "todo" && t.status !== "todo") return false;
      if (statusF === "in_progress" && t.status !== "in_progress") return false;
      if (priorityF !== "all" && t.priority !== priorityF) return false;
      if (categoryF !== "all" && (t.category?.trim() || "") !== categoryF)
        return false;
      if (needle) {
        const hay = `${t.title} ${t.description ?? ""} ${t.category ?? ""}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [pending, q, statusF, priorityF, categoryF]);

  const groups = useMemo(
    () => buildGroups(filtered, groupBy),
    [filtered, groupBy],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tarefas"
        subtitle="Organize o que precisa ser feito, com prioridade, prazo e checklist."
        action={
          <button className="btn-primary" onClick={openNew}>
            <Plus size={16} /> Nova tarefa
          </button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard
          label="Pendentes"
          value={String(pending.length)}
          icon={<ListTodo size={18} />}
        />
        <StatCard
          label="Atrasadas"
          value={String(stats.overdue)}
          tone={stats.overdue > 0 ? "danger" : "default"}
          icon={<AlertTriangle size={18} />}
        />
        <StatCard
          label="Para hoje"
          value={String(stats.today)}
          icon={<CalendarClock size={18} />}
        />
        <StatCard
          label="Concluídas"
          value={String(done.length)}
          tone="success"
          icon={<CheckCircle2 size={18} />}
        />
        <StatCard
          label="Tempo estimado"
          value={stats.estMinutes > 0 ? formatDuration(stats.estMinutes) : "—"}
          icon={<Clock size={18} />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Lista de pendentes com filtros e agrupamento */}
        <div className="lg:col-span-2">
          <SectionCard
            title={`Pendentes · ${filtered.length}`}
            action={
              <div className="flex rounded-lg border border-white/10 p-0.5 text-xs">
                {GROUP_OPTIONS.map(({ value, label, icon: Icon }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setGroupBy(value)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-md px-2.5 py-1 transition-colors",
                      groupBy === value
                        ? "bg-white/10 text-white"
                        : "text-zinc-400 hover:text-zinc-200",
                    )}
                    title={`Agrupar por ${label.toLowerCase()}`}
                  >
                    <Icon size={12} />
                    <span className="hidden sm:inline">{label}</span>
                  </button>
                ))}
              </div>
            }
          >
            {isLoading ? (
              <Spinner />
            ) : pending.length === 0 ? (
              <EmptyState
                icon={<ListTodo size={28} />}
                title="Nenhuma tarefa pendente"
                hint="Clique em 'Nova tarefa' para adicionar e descrever uma."
              />
            ) : (
              <>
                {/* Filtros */}
                <div className="mb-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search
                        size={14}
                        className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500"
                      />
                      <input
                        className="input pl-8"
                        placeholder="Buscar por título, descrição ou categoria…"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                      />
                    </div>
                    {filterActive && (
                      <button
                        onClick={clearFilters}
                        className="btn-ghost shrink-0"
                        title="Limpar filtros"
                      >
                        <X size={14} /> Limpar
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex rounded-lg border border-white/10 p-0.5 text-xs">
                      {STATUS_FILTERS.map(({ value, label }) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setStatusF(value)}
                          className={cn(
                            "rounded-md px-2.5 py-1 transition-colors",
                            statusF === value
                              ? "bg-white/10 text-white"
                              : "text-zinc-400 hover:text-zinc-200",
                          )}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <select
                      aria-label="Prioridade"
                      className="input !w-auto !py-1.5 text-xs"
                      value={priorityF}
                      onChange={(e) =>
                        setPriorityF(e.target.value as "all" | TaskPriority)
                      }
                    >
                      <option value="all">Todas as prioridades</option>
                      {PRIORITY_ORDER.map((p) => (
                        <option key={p} value={p}>
                          {PRIORITY_META[p].label}
                        </option>
                      ))}
                    </select>
                    {categories.length > 0 && (
                      <select
                        aria-label="Categoria"
                        className="input !w-auto !py-1.5 text-xs"
                        value={categoryF}
                        onChange={(e) => setCategoryF(e.target.value)}
                      >
                        <option value="all">Todas as categorias</option>
                        {categories.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    )}
                    <span className="ml-auto text-[11px] text-zinc-600">
                      {filtered.length}{" "}
                      {filtered.length === 1 ? "tarefa" : "tarefas"}
                    </span>
                  </div>
                </div>

                {filtered.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 py-10 text-center">
                    <Search size={26} className="text-zinc-600" />
                    <p className="text-sm text-zinc-400">
                      Nada encontrado com esses filtros
                    </p>
                    <button
                      onClick={clearFilters}
                      className="mt-1 inline-flex items-center gap-1 text-xs text-accent hover:text-accent-soft"
                    >
                      <X size={13} /> Limpar filtros
                    </button>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {groups.map((group) => (
                      <div key={group.key}>
                        <div className="mb-1.5 flex items-center gap-2 px-2">
                          <h3
                            className={cn(
                              "text-xs font-semibold uppercase tracking-wide",
                              group.tone === "danger"
                                ? "text-danger"
                                : "text-zinc-500",
                            )}
                          >
                            {group.label}
                          </h3>
                          <span className="text-[11px] text-zinc-600">
                            {group.tasks.length}
                          </span>
                          <span className="h-px flex-1 bg-white/5" />
                        </div>
                        <div className="flex flex-col">
                          {group.tasks.map((t) => (
                            <TaskItem
                              key={t.id}
                              task={t}
                              onToggle={toggleTask.mutate}
                              onDelete={deleteTask.mutate}
                              onEdit={openEdit}
                              clientName={
                                t.client_id
                                  ? clientName.get(t.client_id)
                                  : null
                              }
                              projectName={
                                t.project_id
                                  ? projectName.get(t.project_id)
                                  : null
                              }
                            />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </SectionCard>
        </div>

        {/* Painel lateral: prioridades + concluídas */}
        <div className="space-y-6">
          <SectionCard title="Por prioridade">
            {pending.length === 0 ? (
              <EmptyState
                icon={<Flag size={24} />}
                title="Nada pendente"
              />
            ) : (
              <ul className="space-y-3">
                {byPriority.counts.map(({ priority, count }) => {
                  const meta = PRIORITY_META[priority];
                  const pct = Math.round((count / byPriority.max) * 100);
                  return (
                    <li key={priority}>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 text-zinc-300">
                          <span
                            className={`h-2 w-2 rounded-full ${meta.dot}`}
                          />
                          {meta.label}
                        </span>
                        <span className="text-zinc-500 tabular-nums">
                          {count}
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-white/5">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${count === 0 ? 0 : Math.max(pct, 6)}%`,
                            background: meta.bar,
                          }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </SectionCard>

          <SectionCard
            title="Concluídas"
            action={
              done.length > 0 ? (
                <span className="flex items-center gap-1.5 text-sm font-semibold text-success">
                  <CheckCircle2 size={15} />
                  {done.length}
                </span>
              ) : undefined
            }
          >
            {done.length === 0 ? (
              <EmptyState
                icon={<CheckCircle2 size={24} />}
                title="Nada concluído ainda"
                hint="Marque uma tarefa como feita para vê-la aqui."
              />
            ) : (
              <div className="flex flex-col opacity-80">
                {done.slice(0, 20).map((t) => (
                  <TaskItem
                    key={t.id}
                    task={t}
                    onToggle={toggleTask.mutate}
                    onDelete={deleteTask.mutate}
                    onEdit={openEdit}
                    clientName={t.client_id ? clientName.get(t.client_id) : null}
                    projectName={
                      t.project_id ? projectName.get(t.project_id) : null
                    }
                  />
                ))}
                {done.length > 20 && (
                  <p className="px-2 pt-2 text-[11px] text-zinc-600">
                    + {done.length - 20} concluídas anteriores
                  </p>
                )}
              </div>
            )}
          </SectionCard>
        </div>
      </div>

      <TaskModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initial={editing}
      />
    </div>
  );
}
