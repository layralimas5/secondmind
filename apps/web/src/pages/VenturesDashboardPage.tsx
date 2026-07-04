import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { FolderKanban, Hammer, Plus, Rocket, Gauge } from "lucide-react";
import {
  VENTURE_KIND_LABELS,
  VENTURE_STAGE_LABELS,
  VENTURE_STAGES,
  ventureProgress,
  type Venture,
  type VentureMilestone,
  type VentureStage,
} from "@secondmind/shared";
import { PageHeader, SectionCard, EmptyState, Spinner, StatCard } from "@/components/ui";
import { VentureModal } from "@/components/VentureModal";
import { useVentures, useAllMilestones } from "@/hooks/useVentures";
import { STAGE_ACCENT, PRIORITY_DOT } from "@/lib/venture-ui";
import { cn } from "@/lib/cn";

interface VentureRow {
  venture: Venture;
  done: number;
  total: number;
  pct: number;
}

function VentureCard({
  row,
  onOpen,
}: {
  row: VentureRow;
  onOpen: () => void;
}) {
  const { venture: v } = row;
  return (
    <motion.button
      layout
      onClick={onOpen}
      className="card group flex flex-col gap-3 p-4 text-left transition-colors hover:border-white/15"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-zinc-100">{v.name}</p>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            {VENTURE_KIND_LABELS[v.kind]}
          </p>
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full bg-white/5 px-2 py-0.5 text-[10px]",
            STAGE_ACCENT[v.stage],
          )}
        >
          {VENTURE_STAGE_LABELS[v.stage]}
        </span>
      </div>

      <div className="mt-auto">
        <div className="mb-1 flex items-center justify-between text-[11px] text-zinc-500">
          <span className="flex items-center gap-1.5">
            <span className={cn("h-2 w-2 rounded-full", PRIORITY_DOT[v.priority])} />
            {row.total > 0 ? `${row.done}/${row.total} etapas` : "sem etapas"}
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
    </motion.button>
  );
}

export function VenturesDashboardPage() {
  const ventures = useVentures();
  const milestones = useAllMilestones();
  const navigate = useNavigate();
  const [modalOpen, setModalOpen] = useState(false);

  const { rows, byStage, stageProgress, avgProgress } = useMemo(() => {
    const byVenture = new Map<string, VentureMilestone[]>();
    for (const m of milestones.data ?? []) {
      const l = byVenture.get(m.venture_id) ?? [];
      l.push(m);
      byVenture.set(m.venture_id, l);
    }
    const rows: VentureRow[] = (ventures.data ?? []).map((venture) => {
      const { done, total, pct } = ventureProgress(
        byVenture.get(venture.id) ?? [],
      );
      return { venture, done, total, pct };
    });
    const counts = Object.fromEntries(
      VENTURE_STAGES.map((s) => [s, 0]),
    ) as Record<VentureStage, number>;
    const sumPct = Object.fromEntries(
      VENTURE_STAGES.map((s) => [s, 0]),
    ) as Record<VentureStage, number>;
    for (const r of rows) {
      counts[r.venture.stage] += 1;
      sumPct[r.venture.stage] += r.pct;
    }
    const stageProgress = Object.fromEntries(
      VENTURE_STAGES.map((s) => [
        s,
        counts[s] > 0 ? Math.round(sumPct[s] / counts[s]) : 0,
      ]),
    ) as Record<VentureStage, number>;
    const active = rows.filter((r) => r.venture.stage !== "paused");
    const avg =
      active.length > 0
        ? Math.round(active.reduce((s, r) => s + r.pct, 0) / active.length)
        : 0;
    return { rows, byStage: counts, stageProgress, avgProgress: avg };
  }, [ventures.data, milestones.data]);

  const total = rows.length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projetos"
        subtitle="Tudo que você está construindo, em um só lugar."
        action={
          <button className="btn-primary" onClick={() => setModalOpen(true)}>
            <Plus size={16} /> Novo projeto
          </button>
        }
      />

      {ventures.isLoading ? (
        <Spinner label="Carregando projetos..." />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Projetos"
              value={String(total)}
              icon={<FolderKanban size={18} />}
            />
            <StatCard
              label="No ar"
              value={String(byStage.live)}
              tone="success"
              icon={<Rocket size={18} />}
            />
            <StatCard
              label="Em desenvolvimento"
              value={String(byStage.building)}
              icon={<Hammer size={18} />}
            />
            <StatCard
              label="Progresso médio"
              value={`${avgProgress}%`}
              icon={<Gauge size={18} />}
            />
          </div>

          <SectionCard title="Por estágio">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
              {VENTURE_STAGES.map((s) => (
                <div
                  key={s}
                  className="rounded-xl border border-white/5 bg-white/[0.02] p-3"
                >
                  <div className="flex items-baseline justify-between">
                    <p className={cn("text-2xl font-semibold", STAGE_ACCENT[s])}>
                      {byStage[s]}
                    </p>
                    {byStage[s] > 0 && (
                      <span className="text-[11px] text-zinc-500">
                        {stageProgress[s]}%
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    {VENTURE_STAGE_LABELS[s]}
                  </p>
                  {byStage[s] > 0 && (
                    <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/5">
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{ width: `${stageProgress[s]}%` }}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </SectionCard>

          {total === 0 ? (
            <SectionCard title="Seus projetos">
              <EmptyState
                icon={<FolderKanban size={26} />}
                title="Nenhum projeto ainda"
                hint="Crie o primeiro projeto para começar a acompanhar o andamento."
              />
            </SectionCard>
          ) : (
            <SectionCard title="Seus projetos">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {rows.map((r) => (
                  <VentureCard
                    key={r.venture.id}
                    row={r}
                    onOpen={() => navigate(`/projetos/${r.venture.id}`)}
                  />
                ))}
              </div>
            </SectionCard>
          )}
        </>
      )}

      <VentureModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        venture={null}
      />
    </div>
  );
}
