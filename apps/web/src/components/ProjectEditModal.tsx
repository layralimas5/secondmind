import { useEffect, useState, type FormEvent } from "react";
import {
  PROJECT_STATUS_LABELS,
  type Project,
  type ProjectStatus,
} from "@secondmind/shared";
import { Modal } from "./Modal";
import { useUpdateProject } from "@/hooks/useProjects";
import { formatCurrency, parseReaisToCents } from "@/lib/format";

export function ProjectEditModal({
  open,
  onClose,
  project,
}: {
  open: boolean;
  onClose: () => void;
  project: Project | null;
}) {
  const update = useUpdateProject();
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("open");
  const [total, setTotal] = useState("");
  const [startOn, setStartOn] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !project) return;
    setError(null);
    setTitle(project.title);
    setStatus(project.status);
    setTotal((project.total_amount_cents / 100).toString().replace(".", ","));
    setStartOn(project.started_on);
    setDescription(project.description ?? "");
  }, [open, project]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!project) return;
    setError(null);
    if (!title.trim()) {
      setError("Informe o título.");
      return;
    }
    try {
      await update.mutateAsync({
        id: project.id,
        patch: {
          title: title.trim(),
          status,
          total_amount_cents: parseReaisToCents(total),
          started_on: startOn,
          description: description.trim() || null,
        },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar.");
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Editar projeto">
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="ep-title">
            Projeto *
          </label>
          <input
            id="ep-title"
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="ep-total">
              Valor total (R$)
            </label>
            <input
              id="ep-total"
              className="input"
              inputMode="decimal"
              value={total}
              onChange={(e) => setTotal(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="ep-status">
              Status
            </label>
            <select
              id="ep-status"
              className="input"
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
            >
              {(
                Object.keys(PROJECT_STATUS_LABELS) as ProjectStatus[]
              ).map((s) => (
                <option key={s} value={s}>
                  {PROJECT_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="ep-start">
              Data de início
            </label>
            <input
              id="ep-start"
              type="date"
              className="input"
              value={startOn}
              onChange={(e) => setStartOn(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="ep-desc">
            Descrição
          </label>
          <textarea
            id="ep-desc"
            className="input min-h-20 resize-y"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <p className="text-[11px] text-zinc-600">
          Editar o valor total ajusta o progresso, mas não recria as cobranças
          (entrada/parcelas) já geradas — o atual é{" "}
          {formatCurrency(parseReaisToCents(total))}.
        </p>

        {error && <p className="text-sm text-danger">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary" disabled={update.isPending}>
            {update.isPending ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
