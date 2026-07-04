import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  Flag,
  Gauge,
  ListChecks,
  Pencil,
  Plus,
  RotateCcw,
  Target,
  Trash2,
} from "lucide-react";
import {
  GOAL_STATUS_LABELS,
  GOAL_STATUSES,
  type Goal,
  type GoalStatus,
} from "@secondmind/shared";
import {
  PageHeader,
  SectionCard,
  StatCard,
  EmptyState,
  Spinner,
} from "@/components/ui";
import { GoalModal } from "@/components/GoalModal";
import { useGoals, useUpdateGoal, useDeleteGoal } from "@/hooks/useGoals";
import { formatDateBR } from "@/lib/format";
import { cn } from "@/lib/cn";

const STATUS_ACCENT: Record<GoalStatus, string> = {
  active: "text-accent",
  done: "text-success",
  paused: "text-zinc-500",
};

type Filter = "all" | GoalStatus;

function GoalCard({
  goal,
  onEdit,
}: {
  goal: Goal;
  onEdit: () => void;
}) {
  const update = useUpdateGoal();
  const remove = useDeleteGoal();
  const done = goal.status === "done";
  const pct = done ? 100 : goal.progress;

  function toggleDone() {
    update.mutate({
      id: goal.id,
      patch: done
        ? { status: "active" }
        : { status: "done", progress: 100 },
    });
  }

  function onDelete() {
    if (window.confirm("Excluir esta meta?")) remove.mutate(goal.id);
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="card flex flex-col gap-3 p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p
            className={cn(
              "font-medium text-zinc-100",
              done && "text-zinc-500 line-through",
            )}
          >
            {goal.title}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
            <span className={cn("font-medium", STATUS_ACCENT[goal.status])}>
              {GOAL_STATUS_LABELS[goal.status]}
            </span>
            {goal.category && (
              <span className="rounded bg-white/5 px-1.5 py-0.5 text-zinc-400">
                {goal.category}
              </span>
            )}
            {goal.target_date && (
              <span className="flex items-center gap-1">
                <Flag size={11} /> {formatDateBR(goal.target_date)}
              </span>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            onClick={toggleDone}
            aria-label={done ? "Reabrir meta" : "Marcar como concluída"}
            title={done ? "Reabrir" : "Marcar como concluída"}
            className={cn(
              "rounded-lg p-1.5 transition hover:bg-white/5",
              done ? "text-success" : "text-zinc-500 hover:text-success",
            )}
          >
            {done ? <RotateCcw size={15} /> : <CheckCircle2 size={15} />}
          </button>
          <button
            onClick={onEdit}
            aria-label="Editar meta"
            className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/5 hover:text-accent"
          >
            <Pencil size={15} />
          </button>
          <button
            onClick={onDelete}
            aria-label="Excluir meta"
            className="rounded-lg p-1.5 text-zinc-600 transition hover:text-danger"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      {goal.description && (
        <p className="line-clamp-2 whitespace-pre-wrap text-xs text-zinc-500">
          {goal.description}
        </p>
      )}

      <div className="mt-auto">
        <div className="mb-1 flex items-center justify-between text-[11px]">
          <span className="text-zinc-500">Progresso</span>
          <span className="font-medium text-zinc-300">{pct}%</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-white/5">
          <div
            className={cn(
              "h-full rounded-full",
              done ? "bg-success" : "bg-accent",
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </motion.div>
  );
}

export function GoalsPage() {
  const goals = useGoals();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [filter, setFilter] = useState<Filter>("all");

  const list = goals.data ?? [];

  const stats = useMemo(() => {
    const counts = { active: 0, done: 0, paused: 0 } as Record<
      GoalStatus,
      number
    >;
    for (const g of list) counts[g.status] += 1;
    const active = list.filter((g) => g.status === "active");
    const avg =
      active.length > 0
        ? Math.round(active.reduce((s, g) => s + g.progress, 0) / active.length)
        : 0;
    return { counts, avg };
  }, [list]);

  const filtered = filter === "all" ? list : list.filter((g) => g.status === filter);

  function openNew() {
    setEditing(null);
    setModalOpen(true);
  }
  function openEdit(g: Goal) {
    setEditing(g);
    setModalOpen(true);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Metas"
        subtitle="Seus objetivos, com progresso e prazo."
        action={
          <button className="btn-primary" onClick={openNew}>
            <Plus size={16} /> Nova meta
          </button>
        }
      />

      {goals.isLoading ? (
        <Spinner label="Carregando metas..." />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Metas"
              value={String(list.length)}
              icon={<Target size={18} />}
            />
            <StatCard
              label="Em andamento"
              value={String(stats.counts.active)}
              icon={<ListChecks size={18} />}
            />
            <StatCard
              label="Concluídas"
              value={String(stats.counts.done)}
              tone="success"
              icon={<CheckCircle2 size={18} />}
            />
            <StatCard
              label="Progresso médio"
              value={`${stats.avg}%`}
              icon={<Gauge size={18} />}
            />
          </div>

          {list.length === 0 ? (
            <SectionCard>
              <EmptyState
                icon={<Target size={26} />}
                title="Nenhuma meta ainda"
                hint="Crie sua primeira meta e acompanhe o progresso até o prazo."
              />
            </SectionCard>
          ) : (
            <>
              {/* Filtro por situação */}
              <div className="flex flex-wrap gap-2">
                {(["all", ...GOAL_STATUSES] as Filter[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilter(f)}
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-xs transition-colors",
                      filter === f
                        ? "border-accent/40 bg-accent/10 text-white"
                        : "border-white/10 text-zinc-400 hover:bg-white/5",
                    )}
                  >
                    {f === "all" ? "Todas" : GOAL_STATUS_LABELS[f]}
                    {f !== "all" && (
                      <span className="ml-1.5 text-zinc-500">
                        {stats.counts[f]}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              {filtered.length === 0 ? (
                <SectionCard>
                  <EmptyState title="Nenhuma meta nesse filtro." />
                </SectionCard>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filtered.map((g) => (
                    <GoalCard key={g.id} goal={g} onEdit={() => openEdit(g)} />
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}

      <GoalModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        goal={editing}
      />
    </div>
  );
}
