import { useEffect, useState, type FormEvent } from "react";
import {
  OBJECTIVE_STATUS_LABELS,
  OBJECTIVE_STATUSES,
  type Objective,
  type ObjectiveInput,
  type ObjectiveStatus,
} from "@secondmind/shared";
import { Modal } from "./Modal";
import {
  useCreateObjective,
  useUpdateObjective,
} from "@/hooks/useObjectives";
import { todayISO } from "@/lib/format";
import { cn } from "@/lib/cn";

export function ObjectiveModal({
  open,
  onClose,
  objective,
}: {
  open: boolean;
  onClose: () => void;
  objective: Objective | null;
}) {
  const create = useCreateObjective();
  const update = useUpdateObjective();
  const editing = objective != null;

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState<ObjectiveStatus>("active");
  const [targetDate, setTargetDate] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (objective) {
      setTitle(objective.title);
      setCategory(objective.category ?? "");
      setStatus(objective.status);
      setTargetDate(objective.target_date ?? "");
      setDescription(objective.description ?? "");
    } else {
      setTitle("");
      setCategory("");
      setStatus("active");
      setTargetDate("");
      setDescription("");
    }
  }, [open, objective]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!title.trim()) {
      setError("Informe o título do objetivo.");
      return;
    }
    const input: ObjectiveInput = {
      title: title.trim(),
      category: category.trim() || null,
      status,
      target_date: targetDate || null,
      description: description.trim() || null,
    };
    try {
      if (editing && objective) {
        await update.mutateAsync({ id: objective.id, patch: input });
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
      title={editing ? "Editar objetivo" : "Novo objetivo"}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="o-title">
            Objetivo *
          </label>
          <input
            id="o-title"
            className="input"
            placeholder="Ex.: Ficar em ótima forma física · Virar referência em design"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <p className="mt-1 text-[11px] text-zinc-600">
            A direção grande e aspiracional. As metas mensuráveis vêm depois.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="o-category">
              Área / categoria
            </label>
            <input
              id="o-category"
              className="input"
              placeholder="Ex.: Saúde, Carreira, Negócio"
              value={category}
              maxLength={60}
              onChange={(e) => setCategory(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="o-target">
              Prazo (data-alvo)
            </label>
            <input
              id="o-target"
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
            {OBJECTIVE_STATUSES.map((s) => (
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
                {OBJECTIVE_STATUS_LABELS[s]}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="label" htmlFor="o-desc">
            Descrição / por quê
          </label>
          <textarea
            id="o-desc"
            className="input min-h-24 resize-y"
            placeholder="O que esse objetivo representa e por que ele importa…"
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
            {pending ? "Salvando..." : editing ? "Salvar" : "Criar objetivo"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
