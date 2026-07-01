import { useMemo, useState } from "react";
import {
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  PieChart,
} from "lucide-react";
import {
  FINANCE_METHOD_LABELS,
  type Transaction,
} from "@secondmind/shared";
import {
  PageHeader,
  SectionCard,
  StatCard,
  Spinner,
  EmptyState,
} from "@/components/ui";
import { TransactionModal } from "@/components/TransactionModal";
import {
  useTransactions,
  useMonthSummary,
  useDeleteTransaction,
} from "@/hooks/useFinance";
import { formatCurrency, formatDateBR, todayISO } from "@/lib/format";

const GOLD = "#c8a24a";

export function FinancePage() {
  // Sem filtro de escopo: reúne tudo que entra/sai (pessoal + clientes).
  const { data: txs = [], isLoading } = useTransactions(200);
  const summary = useMonthSummary();
  const remove = useDeleteTransaction();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);

  function openNew() {
    setEditing(null);
    setModalOpen(true);
  }
  function openEdit(t: Transaction) {
    setEditing(t);
    setModalOpen(true);
  }

  const today = todayISO();

  // Gastos do mês agrupados por categoria (só até hoje; futuros não contam).
  const byCategory = useMemo(() => {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const map = new Map<string, number>();
    for (const t of txs) {
      if (t.kind !== "expense") continue;
      if (!t.occurred_on.startsWith(ym)) continue;
      if (t.occurred_on > today) continue;
      const key = t.category?.trim() || "Sem categoria";
      map.set(key, (map.get(key) ?? 0) + t.amount_cents);
    }
    const arr = [...map.entries()]
      .map(([name, cents]) => ({ name, cents }))
      .sort((a, b) => b.cents - a.cents);
    const total = arr.reduce((s, c) => s + c.cents, 0);
    return { arr, total };
  }, [txs]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financeiro"
        subtitle="Receitas e despesas do mês, com saldo em tempo real."
        action={
          <button className="btn-primary" onClick={openNew}>
            <Plus size={16} /> Novo lançamento
          </button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Receitas (mês)"
          value={formatCurrency(summary.data?.income_cents ?? 0)}
          tone="success"
          icon={<TrendingUp size={18} />}
        />
        <StatCard
          label="Despesas (mês)"
          value={formatCurrency(summary.data?.expense_cents ?? 0)}
          tone="danger"
          icon={<TrendingDown size={18} />}
        />
        <StatCard
          label="Saldo (mês)"
          value={formatCurrency(summary.data?.balance_cents ?? 0)}
          tone={(summary.data?.balance_cents ?? 0) >= 0 ? "success" : "danger"}
          icon={<Wallet size={18} />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Lançamentos */}
        <div className="lg:col-span-2">
          <SectionCard title="Lançamentos recentes">
            {isLoading ? (
              <Spinner />
            ) : txs.length === 0 ? (
              <EmptyState
                icon={<Wallet size={28} />}
                title="Nenhum lançamento ainda"
                hint="Clique em 'Novo lançamento' para detalhar uma receita ou despesa."
              />
            ) : (
              <ul className="divide-y divide-white/5">
                {txs.map((t) => (
                  <li
                    key={t.id}
                    className="group flex items-center gap-3 py-2.5"
                  >
                    <button
                      onClick={() => openEdit(t)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <span
                        className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${
                          t.kind === "income"
                            ? "bg-success/15 text-success"
                            : "bg-danger/15 text-danger"
                        }`}
                      >
                        {t.kind === "income" ? (
                          <TrendingUp size={15} />
                        ) : (
                          <TrendingDown size={15} />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-zinc-200">
                          {t.description ||
                            t.category ||
                            (t.kind === "income" ? "Receita" : "Despesa")}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-500">
                          <span>{formatDateBR(t.occurred_on)}</span>
                          {t.occurred_on > today && (
                            <span className="rounded bg-warning/15 px-1.5 py-0.5 text-warning">
                              agendado
                            </span>
                          )}
                          {t.category && (
                            <span className="rounded bg-white/5 px-1.5 py-0.5 text-zinc-400">
                              {t.category}
                            </span>
                          )}
                          {t.method && (
                            <span>{FINANCE_METHOD_LABELS[t.method]}</span>
                          )}
                          {t.scope === "business" && (
                            <span className="rounded bg-accent/10 px-1.5 py-0.5 text-accent">
                              cliente
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                    <p
                      className={`shrink-0 text-sm font-semibold tabular-nums ${
                        t.kind === "income" ? "text-success" : "text-danger"
                      }`}
                    >
                      {t.kind === "income" ? "+" : "−"}
                      {formatCurrency(t.amount_cents, t.currency)}
                    </p>
                    <button
                      onClick={() => remove.mutate(t.id)}
                      aria-label="Excluir lançamento"
                      className="shrink-0 rounded-lg p-1.5 text-zinc-600 opacity-0 transition-opacity hover:text-danger group-hover:opacity-100"
                    >
                      <Trash2 size={15} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>

        {/* Gastos por categoria */}
        <div>
          <SectionCard title="Gastos por categoria (mês)" className="h-full">
            {byCategory.arr.length === 0 ? (
              <EmptyState
                icon={<PieChart size={24} />}
                title="Sem despesas no mês"
              />
            ) : (
              <ul className="space-y-3">
                {byCategory.arr.slice(0, 8).map((c) => {
                  const pct =
                    byCategory.total > 0
                      ? Math.round((c.cents / byCategory.total) * 100)
                      : 0;
                  return (
                    <li key={c.name}>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="text-zinc-300">{c.name}</span>
                        <span className="text-zinc-500">
                          {formatCurrency(c.cents)} · {pct}%
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-white/5">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, background: GOLD }}
                        />
                      </div>
                    </li>
                  );
                })}
                <li className="flex items-center justify-between border-t border-white/5 pt-2 text-sm">
                  <span className="text-zinc-400">Total de despesas</span>
                  <span className="font-semibold text-danger">
                    {formatCurrency(byCategory.total)}
                  </span>
                </li>
              </ul>
            )}
          </SectionCard>
        </div>
      </div>

      <TransactionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initial={editing}
      />
    </div>
  );
}
