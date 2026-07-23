import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowUpDown,
  CheckCircle2,
  Flag,
  Gauge,
  ListChecks,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Target,
  Trash2,
  X,
} from "lucide-react";
import {
  GOAL_STATUS_LABELS,
  GOAL_STATUSES,
  OBJECTIVE_STATUS_LABELS,
  OBJECTIVE_STATUSES,
  goalProgress,
  isMeasurable,
  objectiveProgress,
  type Goal,
  type GoalStatus,
  type Objective,
  type ObjectiveStatus,
} from "@secondmind/shared";
import {
  PageHeader,
  SectionCard,
  StatCard,
  EmptyState,
  Spinner,
} from "@/components/ui";
import { GoalModal } from "@/components/GoalModal";
import { ObjectiveModal } from "@/components/ObjectiveModal";
import { useGoals, useUpdateGoal, useDeleteGoal } from "@/hooks/useGoals";
import {
  useObjectives,
  useUpdateObjective,
  useDeleteObjective,
} from "@/hooks/useObjectives";
import { deadlineInfo, formatDateBR } from "@/lib/format";
import { cn } from "@/lib/cn";

type Tab = "objectives" | "metas";
type MetaFilter = "all" | GoalStatus;
type ObjFilter = "all" | ObjectiveStatus;
type ObjSort = "recent" | "progress" | "deadline" | "name";

const STATUS_ACCENT: Record<GoalStatus, string> = {
  active: "text-accent",
  done: "text-success",
  paused: "text-zinc-500",
};

const OBJ_SORTS: { value: ObjSort; label: string }[] = [
  { value: "recent", label: "Mais recentes" },
  { value: "progress", label: "Maior progresso" },
  { value: "deadline", label: "Prazo mais próximo" },
  { value: "name", label: "Nome (A–Z)" },
];

const nf = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

/** Passo do +/- proporcional à grandeza do alvo (kg vs R$). */
function stepFor(target: number): number {
  if (target <= 10) return 0.5;
  if (target <= 100) return 1;
  if (target <= 1000) return 10;
  if (target <= 10000) return 100;
  return 1000;
}

function parseNum(v: string): number | null {
  const n = Number(v.replace(",", ".").trim());
  return v.trim() !== "" && Number.isFinite(n) ? n : null;
}

function ProgressRing({
  pct,
  done,
  size = 52,
}: {
  pct: number;
  done?: boolean;
  size?: number;
}) {
  const stroke = 4;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (Math.min(100, Math.max(0, pct)) / 100) * circ;
  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      aria-label={`Progresso ${pct}%`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className="text-white/10"
          stroke="currentColor"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          className={cn(
            "transition-[stroke-dashoffset] duration-500",
            done ? "text-success" : "text-accent",
          )}
          stroke="currentColor"
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-xs font-semibold text-zinc-200">
        {pct}%
      </span>
    </div>
  );
}

function DeadlineChip({ date, done }: { date: string; done?: boolean }) {
  const info = deadlineInfo(date);
  const tone = done
    ? "text-zinc-500"
    : info.overdue
      ? "text-danger"
      : info.soon
        ? "text-warning"
        : "text-zinc-500";
  return (
    <span
      className={cn("flex items-center gap-1", tone)}
      title={formatDateBR(date)}
    >
      <Flag size={11} /> {done ? formatDateBR(date) : info.label}
    </span>
  );
}

function ProgressBar({
  pct,
  done,
  className = "",
}: {
  pct: number;
  done?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn("h-1.5 overflow-hidden rounded-full bg-white/5", className)}
    >
      <div
        className={cn("h-full rounded-full", done ? "bg-success" : "bg-accent")}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/** Stepper inline para editar o valor atual de uma meta mensurável. */
function MetaValueControl({
  goal,
  size = "md",
}: {
  goal: Goal;
  size?: "sm" | "md";
}) {
  const update = useUpdateGoal();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const target = goal.target_value ?? 0;
  const current = goal.current_value ?? 0;
  const unit = goal.unit ? ` ${goal.unit}` : "";
  const step = stepFor(target);
  const btn = size === "sm" ? "h-5 w-5" : "h-6 w-6";

  function commit(value: number) {
    setEditing(false);
    const clamped = Math.max(0, Number(value.toFixed(4)));
    if (clamped !== current)
      update.mutate({ id: goal.id, patch: { current_value: clamped } });
  }

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={() => commit(current - step)}
        disabled={current <= 0 || update.isPending}
        aria-label="Diminuir valor"
        className={cn(
          "grid shrink-0 place-items-center rounded border border-white/10 text-zinc-400 transition hover:bg-white/5 disabled:opacity-40",
          btn,
        )}
      >
        <Minus size={12} />
      </button>

      {editing ? (
        <input
          autoFocus
          type="text"
          inputMode="decimal"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => commit(parseNum(draft) ?? current)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit(parseNum(draft) ?? current);
            } else if (e.key === "Escape") {
              setEditing(false);
            }
          }}
          className="w-16 rounded border border-accent/40 bg-transparent px-1 py-0.5 text-center text-[11px] tabular-nums text-zinc-100 outline-none"
          aria-label="Valor atual"
        />
      ) : (
        <button
          type="button"
          onClick={() => {
            setDraft(String(current));
            setEditing(true);
          }}
          title="Clique para editar o valor atual"
          className="min-w-[3.5rem] text-center text-[11px] tabular-nums text-zinc-300 transition hover:text-white"
        >
          {nf.format(current)} / {nf.format(target)}
          {unit}
        </button>
      )}

      <button
        type="button"
        onClick={() => commit(current + step)}
        disabled={update.isPending}
        aria-label="Aumentar valor"
        className={cn(
          "grid shrink-0 place-items-center rounded border border-white/10 text-zinc-400 transition hover:bg-white/5 disabled:opacity-40",
          btn,
        )}
      >
        <Plus size={12} />
      </button>
    </div>
  );
}

/** Linha compacta de uma meta dentro do card do objetivo. */
function MetaRow({ goal, onEdit }: { goal: Goal; onEdit: () => void }) {
  const update = useUpdateGoal();
  const done = goal.status === "done";
  const pct = goalProgress(goal);
  const measurable = isMeasurable(goal);

  function toggleDone() {
    update.mutate({
      id: goal.id,
      patch: done ? { status: "active" } : { status: "done" },
    });
  }

  return (
    <div className="group flex items-center gap-2.5 py-1.5">
      <button
        onClick={toggleDone}
        aria-label={done ? "Reabrir meta" : "Concluir meta"}
        className={cn(
          "grid h-4 w-4 shrink-0 place-items-center rounded border transition-colors",
          done
            ? "border-success bg-success/20 text-success"
            : "border-white/20 text-transparent hover:border-accent",
        )}
      >
        <CheckCircle2 size={11} strokeWidth={3} />
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={onEdit}
            title="Editar meta"
            className={cn(
              "min-w-0 flex-1 truncate text-left text-sm",
              done ? "text-zinc-500 line-through" : "text-zinc-200",
            )}
          >
            {goal.title}
          </button>
          {measurable && !done ? (
            <MetaValueControl goal={goal} size="sm" />
          ) : (
            <span className="shrink-0 text-[11px] tabular-nums text-zinc-500">
              {pct}%
            </span>
          )}
        </div>
        <ProgressBar pct={pct} done={done} className="mt-1" />
      </div>
    </div>
  );
}

function ObjectiveCard({
  objective,
  goals,
  onEdit,
  onAddMeta,
  onEditMeta,
}: {
  objective: Objective;
  goals: Goal[];
  onEdit: () => void;
  onAddMeta: () => void;
  onEditMeta: (g: Goal) => void;
}) {
  const update = useUpdateObjective();
  const remove = useDeleteObjective();
  const done = objective.status === "done";
  const metas = goals.filter((g) => g.objective_id === objective.id);
  const metasDone = metas.filter((g) => g.status === "done").length;
  const pct = objectiveProgress(objective, goals);

  function toggleDone() {
    update.mutate({
      id: objective.id,
      patch: { status: done ? "active" : "done" },
    });
  }
  function onDelete() {
    if (
      window.confirm(
        "Excluir este objetivo? As metas vinculadas continuam (ficam sem objetivo).",
      )
    )
      remove.mutate(objective.id);
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="card flex flex-col gap-3 p-4"
    >
      <div className="flex items-start gap-3">
        <ProgressRing pct={pct} done={done} />
        <div className="min-w-0 flex-1">
          <p
            className={cn(
              "font-medium text-zinc-100",
              done && "text-zinc-500 line-through",
            )}
          >
            {objective.title}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
            <span className={cn("font-medium", STATUS_ACCENT[objective.status])}>
              {OBJECTIVE_STATUS_LABELS[objective.status]}
            </span>
            {objective.category && (
              <span className="rounded bg-white/5 px-1.5 py-0.5 text-zinc-400">
                {objective.category}
              </span>
            )}
            {objective.target_date && (
              <DeadlineChip date={objective.target_date} done={done} />
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            onClick={toggleDone}
            aria-label={done ? "Reabrir objetivo" : "Marcar como concluído"}
            title={done ? "Reabrir" : "Marcar como concluído"}
            className={cn(
              "rounded-lg p-1.5 transition hover:bg-white/5",
              done ? "text-success" : "text-zinc-500 hover:text-success",
            )}
          >
            {done ? <RotateCcw size={15} /> : <CheckCircle2 size={15} />}
          </button>
          <button
            onClick={onEdit}
            aria-label="Editar objetivo"
            className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/5 hover:text-accent"
          >
            <Pencil size={15} />
          </button>
          <button
            onClick={onDelete}
            aria-label="Excluir objetivo"
            className="rounded-lg p-1.5 text-zinc-600 transition hover:text-danger"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      {objective.description && (
        <p className="line-clamp-2 whitespace-pre-wrap text-xs text-zinc-500">
          {objective.description}
        </p>
      )}

      {/* Metas do objetivo */}
      <div className="border-t border-white/5 pt-2">
        <div className="mb-1 flex items-center justify-between text-[11px] text-zinc-500">
          <span>
            {metas.length} {metas.length === 1 ? "meta" : "metas"}
            {metasDone > 0 &&
              ` · ${metasDone} concluída${metasDone > 1 ? "s" : ""}`}
          </span>
        </div>
        {metas.length === 0 ? (
          <p className="py-1 text-xs text-zinc-600">
            Sem metas ainda — adicione uma para medir o avanço.
          </p>
        ) : (
          <div className="divide-y divide-white/5">
            {metas.map((g) => (
              <MetaRow key={g.id} goal={g} onEdit={() => onEditMeta(g)} />
            ))}
          </div>
        )}
        <button
          onClick={onAddMeta}
          className="mt-1.5 flex items-center gap-1.5 text-xs text-accent transition hover:text-accent-soft"
        >
          <Plus size={13} /> Adicionar meta
        </button>
      </div>
    </motion.div>
  );
}

/** Card completo de uma meta (aba "Metas" e "sem objetivo"). */
function MetaCard({
  goal,
  objective,
  onEdit,
}: {
  goal: Goal;
  objective?: Objective;
  onEdit: () => void;
}) {
  const update = useUpdateGoal();
  const remove = useDeleteGoal();
  const done = goal.status === "done";
  const pct = goalProgress(goal);
  const measurable = isMeasurable(goal);

  function toggleDone() {
    update.mutate({
      id: goal.id,
      patch: done ? { status: "active" } : { status: "done" },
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
            {objective && (
              <span className="flex items-center gap-1 rounded bg-accent/10 px-1.5 py-0.5 text-accent">
                <Target size={10} /> {objective.title}
              </span>
            )}
            {goal.category && (
              <span className="rounded bg-white/5 px-1.5 py-0.5 text-zinc-400">
                {goal.category}
              </span>
            )}
            {goal.target_date && (
              <DeadlineChip date={goal.target_date} done={done} />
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
        <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
          {measurable && !done ? (
            <MetaValueControl goal={goal} />
          ) : (
            <span className="text-zinc-500">Progresso</span>
          )}
          <span className="font-medium text-zinc-300">{pct}%</span>
        </div>
        <ProgressBar pct={pct} done={done} />
      </div>
    </motion.div>
  );
}

export function GoalsPage() {
  const objectivesQ = useObjectives();
  const goalsQ = useGoals();

  const [tab, setTab] = useState<Tab>("objectives");
  const [metaFilter, setMetaFilter] = useState<MetaFilter>("all");

  // Toolbar dos objetivos.
  const [objQuery, setObjQuery] = useState("");
  const [objFilter, setObjFilter] = useState<ObjFilter>("all");
  const [objSort, setObjSort] = useState<ObjSort>("recent");

  const [objModalOpen, setObjModalOpen] = useState(false);
  const [editingObjective, setEditingObjective] = useState<Objective | null>(
    null,
  );

  const [metaModalOpen, setMetaModalOpen] = useState(false);
  const [editingMeta, setEditingMeta] = useState<Goal | null>(null);
  const [presetObjectiveId, setPresetObjectiveId] = useState<string | null>(
    null,
  );

  const objectives = objectivesQ.data ?? [];
  const goals = goalsQ.data ?? [];
  const loading = objectivesQ.isLoading || goalsQ.isLoading;

  const objectiveById = useMemo(
    () => new Map(objectives.map((o) => [o.id, o])),
    [objectives],
  );

  const stats = useMemo(() => {
    const activeObjs = objectives.filter((o) => o.status === "active");
    const avg =
      activeObjs.length > 0
        ? Math.round(
            activeObjs.reduce((s, o) => s + objectiveProgress(o, goals), 0) /
              activeObjs.length,
          )
        : 0;
    return {
      objectives: objectives.length,
      metas: goals.length,
      metasDone: goals.filter((g) => g.status === "done").length,
      avg,
    };
  }, [objectives, goals]);

  const objCounts = useMemo(() => {
    const c = { active: 0, done: 0, paused: 0 } as Record<
      ObjectiveStatus,
      number
    >;
    for (const o of objectives) c[o.status] += 1;
    return c;
  }, [objectives]);

  const metaCounts = useMemo(() => {
    const c = { active: 0, done: 0, paused: 0 } as Record<GoalStatus, number>;
    for (const g of goals) c[g.status] += 1;
    return c;
  }, [goals]);

  // Objetivos: busca + filtro + ordenação.
  const visibleObjectives = useMemo(() => {
    const needle = objQuery.trim().toLowerCase();
    const filtered = objectives.filter((o) => {
      if (objFilter !== "all" && o.status !== objFilter) return false;
      if (needle) {
        const hay =
          `${o.title} ${o.description ?? ""} ${o.category ?? ""}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
    const sorted = [...filtered];
    switch (objSort) {
      case "progress":
        sorted.sort(
          (a, b) =>
            objectiveProgress(b, goals) - objectiveProgress(a, goals),
        );
        break;
      case "deadline":
        sorted.sort((a, b) => {
          const da = a.target_date ?? "9999-12-31";
          const db = b.target_date ?? "9999-12-31";
          return da.localeCompare(db);
        });
        break;
      case "name":
        sorted.sort((a, b) => a.title.localeCompare(b.title));
        break;
      default: // recent — mantém a ordem do banco (created_at desc)
        break;
    }
    return sorted;
  }, [objectives, goals, objQuery, objFilter, objSort]);

  const orphanMetas = useMemo(
    () => goals.filter((g) => !g.objective_id),
    [goals],
  );

  const objFilterActive = objQuery.trim() !== "" || objFilter !== "all";

  const filteredMetas =
    metaFilter === "all" ? goals : goals.filter((g) => g.status === metaFilter);

  function openNewObjective() {
    setEditingObjective(null);
    setObjModalOpen(true);
  }
  function openEditObjective(o: Objective) {
    setEditingObjective(o);
    setObjModalOpen(true);
  }
  function openNewMeta(objectiveId: string | null = null) {
    setEditingMeta(null);
    setPresetObjectiveId(objectiveId);
    setMetaModalOpen(true);
  }
  function openEditMeta(g: Goal) {
    setEditingMeta(g);
    setPresetObjectiveId(null);
    setMetaModalOpen(true);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Metas e objetivos"
        subtitle="Objetivos guiam a direção; metas medem o progresso até lá."
        action={
          <div className="flex gap-2">
            <button className="btn-ghost" onClick={openNewObjective}>
              <Target size={16} /> Novo objetivo
            </button>
            <button className="btn-primary" onClick={() => openNewMeta()}>
              <Plus size={16} /> Nova meta
            </button>
          </div>
        }
      />

      {loading ? (
        <Spinner label="Carregando..." />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Objetivos"
              value={String(stats.objectives)}
              icon={<Target size={18} />}
            />
            <StatCard
              label="Metas"
              value={String(stats.metas)}
              icon={<ListChecks size={18} />}
            />
            <StatCard
              label="Metas concluídas"
              value={String(stats.metasDone)}
              tone="success"
              icon={<CheckCircle2 size={18} />}
            />
            <StatCard
              label="Progresso médio"
              value={`${stats.avg}%`}
              icon={<Gauge size={18} />}
            />
          </div>

          {/* Abas */}
          <div className="flex w-fit rounded-lg border border-white/10 p-0.5 text-sm">
            {(
              [
                ["objectives", "Objetivos", stats.objectives],
                ["metas", "Metas", stats.metas],
              ] as const
            ).map(([value, label, count]) => (
              <button
                key={value}
                type="button"
                onClick={() => setTab(value)}
                className={cn(
                  "rounded-md px-4 py-1.5 transition-colors",
                  tab === value
                    ? "bg-white/10 text-white"
                    : "text-zinc-400 hover:text-zinc-200",
                )}
              >
                {label}
                <span className="ml-1.5 text-xs text-zinc-500">{count}</span>
              </button>
            ))}
          </div>

          {tab === "objectives" ? (
            objectives.length === 0 ? (
              <SectionCard>
                <EmptyState
                  icon={<Target size={26} />}
                  title="Nenhum objetivo ainda"
                  hint="Crie um objetivo (a direção grande) e depois pendure metas mensuráveis nele."
                />
              </SectionCard>
            ) : (
              <div className="space-y-5">
                {/* Toolbar: busca + situação + ordenação */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search
                        size={14}
                        className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500"
                      />
                      <input
                        className="input pl-8"
                        placeholder="Buscar objetivo…"
                        value={objQuery}
                        onChange={(e) => setObjQuery(e.target.value)}
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <ArrowUpDown size={14} className="text-zinc-500" />
                      <select
                        aria-label="Ordenar objetivos"
                        className="input !w-auto !py-1.5 text-xs"
                        value={objSort}
                        onChange={(e) =>
                          setObjSort(e.target.value as ObjSort)
                        }
                      >
                        {OBJ_SORTS.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(["all", ...OBJECTIVE_STATUSES] as ObjFilter[]).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setObjFilter(f)}
                        className={cn(
                          "rounded-lg border px-3 py-1.5 text-xs transition-colors",
                          objFilter === f
                            ? "border-accent/40 bg-accent/10 text-white"
                            : "border-white/10 text-zinc-400 hover:bg-white/5",
                        )}
                      >
                        {f === "all" ? "Todos" : OBJECTIVE_STATUS_LABELS[f]}
                        {f !== "all" && (
                          <span className="ml-1.5 text-zinc-500">
                            {objCounts[f]}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {visibleObjectives.length === 0 ? (
                  <SectionCard>
                    <div className="flex flex-col items-center gap-2 py-8 text-center">
                      <Search size={24} className="text-zinc-600" />
                      <p className="text-sm text-zinc-400">
                        Nenhum objetivo com esses filtros
                      </p>
                      {objFilterActive && (
                        <button
                          onClick={() => {
                            setObjQuery("");
                            setObjFilter("all");
                          }}
                          className="mt-1 inline-flex items-center gap-1 text-xs text-accent hover:text-accent-soft"
                        >
                          <X size={13} /> Limpar filtros
                        </button>
                      )}
                    </div>
                  </SectionCard>
                ) : (
                  <div className="grid gap-4 lg:grid-cols-2">
                    {visibleObjectives.map((o) => (
                      <ObjectiveCard
                        key={o.id}
                        objective={o}
                        goals={goals}
                        onEdit={() => openEditObjective(o)}
                        onAddMeta={() => openNewMeta(o.id)}
                        onEditMeta={openEditMeta}
                      />
                    ))}
                  </div>
                )}

                {/* Metas sem objetivo */}
                {orphanMetas.length > 0 && (
                  <div>
                    <div className="mb-2 flex items-center gap-2 px-1">
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                        Metas sem objetivo
                      </h3>
                      <span className="text-[11px] text-zinc-600">
                        {orphanMetas.length}
                      </span>
                      <span className="h-px flex-1 bg-white/5" />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {orphanMetas.map((g) => (
                        <MetaCard
                          key={g.id}
                          goal={g}
                          onEdit={() => openEditMeta(g)}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )
          ) : goals.length === 0 ? (
            <SectionCard>
              <EmptyState
                icon={<ListChecks size={26} />}
                title="Nenhuma meta ainda"
                hint="Crie uma meta mensurável — com valor atual, alvo e prazo."
              />
            </SectionCard>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                {(["all", ...GOAL_STATUSES] as MetaFilter[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setMetaFilter(f)}
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-xs transition-colors",
                      metaFilter === f
                        ? "border-accent/40 bg-accent/10 text-white"
                        : "border-white/10 text-zinc-400 hover:bg-white/5",
                    )}
                  >
                    {f === "all" ? "Todas" : GOAL_STATUS_LABELS[f]}
                    {f !== "all" && (
                      <span className="ml-1.5 text-zinc-500">
                        {metaCounts[f]}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              {filteredMetas.length === 0 ? (
                <SectionCard>
                  <EmptyState title="Nenhuma meta nesse filtro." />
                </SectionCard>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredMetas.map((g) => (
                    <MetaCard
                      key={g.id}
                      goal={g}
                      objective={
                        g.objective_id
                          ? objectiveById.get(g.objective_id)
                          : undefined
                      }
                      onEdit={() => openEditMeta(g)}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}

      <ObjectiveModal
        open={objModalOpen}
        onClose={() => setObjModalOpen(false)}
        objective={editingObjective}
      />
      <GoalModal
        open={metaModalOpen}
        onClose={() => setMetaModalOpen(false)}
        goal={editingMeta}
        presetObjectiveId={presetObjectiveId}
      />
    </div>
  );
}
