import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { GripVertical, ListChecks, Plus, Rocket } from "lucide-react";
import {
  VENTURE_KIND_LABELS,
  VENTURE_STAGE_LABELS,
  VENTURE_STAGES,
  ventureProgress,
  type Venture,
  type VentureMilestone,
  type VentureStage,
} from "@secondmind/shared";
import { PageHeader, Spinner } from "@/components/ui";
import { VentureModal } from "@/components/VentureModal";
import {
  useVentures,
  useAllMilestones,
  useUpdateVentureStage,
} from "@/hooks/useVentures";
import { STAGE_ACCENT, PRIORITY_DOT } from "@/lib/venture-ui";
import { cn } from "@/lib/cn";

interface VentureRow {
  venture: Venture;
  done: number;
  total: number;
  pct: number;
}

function KanbanCard({
  row,
  onOpen,
  onDragStart,
}: {
  row: VentureRow;
  onOpen: () => void;
  onDragStart: () => void;
}) {
  const { venture: v } = row;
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
          <div className="flex items-start justify-between gap-2">
            <p className="truncate text-sm font-medium text-zinc-100">
              {v.name}
            </p>
            <span
              className={cn(
                "mt-1 h-2 w-2 shrink-0 rounded-full",
                PRIORITY_DOT[v.priority],
              )}
              title={`Prioridade ${v.priority}`}
            />
          </div>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            {VENTURE_KIND_LABELS[v.kind]}
          </p>

          {v.tech_stack.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {v.tech_stack.slice(0, 4).map((t) => (
                <span
                  key={t}
                  className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-zinc-400"
                >
                  {t}
                </span>
              ))}
              {v.tech_stack.length > 4 && (
                <span className="px-1 py-0.5 text-[10px] text-zinc-600">
                  +{v.tech_stack.length - 4}
                </span>
              )}
            </div>
          )}

          {row.total > 0 && (
            <div className="mt-2.5">
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="flex items-center gap-1 text-zinc-500">
                  <ListChecks size={11} /> {row.done}/{row.total}
                </span>
                <span className="font-medium text-zinc-400">{row.pct}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/5">
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${row.pct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export function VenturesKanbanPage() {
  const ventures = useVentures();
  const milestones = useAllMilestones();
  const updateStage = useUpdateVentureStage();
  const navigate = useNavigate();

  const [modalOpen, setModalOpen] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<VentureStage | null>(null);

  const rows = useMemo<VentureRow[]>(() => {
    const byVenture = new Map<string, VentureMilestone[]>();
    for (const m of milestones.data ?? []) {
      const list = byVenture.get(m.venture_id) ?? [];
      list.push(m);
      byVenture.set(m.venture_id, list);
    }
    return (ventures.data ?? []).map((venture) => {
      const { done, total, pct } = ventureProgress(
        byVenture.get(venture.id) ?? [],
      );
      return { venture, done, total, pct };
    });
  }, [ventures.data, milestones.data]);

  const byStage = useMemo(() => {
    const map = Object.fromEntries(
      VENTURE_STAGES.map((s) => [s, [] as VentureRow[]]),
    ) as Record<VentureStage, VentureRow[]>;
    for (const r of rows) map[r.venture.stage].push(r);
    return map;
  }, [rows]);

  function moveTo(stage: VentureStage) {
    setOverStage(null);
    const id = draggingId;
    setDraggingId(null);
    if (!id) return;
    const row = rows.find((r) => r.venture.id === id);
    if (!row || row.venture.stage === stage) return;
    updateStage.mutate({ id, stage });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kanban de projetos"
        subtitle="Arraste os cards para mudar o estágio de cada projeto."
        action={
          <button className="btn-primary" onClick={() => setModalOpen(true)}>
            <Plus size={16} /> Novo projeto
          </button>
        }
      />

      {ventures.isLoading ? (
        <Spinner label="Carregando projetos..." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {VENTURE_STAGES.map((stage) => {
            const list = byStage[stage];
            const isOver = overStage === stage;
            return (
              <div
                key={stage}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (overStage !== stage) setOverStage(stage);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node))
                    setOverStage((s) => (s === stage ? null : s));
                }}
                onDrop={() => moveTo(stage)}
                className={cn(
                  "flex flex-col rounded-2xl border p-3 transition-colors",
                  isOver
                    ? "border-accent/40 bg-accent/[0.04]"
                    : "border-white/5 bg-white/[0.01]",
                )}
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <span
                    className={cn(
                      "text-sm font-semibold",
                      STAGE_ACCENT[stage],
                    )}
                  >
                    {VENTURE_STAGE_LABELS[stage]}
                  </span>
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-white/5 px-1.5 text-[11px] text-zinc-400">
                    {list.length}
                  </span>
                </div>

                <div className="flex min-h-24 flex-col gap-2">
                  {list.length === 0 ? (
                    <p className="px-1 py-6 text-center text-xs text-zinc-600">
                      {isOver ? "Solte aqui" : "Vazio"}
                    </p>
                  ) : (
                    list.map((r) => (
                      <KanbanCard
                        key={r.venture.id}
                        row={r}
                        onOpen={() => navigate(`/projetos/${r.venture.id}`)}
                        onDragStart={() => setDraggingId(r.venture.id)}
                      />
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!ventures.isLoading && rows.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <Rocket size={26} className="text-zinc-600" />
          <p className="text-sm text-zinc-400">
            Nenhum projeto ainda. Crie o primeiro e comece a acompanhar.
          </p>
        </div>
      )}

      <VentureModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        venture={null}
      />
    </div>
  );
}
