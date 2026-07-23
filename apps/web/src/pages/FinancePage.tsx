import { useEffect, useMemo, useState } from "react";
import {
  CalendarClock,
  Check,
  Eye,
  EyeOff,
  Filter,
  Landmark,
  Pencil,
  PiggyBank,
  Plus,
  Repeat,
  Search,
  TrendingDown,
  TrendingUp,
  Undo2,
  Wallet,
  PieChart,
  X,
} from "lucide-react";
import {
  FINANCE_METHOD_LABELS,
  RECURRENCE_LABELS,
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
  useWalletTransactions,
  useMonthSummary,
  useSavingsTotal,
  useAccountBalance,
  useSetTransactionPaid,
  isWalletFilterActive,
} from "@/hooks/useFinance";
import { useProfile } from "@/hooks/useProfile";
import { OpeningBalanceModal } from "@/components/OpeningBalanceModal";
import { formatCurrency, formatDateBR, todayISO } from "@/lib/format";
import { cn } from "@/lib/cn";

const GOLD = "#c8a24a";

// Itens "ocultos da tela" (só visual). sessionStorage → some ao reiniciar.
const HIDDEN_KEY = "smos:fin:hidden";
function loadHidden(): Set<string> {
  try {
    const raw = sessionStorage.getItem(HIDDEN_KEY);
    return raw ? new Set(JSON.parse(raw) as string[]) : new Set();
  } catch {
    return new Set();
  }
}

/** Atrasa a atualização do valor (evita consultar o banco a cada tecla). */
function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
}

function TxRow({
  t,
  today,
  onEdit,
  onTogglePaid,
  togglingPaid,
  trailing,
}: {
  t: Transaction;
  today: string;
  onEdit: () => void;
  onTogglePaid?: (paid: boolean) => void;
  togglingPaid?: boolean;
  trailing?: React.ReactNode;
}) {
  // "Dar baixa" só vale para despesa comum (cofrinho é movimentação à parte).
  const isExpense = t.kind === "expense" && !t.savings;
  const unpaid = isExpense && !t.paid_at;
  const overdue = unpaid && t.occurred_on < today;
  return (
    <li className="group flex items-center gap-3 py-2.5">
      <button
        onClick={onEdit}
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
            {t.kind === "income" && t.occurred_on > today && (
              <span className="rounded bg-warning/15 px-1.5 py-0.5 text-warning">
                agendado
              </span>
            )}
            {overdue && (
              <span className="rounded bg-danger/15 px-1.5 py-0.5 text-danger">
                vencida
              </span>
            )}
            {unpaid && !overdue && (
              <span className="rounded bg-warning/15 px-1.5 py-0.5 text-warning">
                a vencer
              </span>
            )}
            {isExpense && t.paid_at && (
              <span className="flex items-center gap-0.5 rounded bg-success/15 px-1.5 py-0.5 text-success">
                <Check size={10} /> paga
              </span>
            )}
            {t.recurrence !== "none" && (
              <span className="flex items-center gap-0.5 rounded bg-accent/10 px-1.5 py-0.5 text-accent">
                <Repeat size={10} /> {RECURRENCE_LABELS[t.recurrence]}
              </span>
            )}
            {t.category && (
              <span className="rounded bg-white/5 px-1.5 py-0.5 text-zinc-400">
                {t.category}
              </span>
            )}
            {t.method && <span>{FINANCE_METHOD_LABELS[t.method]}</span>}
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
          t.kind === "income"
            ? "text-success"
            : unpaid
              ? "text-zinc-500"
              : "text-danger"
        }`}
      >
        {t.kind === "income" ? "+" : "−"}
        {formatCurrency(t.amount_cents, t.currency)}
      </p>
      {isExpense && onTogglePaid ? (
        unpaid ? (
          <button
            onClick={() => onTogglePaid(true)}
            disabled={togglingPaid}
            title="Confirmar pagamento — passa a abater do saldo"
            className="shrink-0 rounded-lg border border-success/30 bg-success/10 px-2 py-1 text-[11px] font-medium text-success transition hover:bg-success/20 disabled:opacity-50"
          >
            <span className="flex items-center gap-1">
              <Check size={13} /> Dar baixa
            </span>
          </button>
        ) : (
          <button
            onClick={() => onTogglePaid(false)}
            disabled={togglingPaid}
            aria-label="Desfazer pagamento"
            title="Desfazer baixa — volta a ficar a vencer"
            className="shrink-0 rounded-lg p-1.5 text-zinc-600 opacity-0 transition hover:text-zinc-200 group-hover:opacity-100"
          >
            <Undo2 size={15} />
          </button>
        )
      ) : null}
      {trailing}
    </li>
  );
}

export function FinancePage() {
  // Sem filtro de escopo: reúne tudo que entra/sai (pessoal + clientes).
  const { data: txs = [] } = useTransactions(200);
  const summary = useMonthSummary();
  const savingsTotal = useSavingsTotal();
  const accountBalance = useAccountBalance();
  const { data: profile } = useProfile();
  const setPaid = useSetTransactionPaid();

  const [modalOpen, setModalOpen] = useState(false);
  const [obModalOpen, setObModalOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [hidden, setHidden] = useState<Set<string>>(() => loadHidden());

  // Filtros da lista.
  const [q, setQ] = useState("");
  const [kindF, setKindF] = useState<"all" | "income" | "expense">("all");
  const [scopeF, setScopeF] = useState<"all" | "personal" | "business">("all");
  const [catF, setCatF] = useState("all");
  const [statusF, setStatusF] = useState<"all" | "unpaid" | "paid">("all");
  const [monthF, setMonthF] = useState(""); // "" = todos os meses

  function persistHidden(next: Set<string>) {
    setHidden(next);
    try {
      sessionStorage.setItem(HIDDEN_KEY, JSON.stringify([...next]));
    } catch {
      /* sessionStorage indisponível — segue só em memória */
    }
  }
  function showHidden() {
    persistHidden(new Set());
  }

  function openNew() {
    setEditing(null);
    setModalOpen(true);
  }
  function openEdit(t: Transaction) {
    setEditing(t);
    setModalOpen(true);
  }

  const today = todayISO();

  // Guardado no mês (depósitos − retiradas): sai do saldo, não é despesa.
  const savedThisMonth = summary.data?.saved_cents ?? 0;

  // Cofrinho (poupança) e categorias vêm do conjunto recente carregado.
  const savingsTxs = txs.filter((t) => t.savings);
  const categories = Array.from(
    new Set(
      txs
        .filter((t) => !t.savings)
        .map((t) => t.category?.trim())
        .filter((c): c is string => !!c),
    ),
  ).sort((a, b) => a.localeCompare(b));

  // Lista da carteira: filtrada no banco (cobre todo o histórico).
  const debouncedQ = useDebounced(q, 300);
  const filters = {
    q: debouncedQ,
    kind: kindF,
    scope: scopeF,
    category: catF,
    status: statusF,
    month: monthF,
  };
  const walletQuery = useWalletTransactions(filters);
  const listTxs = walletQuery.data ?? [];
  const filterActive = isWalletFilterActive({
    q,
    kind: kindF,
    scope: scopeF,
    category: catF,
    status: statusF,
    month: monthF,
  });

  // Ocultar é só visual: some da tela, sem apagar do sistema.
  const visibleTxs = listTxs.filter((t) => !hidden.has(t.id));
  const hiddenCount = listTxs.length - visibleTxs.length;

  function clearFilters() {
    setQ("");
    setKindF("all");
    setScopeF("all");
    setCatF("all");
    setStatusF("all");
    setMonthF("");
  }
  function hideOne(id: string) {
    persistHidden(new Set(hidden).add(id));
  }
  function hideAll() {
    const next = new Set(hidden);
    for (const t of visibleTxs) next.add(t.id);
    persistHidden(next);
  }

  // Gastos do mês agrupados por categoria (só despesas pagas; a vencer não conta).
  const byCategory = useMemo(() => {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const map = new Map<string, number>();
    for (const t of txs) {
      if (t.savings) continue; // cofrinho não é gasto do mês
      if (t.kind !== "expense") continue;
      if (!t.occurred_on.startsWith(ym)) continue;
      if (!t.paid_at) continue; // só entra depois de paga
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

      {/* Saldo em conta: acumulado real (todo o histórico), destacado. */}
      <div className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-accent/10 text-accent">
            <Landmark size={22} />
          </span>
          <div>
            <p className="text-xs text-zinc-500">Saldo em conta</p>
            {accountBalance.isError ? (
              <>
                <p className="text-2xl font-semibold tabular-nums text-danger">
                  —
                </p>
                <p className="mt-0.5 max-w-md text-[11px] text-danger/80">
                  Não consegui calcular. Rode a migração{" "}
                  <code>0025_account_balance.sql</code> no Supabase (SQL Editor)
                  e recarregue.
                </p>
              </>
            ) : (
              <>
                <p
                  className={`text-2xl font-semibold tabular-nums ${
                    (accountBalance.data ?? 0) >= 0 ? "text-white" : "text-danger"
                  }`}
                >
                  {formatCurrency(accountBalance.data ?? 0)}
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-600">
                  Saldo inicial{" "}
                  {formatCurrency(profile?.opening_balance_cents ?? 0)}
                  {profile?.opening_balance_on
                    ? ` desde ${formatDateBR(profile.opening_balance_on)}`
                    : ""}{" "}
                  + recebido − pago − guardado no cofrinho.
                </p>
                <p className="mt-1 text-[11px] text-zinc-500">
                  Com o cofrinho, seu patrimônio é{" "}
                  <span className="font-medium text-zinc-300">
                    {formatCurrency(
                      (accountBalance.data ?? 0) + (savingsTotal.data ?? 0),
                    )}
                  </span>
                  .
                </p>
              </>
            )}
          </div>
        </div>
        <button
          onClick={() => setObModalOpen(true)}
          className="btn-ghost self-start sm:self-auto"
        >
          <Pencil size={14} /> Ajustar saldo inicial
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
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
          label="A vencer (mês)"
          value={formatCurrency(summary.data?.upcoming_expense_cents ?? 0)}
          icon={<CalendarClock size={18} />}
        />
        <StatCard
          label="Resultado (mês)"
          value={formatCurrency(summary.data?.balance_cents ?? 0)}
          tone={(summary.data?.balance_cents ?? 0) >= 0 ? "success" : "danger"}
          icon={<Wallet size={18} />}
          hint={
            savedThisMonth > 0
              ? `já sem ${formatCurrency(savedThisMonth)} guardados`
              : undefined
          }
        />
        <StatCard
          label="Cofrinho"
          value={formatCurrency(savingsTotal.data ?? 0)}
          icon={<PiggyBank size={18} />}
          hint={
            savedThisMonth !== 0
              ? `${savedThisMonth > 0 ? "+" : "−"}${formatCurrency(
                  Math.abs(savedThisMonth),
                )} neste mês`
              : undefined
          }
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Lançamentos */}
        <div className="lg:col-span-2">
          <SectionCard
            title="Lançamentos recentes"
            action={
              listTxs.length > 0 ? (
                <div className="flex items-center gap-3 text-[11px]">
                  {hiddenCount > 0 && (
                    <button
                      onClick={showHidden}
                      className="flex items-center gap-1 text-zinc-500 transition hover:text-zinc-200"
                    >
                      <Eye size={13} /> Mostrar ocultos ({hiddenCount})
                    </button>
                  )}
                  {visibleTxs.length > 0 && (
                    <button
                      onClick={hideAll}
                      className="flex items-center gap-1 text-zinc-500 transition hover:text-zinc-200"
                      title="Limpa a lista da tela sem apagar nada — volta ao reiniciar"
                    >
                      <EyeOff size={13} /> Limpar da tela
                    </button>
                  )}
                </div>
              ) : undefined
            }
          >
            {!filterActive && !walletQuery.isLoading && listTxs.length === 0 ? (
              <EmptyState
                icon={<Wallet size={28} />}
                title="Nenhum lançamento ainda"
                hint="Clique em 'Novo lançamento' para detalhar uma receita ou despesa."
              />
            ) : (
              <>
                {/* Filtros */}
                <div className="mb-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search
                        size={14}
                        className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500"
                      />
                      <input
                        className="input pl-8"
                        placeholder="Buscar por descrição, categoria ou nota…"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                      />
                    </div>
                    {filterActive && (
                      <button
                        onClick={clearFilters}
                        className="btn-ghost shrink-0"
                        title="Limpar filtros"
                      >
                        <X size={14} /> Limpar
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex rounded-lg border border-white/10 p-0.5 text-xs">
                      {(
                        [
                          ["all", "Tudo"],
                          ["income", "Receitas"],
                          ["expense", "Despesas"],
                        ] as const
                      ).map(([v, label]) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => {
                            setKindF(v);
                            // Receita não tem "a pagar": zera a situação.
                            if (v === "income") setStatusF("all");
                          }}
                          className={cn(
                            "rounded-md px-2.5 py-1 transition-colors",
                            kindF === v
                              ? "bg-white/10 text-white"
                              : "text-zinc-400 hover:text-zinc-200",
                          )}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <select
                      aria-label="Situação de pagamento"
                      className="input !w-auto !py-1.5 text-xs"
                      value={statusF}
                      onChange={(e) => {
                        const v = e.target.value as "all" | "unpaid" | "paid";
                        setStatusF(v);
                        // Situação só vale para despesa: alinha o tipo.
                        if (v !== "all") setKindF("expense");
                      }}
                    >
                      <option value="all">Todas as situações</option>
                      <option value="unpaid">A pagar</option>
                      <option value="paid">Pagas</option>
                    </select>
                    <input
                      type="month"
                      aria-label="Filtrar por mês"
                      className="input !w-auto !py-1.5 text-xs"
                      value={monthF}
                      onChange={(e) => setMonthF(e.target.value)}
                    />
                    {monthF && (
                      <button
                        type="button"
                        onClick={() => setMonthF("")}
                        className="text-[11px] text-zinc-500 transition hover:text-zinc-200"
                      >
                        Mês: todos
                      </button>
                    )}
                    <select
                      aria-label="Escopo"
                      className="input !w-auto !py-1.5 text-xs"
                      value={scopeF}
                      onChange={(e) =>
                        setScopeF(
                          e.target.value as "all" | "personal" | "business",
                        )
                      }
                    >
                      <option value="all">Todos os escopos</option>
                      <option value="personal">Pessoal</option>
                      <option value="business">Cliente</option>
                    </select>
                    {categories.length > 0 && (
                      <select
                        aria-label="Categoria"
                        className="input !w-auto !py-1.5 text-xs"
                        value={catF}
                        onChange={(e) => setCatF(e.target.value)}
                      >
                        <option value="all">Todas as categorias</option>
                        {categories.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    )}
                    <span className="ml-auto text-[11px] text-zinc-600">
                      {listTxs.length}
                      {walletQuery.data && listTxs.length >= 1000 ? "+" : ""}{" "}
                      {listTxs.length === 1 ? "lançamento" : "lançamentos"}
                    </span>
                  </div>
                </div>

                {walletQuery.isLoading ? (
                  <Spinner />
                ) : listTxs.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 py-10 text-center">
                    <Filter size={26} className="text-zinc-600" />
                    <p className="text-sm text-zinc-400">
                      Nada encontrado com esses filtros
                    </p>
                    <button
                      onClick={clearFilters}
                      className="mt-1 inline-flex items-center gap-1 text-xs text-accent hover:text-accent-soft"
                    >
                      <X size={13} /> Limpar filtros
                    </button>
                  </div>
                ) : visibleTxs.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 py-10 text-center">
                    <EyeOff size={26} className="text-zinc-600" />
                    <p className="text-sm text-zinc-400">Lista limpa da tela</p>
                    <p className="max-w-xs text-xs text-zinc-600">
                      Nada foi apagado — os lançamentos continuam no financeiro e
                      voltam ao reiniciar o sistema.
                    </p>
                    <button
                      onClick={showHidden}
                      className="mt-1 inline-flex items-center gap-1 text-xs text-accent hover:text-accent-soft"
                    >
                      <Eye size={13} /> Mostrar agora
                    </button>
                  </div>
                ) : (
                  <ul className="divide-y divide-white/5">
                    {visibleTxs.map((t) => (
                      <TxRow
                        key={t.id}
                        t={t}
                        today={today}
                        onEdit={() => openEdit(t)}
                        onTogglePaid={(paid) =>
                          setPaid.mutate({ id: t.id, paid })
                        }
                        togglingPaid={
                          setPaid.isPending && setPaid.variables?.id === t.id
                        }
                        trailing={
                          <button
                            onClick={() => hideOne(t.id)}
                            aria-label="Ocultar da lista"
                            title="Ocultar da lista (não apaga — volta ao reiniciar)"
                            className="shrink-0 rounded-lg p-1.5 text-zinc-600 opacity-0 transition-opacity hover:text-zinc-200 group-hover:opacity-100"
                          >
                            <EyeOff size={15} />
                          </button>
                        }
                      />
                    ))}
                  </ul>
                )}
              </>
            )}
          </SectionCard>
        </div>

        {/* Gastos por categoria + Cofrinho */}
        <div className="space-y-6">
          <SectionCard title="Gastos por categoria (mês)">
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

          {/* Cofrinho */}
          <SectionCard
            title="Cofrinho"
            action={
              <span className="flex items-center gap-1.5 text-sm font-semibold text-accent">
                <PiggyBank size={15} />
                {formatCurrency(savingsTotal.data ?? 0)}
              </span>
            }
          >
            {savingsTxs.length === 0 ? (
              <EmptyState
                icon={<PiggyBank size={24} />}
                title="Cofrinho vazio"
                hint="No 'Novo lançamento', marque 'Guardar no Cofrinho'. O valor sai do saldo e passa a contar aqui."
              />
            ) : (
              <ul className="divide-y divide-white/5">
                {savingsTxs.map((t) => (
                  <TxRow
                    key={t.id}
                    t={t}
                    today={today}
                    onEdit={() => openEdit(t)}
                  />
                ))}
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
      <OpeningBalanceModal
        open={obModalOpen}
        onClose={() => setObModalOpen(false)}
        profile={profile}
      />
    </div>
  );
}
