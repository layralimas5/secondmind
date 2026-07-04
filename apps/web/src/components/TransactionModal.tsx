import { useEffect, useState, type FormEvent } from "react";
import { PiggyBank, Repeat, Trash2 } from "lucide-react";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  FINANCE_METHOD_LABELS,
  RECURRENCE_LABELS,
  type FinanceMethod,
  type Transaction,
  type TransactionKind,
  type TransactionRecurrence,
} from "@secondmind/shared";
import { Modal } from "./Modal";
import {
  useCreateTransaction,
  useUpdateTransaction,
  useDeleteTransaction,
  useDeleteTransactionSeries,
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
  const del = useDeleteTransaction();
  const delSeries = useDeleteTransactionSeries();
  const editing = Boolean(initial);
  const isRecurring = Boolean(initial?.recurrence_group);

  const [kind, setKind] = useState<TransactionKind>("expense");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [category, setCategory] = useState("");
  const [method, setMethod] = useState<FinanceMethod | "">("");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [savings, setSavings] = useState(false);
  const [recurrence, setRecurrence] = useState<TransactionRecurrence>("none");
  const [recurrenceUntil, setRecurrenceUntil] = useState("");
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
      setSavings(initial.savings ?? false);
      setRecurrence(initial.recurrence ?? "none");
      setRecurrenceUntil(initial.recurrence_until ?? "");
    } else {
      setKind("expense");
      setAmount("");
      setDate(todayISO());
      setCategory("");
      setMethod("");
      setDescription("");
      setNotes("");
      setSavings(false);
      setRecurrence("none");
      setRecurrenceUntil("");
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
      savings,
    };
    try {
      if (initial) {
        // Edição altera só este lançamento (não regenera a série).
        await update.mutateAsync({ id: initial.id, patch: payload });
      } else {
        await create.mutateAsync({
          ...payload,
          recurrence,
          recurrence_until:
            recurrence !== "none" && recurrenceUntil ? recurrenceUntil : null,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar.");
    }
  }

  async function onDeleteOne() {
    if (!initial) return;
    if (
      !window.confirm(
        "Excluir este lançamento permanentemente? Ele some do financeiro e do dashboard e não dá pra desfazer.",
      )
    )
      return;
    try {
      await del.mutateAsync(initial.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao excluir.");
    }
  }

  async function onDeleteSeries() {
    if (!initial?.recurrence_group) return;
    if (
      !window.confirm(
        "Excluir esta e todas as próximas ocorrências desta recorrência? O histórico já ocorrido é mantido.",
      )
    )
      return;
    try {
      await delSeries.mutateAsync({
        group: initial.recurrence_group,
        from: initial.occurred_on,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao excluir a série.");
    }
  }

  const pending = create.isPending || update.isPending;
  const deleting = del.isPending || delSeries.isPending;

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
              {savings
                ? k === "income"
                  ? "Depositar"
                  : "Retirar"
                : k === "income"
                  ? "Receita"
                  : "Despesa"}
            </button>
          ))}
        </div>

        {/* Cofrinho */}
        <label
          className={cn(
            "flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm transition-colors",
            savings
              ? "border-accent/40 bg-accent/10 text-white"
              : "border-white/10 text-zinc-400 hover:bg-white/5",
          )}
        >
          <input
            type="checkbox"
            className="h-4 w-4 accent-accent"
            checked={savings}
            onChange={(e) => {
              const on = e.target.checked;
              setSavings(on);
              // Ao ligar num lançamento novo, o padrão é depositar (guardar).
              if (on && !editing) setKind("income");
            }}
          />
          <PiggyBank size={16} className={savings ? "text-accent" : ""} />
          <span className="flex-1">Guardar no Cofrinho</span>
          <span className="text-[11px] text-zinc-500">não entra no saldo</span>
        </label>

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
              Data / vencimento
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

        {/* Recorrência */}
        {!editing ? (
          <div className="rounded-xl border border-white/5 bg-white/[0.02] p-3">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-zinc-400">
              <Repeat size={14} /> Recorrência
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                aria-label="Recorrência"
                className="input"
                value={recurrence}
                onChange={(e) =>
                  setRecurrence(e.target.value as TransactionRecurrence)
                }
              >
                {(
                  ["none", "weekly", "monthly", "yearly"] as TransactionRecurrence[]
                ).map((r) => (
                  <option key={r} value={r}>
                    {RECURRENCE_LABELS[r]}
                  </option>
                ))}
              </select>
              {recurrence !== "none" && (
                <div>
                  <input
                    aria-label="Repetir até"
                    type="date"
                    className="input"
                    value={recurrenceUntil}
                    onChange={(e) => setRecurrenceUntil(e.target.value)}
                    placeholder="Repetir até"
                  />
                </div>
              )}
            </div>
            {recurrence !== "none" && (
              <p className="mt-2 text-[11px] text-zinc-600">
                Cria os próximos lançamentos automaticamente (deixe "repetir até"
                vazio para não ter fim). Eles aparecem em "Próximos vencimentos".
              </p>
            )}
          </div>
        ) : isRecurring ? (
          <p className="flex items-center gap-1.5 text-[11px] text-zinc-500">
            <Repeat size={12} /> Parte de uma recorrência{" "}
            {RECURRENCE_LABELS[initial!.recurrence].toLowerCase()} — editar aqui
            altera só este lançamento.
          </p>
        ) : null}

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

        <div className="flex items-center justify-between gap-2 pt-1">
          {editing ? (
            isRecurring ? (
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={onDeleteOne}
                  disabled={deleting}
                  className="btn-ghost text-danger hover:bg-danger/10"
                >
                  <Trash2 size={15} /> Excluir este
                </button>
                <button
                  type="button"
                  onClick={onDeleteSeries}
                  disabled={deleting}
                  className="btn-ghost text-danger hover:bg-danger/10"
                >
                  Excluir série
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onDeleteOne}
                disabled={deleting}
                className="btn-ghost text-danger hover:bg-danger/10"
              >
                <Trash2 size={15} /> {deleting ? "Excluindo..." : "Excluir"}
              </button>
            )
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" className="btn-ghost" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn-primary" disabled={pending}>
              {pending ? "Salvando..." : editing ? "Salvar" : "Lançar"}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
