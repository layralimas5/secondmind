import { useMemo, useState, type FormEvent } from "react";
import { format, subDays } from "date-fns";
import {
  CalendarDays,
  Flame,
  Gauge,
  GripVertical,
  HeartPulse,
  ListChecks,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  ROUTINE_PERIOD_LABELS,
  ROUTINE_PERIODS,
  WEEKDAYS,
  isEveryDay,
  isScheduledOn,
  type RoutineItem,
  type RoutinePeriod,
} from "@secondmind/shared";
import {
  PageHeader,
  SectionCard,
  StatCard,
  EmptyState,
  Spinner,
} from "@/components/ui";
import { RoutineItemModal } from "@/components/RoutineItemModal";
import {
  useRoutineItems,
  useRoutineToday,
  useRoutineHistory,
  useToggleRoutine,
  useCreateRoutineItem,
  useDeleteRoutineItem,
  useReorderRoutine,
  useSeedRoutine,
} from "@/hooks/useRoutine";
import { RoutineIcon } from "@/lib/routineIcons";
import { formatFullDate } from "@/lib/format";
import { cn } from "@/lib/cn";

const HISTORY_DAYS = 30;
type ViewMode = "today" | "all";
type History = Map<string, Set<string>>;

const fmtDay = (d: Date) => format(d, "yyyy-MM-dd");

/** Dias seguidos concluídos (hoje ainda pendente não quebra a sequência). */
function itemStreak(item: RoutineItem, history: History, today: Date): number {
  let streak = 0;
  for (let i = 0; i < HISTORY_DAYS; i++) {
    const d = subDays(today, i);
    if (!isScheduledOn(item, d)) continue;
    const done = history.get(fmtDay(d))?.has(item.id) ?? false;
    if (done) streak++;
    else if (i === 0) continue;
    else break;
  }
  return streak;
}

interface DayCell {
  scheduled: boolean;
  done: boolean;
  isToday: boolean;
}

/** Últimos 7 dias (antigo → recente) para as bolinhas de histórico. */
function last7Days(item: RoutineItem, history: History, today: Date): DayCell[] {
  const cells: DayCell[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = subDays(today, i);
    const scheduled = isScheduledOn(item, d);
    cells.push({
      scheduled,
      done: scheduled && (history.get(fmtDay(d))?.has(item.id) ?? false),
      isToday: i === 0,
    });
  }
  return cells;
}

/** Sequência de "dias perfeitos" (todos os hábitos do dia feitos) + constância. */
function overallStats(items: RoutineItem[], history: History, today: Date) {
  let scheduled = 0;
  let done = 0;
  for (let i = 0; i < HISTORY_DAYS; i++) {
    const d = subDays(today, i);
    const set = history.get(fmtDay(d));
    for (const it of items) {
      if (!isScheduledOn(it, d)) continue;
      scheduled++;
      if (set?.has(it.id)) done++;
    }
  }
  const rate = scheduled ? Math.round((done / scheduled) * 100) : 0;

  let streak = 0;
  for (let i = 0; i < HISTORY_DAYS; i++) {
    const d = subDays(today, i);
    const dayItems = items.filter((it) => isScheduledOn(it, d));
    if (dayItems.length === 0) continue;
    const set = history.get(fmtDay(d));
    const allDone = dayItems.every((it) => set?.has(it.id));
    if (allDone) streak++;
    else if (i === 0) continue;
    else break;
  }
  return { rate, streak };
}

function StreakBadge({ streak }: { streak: number }) {
  if (streak <= 0)
    return <span className="text-[11px] text-zinc-600">—</span>;
  return (
    <span
      className="flex items-center gap-0.5 text-[11px] font-medium text-warning"
      title={`${streak} dias seguidos`}
    >
      <Flame size={12} /> {streak}
    </span>
  );
}

function HabitDots({ cells }: { cells: DayCell[] }) {
  return (
    <div className="flex items-center gap-1" aria-hidden>
      {cells.map((c, i) => (
        <span
          key={i}
          className={cn(
            "h-2 w-2 rounded-full",
            !c.scheduled
              ? "bg-white/5"
              : c.done
                ? "bg-accent"
                : "border border-white/20",
            c.isToday && "ring-1 ring-accent/50 ring-offset-1 ring-offset-transparent",
          )}
        />
      ))}
    </div>
  );
}

/** Mini indicador dos dias da semana ativos (para a visão "Todos"). */
function WeekdayHint({ item }: { item: RoutineItem }) {
  if (isEveryDay(item))
    return <span className="text-[11px] text-zinc-500">Todo dia</span>;
  return (
    <div className="flex gap-0.5">
      {WEEKDAYS.map((d) => (
        <span
          key={d.value}
          className={cn(
            "grid h-4 w-4 place-items-center rounded text-[9px] font-medium",
            item.days_of_week.includes(d.value)
              ? "bg-accent/15 text-accent"
              : "text-zinc-700",
          )}
        >
          {d.short}
        </span>
      ))}
    </div>
  );
}

export function RotinaPage() {
  const itemsQ = useRoutineItems();
  const todayQ = useRoutineToday();
  const historyQ = useRoutineHistory(HISTORY_DAYS);
  const toggle = useToggleRoutine();
  const create = useCreateRoutineItem();
  const remove = useDeleteRoutineItem();
  const reorder = useReorderRoutine();
  const seed = useSeedRoutine();

  const [view, setView] = useState<ViewMode>("today");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RoutineItem | null>(null);
  const [quickTitle, setQuickTitle] = useState("");
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const items = itemsQ.data ?? [];
  const doneSet = todayQ.data ?? new Set<string>();
  const history = historyQ.data ?? (new Map() as History);
  const today = new Date();

  const todayItems = useMemo(
    () => items.filter((it) => isScheduledOn(it, today)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items],
  );
  const doneCount = todayItems.filter((it) => doneSet.has(it.id)).length;
  const pct = todayItems.length
    ? Math.round((doneCount / todayItems.length) * 100)
    : 0;

  const stats = useMemo(
    () => overallStats(items, history, today),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, history],
  );

  // Agrupa por período mantendo a ordem do dia.
  function groupByPeriod(list: RoutineItem[]) {
    return ROUTINE_PERIODS.map((period) => ({
      period,
      items: list.filter((it) => it.period === period),
    })).filter((g) => g.items.length > 0);
  }

  function openNew() {
    setEditing(null);
    setModalOpen(true);
  }
  function openEdit(item: RoutineItem) {
    setEditing(item);
    setModalOpen(true);
  }

  async function quickAdd(e: FormEvent) {
    e.preventDefault();
    const title = quickTitle.trim();
    if (!title) return;
    setQuickTitle("");
    await create.mutateAsync({ title, sort: items.length });
  }

  // Reordena dentro de um período (visão "Todos") e persiste a ordem global.
  function handleDrop(period: RoutinePeriod, overId: string) {
    const dragId = draggingId;
    setDraggingId(null);
    if (!dragId || dragId === overId) return;
    const groupIds = items
      .filter((it) => it.period === period)
      .map((it) => it.id);
    if (!groupIds.includes(dragId) || !groupIds.includes(overId)) return;
    const from = groupIds.indexOf(dragId);
    const to = groupIds.indexOf(overId);
    groupIds.splice(from, 1);
    groupIds.splice(to, 0, dragId);
    const fullOrder = ROUTINE_PERIODS.flatMap((p) =>
      p === period
        ? groupIds
        : items.filter((it) => it.period === p).map((it) => it.id),
    );
    reorder.mutate(fullOrder);
  }

  const loading = itemsQ.isLoading || historyQ.isLoading;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rotina"
        subtitle="Seus hábitos diários — com sequências, histórico e horários."
        action={
          items.length > 0 ? (
            <button className="btn-primary" onClick={openNew}>
              <Plus size={16} /> Novo hábito
            </button>
          ) : undefined
        }
      />

      {loading ? (
        <Spinner label="Carregando rotina..." />
      ) : items.length === 0 ? (
        <SectionCard>
          <EmptyState
            icon={<HeartPulse size={26} />}
            title="Monte sua rotina"
            hint="Comece pela rotina sugerida ou adicione seus próprios hábitos."
          />
          <div className="flex justify-center gap-2">
            <button
              className="btn-primary"
              onClick={() => seed.mutate()}
              disabled={seed.isPending}
            >
              <Sparkles size={16} />
              {seed.isPending ? "Criando..." : "Criar rotina inicial"}
            </button>
            <button className="btn-ghost" onClick={openNew}>
              <Plus size={16} /> Criar do zero
            </button>
          </div>
        </SectionCard>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Concluído hoje"
              value={`${pct}%`}
              tone={pct === 100 ? "success" : "default"}
              icon={<ListChecks size={18} />}
            />
            <StatCard
              label="Sequência"
              value={
                stats.streak > 0
                  ? `${stats.streak} ${stats.streak === 1 ? "dia" : "dias"}`
                  : "—"
              }
              icon={<Flame size={18} />}
            />
            <StatCard
              label="Constância (30d)"
              value={`${stats.rate}%`}
              icon={<Gauge size={18} />}
            />
            <StatCard
              label="Hábitos"
              value={String(items.length)}
              icon={<CalendarDays size={18} />}
            />
          </div>

          <SectionCard
            title={view === "today" ? "Hoje" : "Todos os hábitos"}
            action={
              <div className="flex items-center gap-3">
                {view === "today" && (
                  <span className="hidden text-xs text-zinc-500 sm:inline">
                    {doneCount}/{todayItems.length}
                  </span>
                )}
                <div className="flex rounded-lg border border-white/10 p-0.5 text-xs">
                  {(
                    [
                      ["today", "Hoje"],
                      ["all", "Todos"],
                    ] as const
                  ).map(([v, label]) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setView(v)}
                      className={cn(
                        "rounded-md px-2.5 py-1 transition-colors",
                        view === v
                          ? "bg-white/10 text-white"
                          : "text-zinc-400 hover:text-zinc-200",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            }
          >
            {view === "today" ? (
              <>
                <p className="mb-1 text-xs capitalize text-zinc-500">
                  {formatFullDate()}
                </p>
                <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-white/5">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all",
                      pct === 100 ? "bg-success" : "bg-accent",
                    )}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {todayItems.length === 0 ? (
                  <p className="py-6 text-center text-sm text-zinc-500">
                    Nenhum hábito programado para hoje. Aproveite! ✨
                  </p>
                ) : (
                  <div className="space-y-5">
                    {groupByPeriod(todayItems).map((group) => (
                      <div key={group.period}>
                        <div className="mb-1 flex items-center gap-2 px-1">
                          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                            {ROUTINE_PERIOD_LABELS[group.period]}
                          </h3>
                          <span className="h-px flex-1 bg-white/5" />
                        </div>
                        {group.items.map((item) => {
                          const isDone = doneSet.has(item.id);
                          return (
                            <div
                              key={item.id}
                              className="group flex items-center gap-3 rounded-lg px-1.5 py-2 hover:bg-white/[0.02]"
                            >
                              <button
                                onClick={() =>
                                  toggle.mutate({
                                    itemId: item.id,
                                    done: !isDone,
                                  })
                                }
                                disabled={toggle.isPending}
                                aria-label={isDone ? "Desmarcar" : "Concluir"}
                                className={cn(
                                  "grid h-5 w-5 shrink-0 place-items-center rounded-md border transition-colors",
                                  isDone
                                    ? "border-accent bg-accent/20 text-accent"
                                    : "border-white/15 text-transparent hover:border-accent",
                                )}
                              >
                                <RoutineIcon name={item.icon} size={12} />
                              </button>
                              <RoutineIcon
                                name={item.icon}
                                size={15}
                                className="shrink-0 text-zinc-500"
                              />
                              <span
                                className={cn(
                                  "flex-1 truncate text-sm",
                                  isDone
                                    ? "text-zinc-500 line-through"
                                    : "text-zinc-200",
                                )}
                              >
                                {item.title}
                              </span>
                              <StreakBadge
                                streak={itemStreak(item, history, today)}
                              />
                              <div className="hidden sm:block">
                                <HabitDots
                                  cells={last7Days(item, history, today)}
                                />
                              </div>
                              <button
                                onClick={() => openEdit(item)}
                                aria-label={`Editar ${item.title}`}
                                className="shrink-0 rounded-lg p-1.5 text-zinc-600 opacity-0 transition hover:text-accent group-hover:opacity-100"
                              >
                                <Pencil size={14} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              // Visão "Todos" — gerenciar: reordenar, editar, excluir.
              <div className="space-y-5">
                {groupByPeriod(items).map((group) => (
                  <div key={group.period}>
                    <div className="mb-1 flex items-center gap-2 px-1">
                      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                        {ROUTINE_PERIOD_LABELS[group.period]}
                      </h3>
                      <span className="text-[11px] text-zinc-600">
                        {group.items.length}
                      </span>
                      <span className="h-px flex-1 bg-white/5" />
                    </div>
                    {group.items.map((item) => (
                      <div
                        key={item.id}
                        draggable
                        onDragStart={() => setDraggingId(item.id)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => handleDrop(group.period, item.id)}
                        onDragEnd={() => setDraggingId(null)}
                        className={cn(
                          "group flex items-center gap-2.5 rounded-lg px-1.5 py-2 transition-colors hover:bg-white/[0.02]",
                          draggingId === item.id && "opacity-50",
                        )}
                      >
                        <span
                          className="shrink-0 cursor-grab text-zinc-600 active:cursor-grabbing"
                          title="Arraste para reordenar"
                          aria-hidden
                        >
                          <GripVertical size={15} />
                        </span>
                        <RoutineIcon
                          name={item.icon}
                          size={16}
                          className="shrink-0 text-zinc-400"
                        />
                        <span className="min-w-0 flex-1 truncate text-sm text-zinc-200">
                          {item.title}
                        </span>
                        <StreakBadge
                          streak={itemStreak(item, history, today)}
                        />
                        <div className="hidden md:block">
                          <WeekdayHint item={item} />
                        </div>
                        <button
                          onClick={() => openEdit(item)}
                          aria-label={`Editar ${item.title}`}
                          className="shrink-0 rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/5 hover:text-accent"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => {
                            if (window.confirm(`Excluir "${item.title}"?`))
                              remove.mutate(item.id);
                          }}
                          aria-label={`Excluir ${item.title}`}
                          className="shrink-0 rounded-lg p-1.5 text-zinc-600 transition hover:text-danger"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                ))}

                <form
                  onSubmit={quickAdd}
                  className="flex gap-2 border-t border-white/5 pt-4"
                >
                  <input
                    className="input"
                    placeholder="Adicionar hábito rápido (qualquer hora, todo dia)…"
                    value={quickTitle}
                    onChange={(e) => setQuickTitle(e.target.value)}
                    maxLength={120}
                  />
                  <button
                    type="submit"
                    className="btn-primary shrink-0 !px-3"
                    disabled={create.isPending || !quickTitle.trim()}
                    aria-label="Adicionar hábito"
                  >
                    <Plus size={18} />
                  </button>
                </form>
              </div>
            )}
          </SectionCard>
        </>
      )}

      <RoutineItemModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        item={editing}
        nextSort={items.length}
      />
    </div>
  );
}
