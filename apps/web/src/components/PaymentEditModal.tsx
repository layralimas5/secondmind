import { useEffect, useState, type FormEvent } from "react";
import type { ProjectPayment } from "@secondmind/shared";
import { Modal } from "./Modal";
import { useUpdatePayment } from "@/hooks/useProjects";
import { parseReaisToCents } from "@/lib/format";

export function PaymentEditModal({
  open,
  onClose,
  payment,
  clientId,
  label,
}: {
  open: boolean;
  onClose: () => void;
  payment: ProjectPayment | null;
  clientId: string;
  label: string;
}) {
  const update = useUpdatePayment(clientId);
  const [amount, setAmount] = useState("");
  const [due, setDue] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !payment) return;
    setError(null);
    setAmount((payment.amount_cents / 100).toString().replace(".", ","));
    setDue(payment.due_on);
  }, [open, payment]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!payment) return;
    setError(null);
    const cents = parseReaisToCents(amount);
    if (cents <= 0) {
      setError("Informe um valor válido.");
      return;
    }
    if (!due) {
      setError("Informe o vencimento.");
      return;
    }
    try {
      await update.mutateAsync({
        payment,
        amount_cents: cents,
        due_on: due,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar.");
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={`Editar cobrança · ${label}`}>
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="pay-amount">
              Valor (R$) *
            </label>
            <input
              id="pay-amount"
              className="input"
              inputMode="decimal"
              placeholder="0,00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="pay-due">
              Vencimento *
            </label>
            <input
              id="pay-due"
              type="date"
              className="input"
              value={due}
              onChange={(e) => setDue(e.target.value)}
              required
            />
          </div>
        </div>

        {payment?.paid && (
          <p className="text-[11px] text-zinc-500">
            Esta cobrança já foi recebida — mudar o vencimento não altera a data
            do recebimento, apenas o valor é atualizado no financeiro.
          </p>
        )}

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
