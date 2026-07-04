import { useEffect, useState, type FormEvent } from "react";
import {
  GOAL_STATUS_LABELS,
  GOAL_STATUSES,
  type Goal,
  type GoalInput,
  type GoalStatus,
} from "@secondmind/shared";
import { Modal } from "./Modal";
import { useCreateGoal, useUpdateGoal } from "@/hooks/useGoals";
import { todayISO } from "@/lib/format";
import { cn } from "@/lib/cn";

export function GoalModal({
  open,
  onClose,
  goal,
}: {
  open: boolean;
  onClose: () => void;
  goal: Goal | null;
}) {
  const create = useCreateGoal();
  const update = useUpdateGoal();
  const editing = goal != null;

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState<GoalStatus>("active");
  const [progress, setProgress] = useState(0);
  const [targetDate, setTargetDate] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (goal) {
      setTitle(goal.title);
      setCategory(goal.category ?? "");
      setStatus(goal.status);
      setProgress(goal.progress);
      setTargetDate(goal.target_date ?? "");
      setDescription(goal.description ?? "");
    } else {
      setTitle("");
      setCategory("");
      setStatus("active");
      setProgress(0);
      setTargetDate("");
      setDescription("");
    }
  }, [open, goal]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!title.trim()) {
      setError("Informe o título da meta.");
      return;
    }
    const input: GoalInput = {
      title: title.trim(),
      category: category.trim() || null,
      status,
      progress: status === "done" ? 100 : progress,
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
            placeholder="Ex.: Faturar R$20 mil/mês · Correr 5km"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="g-category">
              Área / categoria
            </label>
            <input
              id="g-category"
              className="input"
              placeholder="Ex.: Financeiro, Saúde, Negócio"
              value={category}
              maxLength={60}
              onChange={(e) => setCategory(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="g-target">
              Prazo (data-alvo)
            </label>
            <input
              id="g-target"
              type="date"
              className="input"
              value={targetDate}
              min={todayISO()}
              onChange={(e) => setTargetDate(e.target.value)}
            />
          </div>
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
              {status === "done" ? 100 : progress}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={status === "done" ? 100 : progress}
            disabled={status === "done"}
            onChange={(e) => setProgress(Number(e.target.value))}
            className="w-full accent-accent disabled:opacity-50"
          />
          {status === "done" && (
            <p className="mt-1 text-[11px] text-zinc-600">
              Concluída — progresso fixado em 100%.
            </p>
          )}
        </div>

        <div>
          <label className="label" htmlFor="g-desc">
            Descrição / por quê
          </label>
          <textarea
            id="g-desc"
            className="input min-h-24 resize-y"
            placeholder="O que significa alcançar essa meta, próximos passos…"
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
