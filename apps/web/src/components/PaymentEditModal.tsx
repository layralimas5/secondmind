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
  clientName,
  projectTitle,
  label,
}: {
  open: boolean;
  onClose: () => void;
  payment: ProjectPayment | null;
  clientId: string;
  clientName: string;
  projectTitle: string;
  label: string;
}) {
  const update = useUpdatePayment(clientId);
  const [amount, setAmount] = useState("");
  const [conditional, setConditional] = useState(false);
  const [due, setDue] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !payment) return;
    setError(null);
    setAmount((payment.amount_cents / 100).toString().replace(".", ","));
    setConditional(payment.due_on == null);
    setDue(payment.due_on ?? "");
    setNote(payment.note ?? "");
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
    if (!conditional && !due) {
      setError("Informe o vencimento (ou marque como condicional).");
      return;
    }
    try {
      await update.mutateAsync({
        payment,
        amount_cents: cents,
        due_on: conditional ? null : due,
        note: note.trim() || null,
        clientName,
        projectTitle,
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
              Vencimento
            </label>
            <input
              id="pay-due"
              type="date"
              className="input"
              value={due}
              onChange={(e) => setDue(e.target.value)}
              disabled={conditional}
            />
          </div>
        </div>

        <label className="flex w-fit items-center gap-2 text-sm text-zinc-300">
          <input
            type="checkbox"
            className="h-4 w-4 accent-accent"
            checked={conditional}
            onChange={(e) => setConditional(e.target.checked)}
          />
          Condicional (sem data definida)
        </label>

        <div>
          <label className="label" htmlFor="pay-note">
            Condição / observação
          </label>
          <input
            id="pay-note"
            className="input"
            placeholder="Ex.: 50% à vista · até sair a obra · 1ª parcela do cartão"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        {conditional && (
          <p className="text-[11px] text-zinc-500">
            Cobrança condicional não entra no financeiro até você marcá-la como
            recebida. O assistente vai te lembrar dela de tempos em tempos.
          </p>
        )}
        {payment?.paid && !conditional && (
          <p className="text-[11px] text-zinc-500">
            Já recebida — mudar o vencimento não altera a data do recebimento,
            só o valor é atualizado no financeiro.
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
