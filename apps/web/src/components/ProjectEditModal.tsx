import { useEffect, useState, type FormEvent } from "react";
import {
  BILLING_TYPE_LABELS,
  PROJECT_STATUS_LABELS,
  type BillingType,
  type Project,
  type ProjectStatus,
} from "@secondmind/shared";
import { Modal } from "./Modal";
import { useUpdateProjectBilling } from "@/hooks/useProjects";
import { parseReaisToCents } from "@/lib/format";
import { cn } from "@/lib/cn";

/** Centavos → "1234,56" para preencher os inputs. */
function centsToInput(cents: number): string {
  return (cents / 100).toString().replace(".", ",");
}

export function ProjectEditModal({
  open,
  onClose,
  project,
}: {
  open: boolean;
  onClose: () => void;
  project: Project | null;
}) {
  const update = useUpdateProjectBilling();
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("open");
  const [startOn, setStartOn] = useState("");
  const [description, setDescription] = useState("");
  const [billingType, setBillingType] = useState<BillingType>("one_off");
  const [total, setTotal] = useState("");
  const [monthly, setMonthly] = useState("");
  const [billingDay, setBillingDay] = useState("");
  const [until, setUntil] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !project) return;
    setError(null);
    setTitle(project.title);
    setStatus(project.status);
    setStartOn(project.started_on);
    setDescription(project.description ?? "");
    setBillingType(project.billing_type);
    setTotal(centsToInput(project.total_amount_cents));
    setMonthly(centsToInput(project.monthly_amount_cents));
    setBillingDay(project.billing_day ? String(project.billing_day) : "");
    setUntil(project.recurrence_until ?? "");
  }, [open, project]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!project) return;
    setError(null);
    if (!title.trim()) {
      setError("Informe o título.");
      return;
    }
    if (billingType === "monthly" && parseReaisToCents(monthly) <= 0) {
      setError("Informe o valor mensal.");
      return;
    }
    try {
      await update.mutateAsync({
        project,
        patch: {
          title: title.trim(),
          status,
          started_on: startOn,
          description: description.trim() || null,
          billing_type: billingType,
          monthly_amount_cents:
            billingType === "monthly" ? parseReaisToCents(monthly) : 0,
          billing_day:
            billingType === "monthly" && billingDay ? Number(billingDay) : null,
          recurrence_until:
            billingType === "monthly" && until ? until : null,
          total_amount_cents:
            billingType === "monthly" ? 0 : parseReaisToCents(total),
        },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar.");
    }
  }

  const reconcileNote =
    billingType === "monthly"
      ? "Alterar valor/dia/fim refaz apenas os recebíveis futuros ainda não pagos — o que já foi recebido é preservado."
      : billingType === "none"
        ? "Sem cobrança: os recebíveis futuros ainda não pagos são removidos. O histórico recebido é preservado."
        : "Valor único: as cobranças já geradas são mantidas — ajuste-as no detalhe do projeto.";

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

        <div className="grid gap-4 sm:grid-cols-2">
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
              {(Object.keys(PROJECT_STATUS_LABELS) as ProjectStatus[]).map(
                (s) => (
                  <option key={s} value={s}>
                    {PROJECT_STATUS_LABELS[s]}
                  </option>
                ),
              )}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="ep-start">
              {billingType === "monthly" ? "Início do contrato" : "Data de início"}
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

        {/* Tipo de cobrança */}
        <div>
          <span className="label">Tipo de cobrança</span>
          <div className="grid grid-cols-3 gap-2">
            {(["one_off", "monthly", "none"] as BillingType[]).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBillingType(b)}
                className={cn(
                  "rounded-lg border px-2 py-2 text-center text-xs leading-tight transition-colors",
                  billingType === b
                    ? "border-accent/40 bg-accent/10 text-white"
                    : "border-white/10 text-zinc-400 hover:bg-white/5",
                )}
              >
                {BILLING_TYPE_LABELS[b]}
              </button>
            ))}
          </div>
        </div>

        {billingType === "one_off" && (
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
        )}

        {billingType === "monthly" && (
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="ep-monthly">
                Valor mensal (R$) *
              </label>
              <input
                id="ep-monthly"
                className="input"
                inputMode="decimal"
                value={monthly}
                onChange={(e) => setMonthly(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="ep-day">
                Dia de cobrança
              </label>
              <input
                id="ep-day"
                type="number"
                min={1}
                max={31}
                className="input"
                placeholder="dia do início"
                value={billingDay}
                onChange={(e) => setBillingDay(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="ep-until">
                Cobrar até
              </label>
              <input
                id="ep-until"
                type="date"
                className="input"
                value={until}
                onChange={(e) => setUntil(e.target.value)}
              />
            </div>
          </div>
        )}

        {billingType === "none" && (
          <div>
            <label className="label" htmlFor="ep-total-info">
              Valor (opcional, só para registro)
            </label>
            <input
              id="ep-total-info"
              className="input"
              inputMode="decimal"
              value={total}
              onChange={(e) => setTotal(e.target.value)}
            />
          </div>
        )}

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

        <p className="text-[11px] text-zinc-600">{reconcileNote}</p>

        {error && <p className="text-sm text-danger">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="submit"
            className="btn-primary"
            disabled={update.isPending}
          >
            {update.isPending ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
