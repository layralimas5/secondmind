import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ExternalLink,
  Flag,
  Github,
  GripVertical,
  Link2,
  ListChecks,
  Pencil,
  Plus,
  Rocket,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import {
  VENTURE_KIND_LABELS,
  VENTURE_PRIORITY_LABELS,
  VENTURE_STAGE_LABELS,
  VENTURE_STAGES,
  ventureProgress,
  type VentureMilestone,
  type VentureStage,
} from "@secondmind/shared";
import { SectionCard, EmptyState, Spinner } from "@/components/ui";
import { ProgressRing } from "@/components/charts/ProgressRing";
import { VentureModal } from "@/components/VentureModal";
import {
  useVenture,
  useMilestones,
  useDeleteVenture,
  useUpdateVentureStage,
  useAddMilestone,
  useToggleMilestone,
  useUpdateMilestone,
  useDeleteMilestone,
  useReorderMilestones,
} from "@/hooks/useVentures";
import {
  STAGE_ACCENT,
  PRIORITY_DOT,
  PRIORITY_TEXT,
  describeVentureError,
} from "@/lib/venture-ui";
import { formatDateBR } from "@/lib/format";
import { cn } from "@/lib/cn";

function MilestoneRow({
  milestone,
  ventureId,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  isDropTarget,
}: {
  milestone: VentureMilestone;
  ventureId: string;
  onDragStart: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: () => void;
  onDragEnd: () => void;
  isDropTarget: boolean;
}) {
  const toggle = useToggleMilestone(ventureId);
  const rename = useUpdateMilestone(ventureId);
  const remove = useDeleteMilestone(ventureId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(milestone.title);

  function startEdit() {
    setDraft(milestone.title);
    setEditing(true);
  }

  function cancelEdit() {
    setEditing(false);
    setDraft(milestone.title);
  }

  function saveEdit() {
    const title = draft.trim();
    if (!title || title === milestone.title) return cancelEdit();
    rename.mutate(
      { id: milestone.id, title },
      { onSuccess: () => setEditing(false) },
    );
  }

  const error = toggle.error ?? rename.error ?? remove.error;

  return (
    <div
      onDragOver={onDragOver}
      onDrop={onDrop}
      className={cn(
        "group py-2.5",
        isDropTarget && "border-t-2 border-accent",
      )}
    >
      <div className="flex items-center gap-2">
        {!editing && (
          <span
            draggable
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            aria-label="Arrastar para reordenar"
            className="shrink-0 cursor-grab text-zinc-700 opacity-0 transition group-hover:opacity-100 active:cursor-grabbing"
          >
            <GripVertical size={14} />
          </span>
        )}
        <button
          onClick={() => toggle.mutate(milestone)}
          disabled={toggle.isPending || editing}
          aria-label={milestone.done ? "Desmarcar" : "Concluir"}
          className={cn(
            "grid h-5 w-5 shrink-0 place-items-center rounded-md border transition-colors",
            milestone.done
              ? "border-success bg-success/20 text-success"
              : "border-white/15 text-transparent hover:border-accent",
          )}
        >
          <Check size={13} />
        </button>

        {editing ? (
          <>
            <input
              autoFocus
              className="input flex-1 !py-1"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  saveEdit();
                } else if (e.key === "Escape") {
                  cancelEdit();
                }
              }}
            />
            <button
              onClick={saveEdit}
              disabled={rename.isPending}
              aria-label="Salvar etapa"
              className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/5 hover:text-success"
            >
              <Check size={15} />
            </button>
            <button
              onClick={cancelEdit}
              aria-label="Cancelar edição"
              className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/5 hover:text-zinc-200"
            >
              <X size={15} />
            </button>
          </>
        ) : (
          <>
            <button
              onDoubleClick={startEdit}
              onClick={() => toggle.mutate(milestone)}
              className={cn(
                "min-w-0 flex-1 truncate text-left text-sm",
                milestone.done ? "text-zinc-500 line-through" : "text-zinc-200",
              )}
              title="Clique para concluir · duplo-clique para renomear"
            >
              {milestone.title}
            </button>
            <button
              onClick={startEdit}
              aria-label="Renomear etapa"
              className="rounded-lg p-1.5 text-zinc-500 opacity-0 transition hover:bg-white/5 hover:text-accent group-hover:opacity-100"
            >
              <Pencil size={14} />
            </button>
            <button
              onClick={() => remove.mutate(milestone.id)}
              disabled={remove.isPending}
              aria-label="Excluir etapa"
              className="rounded-lg p-1.5 text-zinc-600 opacity-0 transition hover:text-danger group-hover:opacity-100"
            >
              <Trash2 size={14} />
            </button>
          </>
        )}
      </div>
      {error && (
        <p className="mt-1 pl-8 text-xs text-danger">
          {describeVentureError(error)}
        </p>
      )}
    </div>
  );
}

function MilestoneList({
  milestones,
  ventureId,
}: {
  milestones: VentureMilestone[];
  ventureId: string;
}) {
  const reorder = useReorderMilestones(ventureId);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  function handleDrop(targetId: string) {
    const from = dragId;
    setOverId(null);
    setDragId(null);
    if (!from || from === targetId) return;
    const ids = milestones.map((m) => m.id);
    const fromIdx = ids.indexOf(from);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    ids.splice(fromIdx, 1);
    ids.splice(toIdx, 0, from);
    reorder.mutate(ids);
  }

  return (
    <div className="divide-y divide-white/5">
      {milestones.map((m) => (
        <MilestoneRow
          key={m.id}
          milestone={m}
          ventureId={ventureId}
          onDragStart={() => setDragId(m.id)}
          onDragOver={(e) => {
            e.preventDefault();
            if (dragId && overId !== m.id) setOverId(m.id);
          }}
          onDrop={() => handleDrop(m.id)}
          onDragEnd={() => {
            setDragId(null);
            setOverId(null);
          }}
          isDropTarget={overId === m.id && dragId !== m.id}
        />
      ))}
    </div>
  );
}

function LinkButton({
  href,
  icon,
  label,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-sm text-zinc-300 transition hover:border-white/20 hover:text-white"
    >
      {icon} {label} <ExternalLink size={13} className="text-zinc-500" />
    </a>
  );
}

export function VentureDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const venture = useVenture(id);
  const milestones = useMilestones(id);
  const remove = useDeleteVenture();
  const updateStage = useUpdateVentureStage();
  const addMilestone = useAddMilestone(id);

  const [editOpen, setEditOpen] = useState(false);
  const [newMilestone, setNewMilestone] = useState("");

  if (venture.isLoading) return <Spinner label="Carregando projeto..." />;
  if (!venture.data) {
    return (
      <div className="space-y-4">
        <Link to="/projetos/kanban" className="btn-ghost w-fit">
          <ArrowLeft size={16} /> Voltar
        </Link>
        <EmptyState title="Projeto não encontrado" />
      </div>
    );
  }

  const v = venture.data;
  const list = milestones.data ?? [];
  const { done, total, pct } = ventureProgress(list);

  function onDelete() {
    if (window.confirm("Excluir este projeto e suas etapas?")) {
      remove.mutate(v.id, { onSuccess: () => navigate("/projetos/kanban") });
    }
  }

  function onAddMilestone(e: FormEvent) {
    e.preventDefault();
    const title = newMilestone.trim();
    if (!title) return;
    addMilestone.mutate({ title, position: list.length });
    setNewMilestone("");
  }

  return (
    <div className="space-y-6">
      <Link
        to="/projetos/kanban"
        className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-zinc-200"
      >
        <ArrowLeft size={16} /> Projetos
      </Link>

      {/* Cabeçalho */}
      <div className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold text-white">{v.name}</h1>
              <span
                className={cn(
                  "rounded-full bg-white/5 px-2.5 py-0.5 text-xs",
                  STAGE_ACCENT[v.stage],
                )}
              >
                {VENTURE_STAGE_LABELS[v.stage]}
              </span>
              <span className="rounded-full bg-white/5 px-2.5 py-0.5 text-xs text-zinc-400">
                {VENTURE_KIND_LABELS[v.kind]}
              </span>
              <span
                className={cn(
                  "flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-0.5 text-xs",
                  PRIORITY_TEXT[v.priority],
                )}
              >
                <span
                  className={cn("h-2 w-2 rounded-full", PRIORITY_DOT[v.priority])}
                />
                {VENTURE_PRIORITY_LABELS[v.priority]}
              </span>
            </div>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-zinc-500">
              <span className="flex items-center gap-1.5">
                <CalendarDays size={14} /> Início {formatDateBR(v.started_on)}
              </span>
              {v.target_date && (
                <span className="flex items-center gap-1.5">
                  <Flag size={14} /> Meta {formatDateBR(v.target_date)}
                </span>
              )}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button className="btn-ghost" onClick={() => setEditOpen(true)}>
              <Pencil size={15} /> Editar
            </button>
            <button
              onClick={onDelete}
              className="btn-ghost text-danger hover:bg-danger/10"
            >
              <Trash2 size={15} /> Excluir
            </button>
          </div>
        </div>

        {(v.repo_url || v.live_url || v.links.length > 0) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {v.repo_url && (
              <LinkButton
                href={v.repo_url}
                icon={<Github size={14} />}
                label="Repositório"
              />
            )}
            {v.live_url && (
              <LinkButton
                href={v.live_url}
                icon={<Rocket size={14} />}
                label="Produção"
              />
            )}
            {v.links.map((lnk, i) => (
              <LinkButton
                key={`${lnk.url}-${i}`}
                href={lnk.url}
                icon={<Link2 size={14} />}
                label={lnk.label}
              />
            ))}
          </div>
        )}

        {v.description && (
          <p className="mt-4 whitespace-pre-wrap text-sm text-zinc-400">
            {v.description}
          </p>
        )}

        {v.tech_stack.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {v.tech_stack.map((t) => (
              <span
                key={t}
                className="rounded-md bg-white/5 px-2 py-0.5 text-xs text-zinc-300"
              >
                {t}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Progresso + mudar estágio */}
        <SectionCard title="Progresso" className="lg:col-span-1">
          <div className="flex flex-col items-center gap-4">
            <ProgressRing
              value={pct}
              label={`${pct}%`}
              sublabel={`${done}/${total} etapas`}
            />
            <div className="w-full">
              <label className="label" htmlFor="v-stage-move">
                Estágio
              </label>
              <select
                id="v-stage-move"
                className="input"
                value={v.stage}
                onChange={(e) =>
                  updateStage.mutate({
                    id: v.id,
                    stage: e.target.value as VentureStage,
                  })
                }
              >
                {VENTURE_STAGES.map((s) => (
                  <option key={s} value={s}>
                    {VENTURE_STAGE_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </SectionCard>

        {/* Milestones / etapas */}
        <SectionCard
          title="Etapas"
          className="lg:col-span-2"
          action={
            <span className="flex items-center gap-1.5 text-xs text-zinc-500">
              <ListChecks size={13} /> {done}/{total}
            </span>
          }
        >
          <form onSubmit={onAddMilestone} className="mb-3 flex gap-2">
            <input
              className="input flex-1"
              value={newMilestone}
              onChange={(e) => setNewMilestone(e.target.value)}
              placeholder="Adicionar etapa (ex.: Auth, Deploy inicial…)"
            />
            <button
              type="submit"
              className="btn-ghost shrink-0"
              disabled={addMilestone.isPending || !newMilestone.trim()}
            >
              <Plus size={16} /> Adicionar
            </button>
          </form>

          {(addMilestone.isError || milestones.isError) && (
            <p className="mb-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
              {describeVentureError(addMilestone.error ?? milestones.error)}
            </p>
          )}

          {milestones.isLoading ? (
            <Spinner />
          ) : list.length === 0 ? (
            <EmptyState
              icon={<ListChecks size={24} />}
              title="Sem etapas ainda"
              hint="Quebre o projeto em etapas — o progresso é calculado a partir delas."
            />
          ) : (
            <MilestoneList milestones={list} ventureId={v.id} />
          )}
        </SectionCard>
      </div>

      {v.notes && (
        <SectionCard
          title="Notas"
          action={<StickyNote size={14} className="text-zinc-500" />}
        >
          <p className="whitespace-pre-wrap text-sm text-zinc-300">{v.notes}</p>
        </SectionCard>
      )}

      <VentureModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        venture={v}
      />
    </div>
  );
}
