import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  GOAL_STATUS_LABELS,
  GOAL_STATUSES,
  goalProgress,
  type Goal,
  type GoalInput,
  type GoalStatus,
} from "@secondmind/shared";
import { Modal } from "./Modal";
import { useCreateGoal, useUpdateGoal } from "@/hooks/useGoals";
import { useObjectives } from "@/hooks/useObjectives";
import { todayISO } from "@/lib/format";
import { cn } from "@/lib/cn";

/** Converte texto do input numérico em número ou null (aceita vírgula). */
function parseNum(v: string): number | null {
  const n = Number(v.replace(",", ".").trim());
  return v.trim() !== "" && Number.isFinite(n) ? n : null;
}

export function GoalModal({
  open,
  onClose,
  goal,
  presetObjectiveId,
}: {
  open: boolean;
  onClose: () => void;
  goal: Goal | null;
  /** Ao criar a partir de um objetivo, já deixa a meta vinculada a ele. */
  presetObjectiveId?: string | null;
}) {
  const create = useCreateGoal();
  const update = useUpdateGoal();
  const objectives = useObjectives();
  const editing = goal != null;

  const [title, setTitle] = useState("");
  const [objectiveId, setObjectiveId] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState<GoalStatus>("active");
  const [progress, setProgress] = useState(0);
  const [current, setCurrent] = useState("");
  const [target, setTarget] = useState("");
  const [unit, setUnit] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (goal) {
      setTitle(goal.title);
      setObjectiveId(goal.objective_id ?? "");
      setCategory(goal.category ?? "");
      setStatus(goal.status);
      setProgress(goal.progress);
      setCurrent(goal.current_value != null ? String(goal.current_value) : "");
      setTarget(goal.target_value != null ? String(goal.target_value) : "");
      setUnit(goal.unit ?? "");
      setTargetDate(goal.target_date ?? "");
      setDescription(goal.description ?? "");
    } else {
      setTitle("");
      setObjectiveId(presetObjectiveId ?? "");
      setCategory("");
      setStatus("active");
      setProgress(0);
      setCurrent("");
      setTarget("");
      setUnit("");
      setTargetDate("");
      setDescription("");
    }
  }, [open, goal, presetObjectiveId]);

  const targetNum = parseNum(target);
  const measurable = targetNum != null && targetNum > 0;

  // Prévia do progresso: mensurável usa atual/alvo; senão, barra manual.
  const previewProgress = useMemo(
    () =>
      goalProgress({
        status,
        progress,
        current_value: parseNum(current),
        target_value: targetNum,
      }),
    [status, progress, current, targetNum],
  );

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!title.trim()) {
      setError("Informe o título da meta.");
      return;
    }
    const input: GoalInput = {
      title: title.trim(),
      objective_id: objectiveId || null,
      category: category.trim() || null,
      status,
      // Progresso manual só importa quando a meta não é mensurável.
      progress: status === "done" ? 100 : measurable ? 0 : progress,
      current_value: measurable ? parseNum(current) : null,
      target_value: measurable ? targetNum : null,
      unit: measurable ? unit.trim() || null : null,
      target_date: targetDate || null,
      description: description.trim() || null,
    };
    try {
      if (editing && goal) {
        await update.mutateAsync({ id: goal.id, patch: input });
      } else {
        await create.mutateAsync(input);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar.");
    }
  }

  const pending = create.isPending || update.isPending;
  const objectiveList = objectives.data ?? [];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Editar meta" : "Nova meta"}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="g-title">
            Meta *
          </label>
          <input
            id="g-title"
            className="input"
            placeholder="Ex.: Correr 5km sem parar · Faturar R$20 mil/mês"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="g-objective">
              Objetivo
            </label>
            <select
              id="g-objective"
              className="input"
              value={objectiveId}
              onChange={(e) => setObjectiveId(e.target.value)}
            >
              <option value="">Sem objetivo (meta avulsa)</option>
              {objectiveList.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="g-category">
              Área / categoria
            </label>
            <input
              id="g-category"
              className="input"
              placeholder="Ex.: Financeiro, Saúde"
              value={category}
              maxLength={60}
              onChange={(e) => setCategory(e.target.value)}
            />
          </div>
        </div>

        {/* Valores mensuráveis */}
        <div>
          <span className="label">Como medir</span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <input
              className="input"
              inputMode="decimal"
              placeholder="Atual"
              aria-label="Valor atual"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
            />
            <input
              className="input"
              inputMode="decimal"
              placeholder="Alvo"
              aria-label="Valor alvo"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            />
            <input
              className="input col-span-2 sm:col-span-1"
              placeholder="Unidade (kg, R$, km…)"
              aria-label="Unidade"
              maxLength={20}
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
            />
          </div>
          <p className="mt-1 text-[11px] text-zinc-600">
            {measurable
              ? "Progresso calculado automaticamente pelo atual ÷ alvo."
              : "Preencha um alvo para medir sozinho, ou use a barra manual abaixo."}
          </p>
        </div>

        <div>
          <label className="label" htmlFor="g-target-date">
            Prazo (data-alvo)
          </label>
          <input
            id="g-target-date"
            type="date"
            className="input"
            value={targetDate}
            min={todayISO()}
            onChange={(e) => setTargetDate(e.target.value)}
          />
        </div>

        <div>
          <span className="label">Situação</span>
          <div className="grid grid-cols-3 gap-2">
            {GOAL_STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                className={cn(
                  "rounded-lg border px-2 py-2 text-center text-xs transition-colors",
                  status === s
                    ? "border-accent/40 bg-accent/10 text-white"
                    : "border-white/10 text-zinc-400 hover:bg-white/5",
                )}
              >
                {GOAL_STATUS_LABELS[s]}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="label mb-0">Progresso</span>
            <span className="text-sm font-medium text-zinc-200">
              {previewProgress}%
            </span>
          </div>
          {measurable || status === "done" ? (
            <>
              <div className="h-2 overflow-hidden rounded-full bg-white/5">
                <div
                  className={cn(
                    "h-full rounded-full",
                    status === "done" ? "bg-success" : "bg-accent",
                  )}
                  style={{ width: `${previewProgress}%` }}
                />
              </div>
              <p className="mt-1 text-[11px] text-zinc-600">
                {status === "done"
                  ? "Concluída — progresso fixado em 100%."
                  : "Calculado a partir dos valores acima."}
              </p>
            </>
          ) : (
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={progress}
              onChange={(e) => setProgress(Number(e.target.value))}
              className="w-full accent-accent"
            />
          )}
        </div>

        <div>
          <label className="label" htmlFor="g-desc">
            Descrição / notas
          </label>
          <textarea
            id="g-desc"
            className="input min-h-20 resize-y"
            placeholder="Detalhes, próximos passos, critério de pronto…"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        {error && <p className="text-sm text-danger">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary" disabled={pending}>
            {pending ? "Salvando..." : editing ? "Salvar" : "Criar meta"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
