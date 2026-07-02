import { useEffect, useState, type FormEvent } from "react";
import { Modal } from "./Modal";
import { useAddPayment } from "@/hooks/useProjects";
import { parseReaisToCents, todayISO } from "@/lib/format";

export function AddPaymentModal({
  open,
  onClose,
  clientId,
  clientName,
  projectId,
  projectTitle,
  nextSeq,
}: {
  open: boolean;
  onClose: () => void;
  clientId: string;
  clientName: string;
  projectId: string;
  projectTitle: string;
  nextSeq: number;
}) {
  const add = useAddPayment(clientId);
  const [amount, setAmount] = useState("");
  const [conditional, setConditional] = useState(false);
  const [due, setDue] = useState(todayISO());
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setAmount("");
    setConditional(false);
    setDue(todayISO());
    setNote("");
  }, [open]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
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
      await add.mutateAsync({
        projectId,
        projectTitle,
        clientName,
        charge: {
          kind: "parcela",
          seq: nextSeq,
          amount_cents: cents,
          due_on: conditional ? null : due,
          note: note.trim() || null,
        },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar.");
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Nova cobrança">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="add-amount">
              Valor (R$) *
            </label>
            <input
              id="add-amount"
              className="input"
              inputMode="decimal"
              placeholder="0,00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="add-due">
              Vencimento
            </label>
            <input
              id="add-due"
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
          <label className="label" htmlFor="add-note">
            Condição / observação
          </label>
          <input
            id="add-note"
            className="input"
            placeholder="Ex.: 50% à vista · até sair a obra · entrada"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        {conditional && (
          <p className="text-[11px] text-zinc-500">
            Cobrança condicional não entra no financeiro até você marcá-la como
            recebida. O assistente vai te lembrar dela periodicamente.
          </p>
        )}
        {error && <p className="text-sm text-danger">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary" disabled={add.isPending}>
            {add.isPending ? "Adicionando..." : "Adicionar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
