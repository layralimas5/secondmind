import { useEffect, useState, type FormEvent } from "react";
import type { PaymentKind, ProjectPayment } from "@secondmind/shared";
import { Modal } from "./Modal";
import { useUpdatePayment } from "@/hooks/useProjects";
import { parseReaisToCents, todayISO } from "@/lib/format";
import { cn } from "@/lib/cn";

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
  const [note, setNote] = useState("");
  const [kind, setKind] = useState<PaymentKind>("parcela");
  const [amount, setAmount] = useState("");
  const [conditional, setConditional] = useState(false);
  const [due, setDue] = useState("");
  const [paid, setPaid] = useState(false);
  const [paidOn, setPaidOn] = useState(todayISO());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !payment) return;
    setError(null);
    setNote(payment.note ?? "");
    setKind(payment.kind);
    setAmount((payment.amount_cents / 100).toString().replace(".", ","));
    setConditional(payment.due_on == null);
    setDue(payment.due_on ?? "");
    setPaid(payment.paid);
    setPaidOn(payment.paid_on ?? todayISO());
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
        kind,
        paid,
        paid_on: paid ? paidOn || todayISO() : null,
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
        {/* Nome / rótulo da cobrança */}
        <div>
          <label className="label" htmlFor="pay-note">
            Nome / rótulo
          </label>
          <input
            id="pay-note"
            className="input"
            placeholder="Ex.: Entrada · Parcela de julho · Sinal · 50% à vista"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <p className="mt-1 text-[11px] text-zinc-600">
            Aparece na lista de cobranças e no lançamento do financeiro.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <span className="label">Tipo</span>
            <div className="grid grid-cols-2 gap-2">
              {(["entrada", "parcela"] as PaymentKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKind(k)}
                  className={cn(
                    "rounded-lg border px-2 py-2 text-center text-sm capitalize transition-colors",
                    kind === k
                      ? "border-accent/40 bg-accent/10 text-white"
                      : "border-white/10 text-zinc-400 hover:bg-white/5",
                  )}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>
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

        <label className="flex w-fit items-center gap-2 text-sm text-zinc-300">
          <input
            type="checkbox"
            className="h-4 w-4 accent-accent"
            checked={conditional}
            onChange={(e) => setConditional(e.target.checked)}
          />
          Condicional (sem data definida)
        </label>

        {/* Status de recebimento */}
        <div className="rounded-xl border border-white/5 bg-white/[0.02] p-3">
          <label className="flex w-fit items-center gap-2 text-sm text-zinc-200">
            <input
              type="checkbox"
              className="h-4 w-4 accent-success"
              checked={paid}
              onChange={(e) => setPaid(e.target.checked)}
            />
            Já recebida
          </label>
          {paid && (
            <div className="mt-3">
              <label className="label" htmlFor="pay-paidon">
                Recebida em
              </label>
              <input
                id="pay-paidon"
                type="date"
                className="input max-w-48"
                value={paidOn}
                onChange={(e) => setPaidOn(e.target.value)}
              />
            </div>
          )}
        </div>

        {conditional && !paid && (
          <p className="text-[11px] text-zinc-500">
            Cobrança condicional não entra no financeiro até ser marcada como
            recebida. O assistente vai te lembrar dela de tempos em tempos.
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
