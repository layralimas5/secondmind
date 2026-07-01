import { useEffect, useState, type FormEvent } from "react";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  FINANCE_METHOD_LABELS,
  type FinanceMethod,
  type Transaction,
  type TransactionKind,
} from "@secondmind/shared";
import { Modal } from "./Modal";
import {
  useCreateTransaction,
  useUpdateTransaction,
} from "@/hooks/useFinance";
import { parseReaisToCents, todayISO } from "@/lib/format";
import { cn } from "@/lib/cn";

export function TransactionModal({
  open,
  onClose,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  initial?: Transaction | null;
}) {
  const create = useCreateTransaction();
  const update = useUpdateTransaction();
  const editing = Boolean(initial);

  const [kind, setKind] = useState<TransactionKind>("expense");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [category, setCategory] = useState("");
  const [method, setMethod] = useState<FinanceMethod | "">("");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Sincroniza o form ao abrir (novo ou edição).
  useEffect(() => {
    if (!open) return;
    setError(null);
    if (initial) {
      setKind(initial.kind);
      setAmount((initial.amount_cents / 100).toString().replace(".", ","));
      setDate(initial.occurred_on);
      setCategory(initial.category ?? "");
      setMethod((initial.method as FinanceMethod | null) ?? "");
      setDescription(initial.description ?? "");
      setNotes(initial.notes ?? "");
    } else {
      setKind("expense");
      setAmount("");
      setDate(todayISO());
      setCategory("");
      setMethod("");
      setDescription("");
      setNotes("");
    }
  }, [open, initial]);

  const categories = kind === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const cents = parseReaisToCents(amount);
    if (cents <= 0) {
      setError("Informe um valor válido.");
      return;
    }
    const payload = {
      kind,
      amount_cents: cents,
      occurred_on: date,
      category: category.trim() || null,
      method: (method || null) as FinanceMethod | null,
      description: description.trim() || null,
      notes: notes.trim() || null,
    };
    try {
      if (initial) {
        await update.mutateAsync({ id: initial.id, patch: payload });
      } else {
        await create.mutateAsync(payload);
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
      title={editing ? "Editar lançamento" : "Novo lançamento"}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {/* Tipo */}
        <div className="flex rounded-xl border border-white/10 p-1">
          {(["expense", "income"] as TransactionKind[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={cn(
                "flex-1 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                kind === k
                  ? k === "income"
                    ? "bg-success/20 text-success"
                    : "bg-danger/20 text-danger"
                  : "text-zinc-400 hover:text-zinc-200",
              )}
            >
              {k === "income" ? "Receita" : "Despesa"}
            </button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="t-amount">
              Valor (R$) *
            </label>
            <input
              id="t-amount"
              className="input"
              inputMode="decimal"
              placeholder="0,00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="t-date">
              Data
            </label>
            <input
              id="t-date"
              type="date"
              className="input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="t-category">
              Categoria
            </label>
            <input
              id="t-category"
              className="input"
              list="t-category-list"
              placeholder="Selecione ou digite"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            />
            <datalist id="t-category-list">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="label" htmlFor="t-method">
              Forma de pagamento
            </label>
            <select
              id="t-method"
              className="input"
              value={method}
              onChange={(e) => setMethod(e.target.value as FinanceMethod | "")}
            >
              <option value="">—</option>
              {Object.entries(FINANCE_METHOD_LABELS).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="label" htmlFor="t-desc">
            Descrição
          </label>
          <input
            id="t-desc"
            className="input"
            placeholder="Ex.: Almoço com cliente"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div>
          <label className="label" htmlFor="t-notes">
            Observações
          </label>
          <textarea
            id="t-notes"
            className="input min-h-20 resize-y"
            placeholder="Detalhes adicionais do gasto..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {error && <p className="text-sm text-danger">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary" disabled={pending}>
            {pending ? "Salvando..." : editing ? "Salvar" : "Lançar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
