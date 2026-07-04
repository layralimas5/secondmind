import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { endOfMonth, startOfMonth } from "date-fns";
import {
  addMonthsISO,
  recurrenceDates,
  RECURRENCE_HORIZON_MONTHS,
  type Transaction,
  type CreateTransactionInput,
  type UpdateTransactionInput,
  type FinanceSummary,
  type TransactionScope,
} from "@secondmind/shared";
import { supabase } from "@/lib/supabase";
import { todayISO } from "@/lib/format";

const KEY = ["transactions"] as const;

function toDateOnly(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** `scope` opcional: undefined = todas (dashboard); 'personal'/'business' filtra. */
export function useTransactions(limit = 100, scope?: TransactionScope) {
  return useQuery({
    queryKey: [...KEY, limit, scope ?? "all"],
    queryFn: async (): Promise<Transaction[]> => {
      let query = supabase
        .from("transactions")
        .select("*")
        .order("occurred_on", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(limit);
      if (scope) query = query.eq("scope", scope);
      const { data, error } = await query;
      if (error) throw error;
      return data as Transaction[];
    },
    // Revê periodicamente para que agendados "virem" do futuro para hoje.
    refetchInterval: 5 * 60_000,
  });
}

export interface WalletFilters {
  q: string;
  kind: "all" | "income" | "expense";
  scope: "all" | "personal" | "business";
  category: string; // "all" ou o nome exato
}

export function isWalletFilterActive(f: WalletFilters): boolean {
  return (
    f.q.trim() !== "" ||
    f.kind !== "all" ||
    f.scope !== "all" ||
    f.category !== "all"
  );
}

/**
 * Lançamentos da carteira (sem cofrinho) para a lista do financeiro, com filtro
 * aplicado NO BANCO — cobre todo o histórico. Sem filtro, traz os 200 recentes;
 * com filtro, amplia o teto para varrer o passado.
 */
export function useWalletTransactions(filters: WalletFilters) {
  const active = isWalletFilterActive(filters);
  return useQuery({
    queryKey: [...KEY, "wallet", filters],
    queryFn: async (): Promise<Transaction[]> => {
      let query = supabase
        .from("transactions")
        .select("*")
        .eq("savings", false)
        .order("occurred_on", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(active ? 1000 : 200);
      if (filters.kind !== "all") query = query.eq("kind", filters.kind);
      if (filters.scope !== "all") query = query.eq("scope", filters.scope);
      if (filters.category !== "all")
        query = query.eq("category", filters.category);
      const term = filters.q.trim().replace(/[,()%]/g, " ").trim();
      if (term)
        query = query.or(
          `description.ilike.%${term}%,category.ilike.%${term}%,notes.ilike.%${term}%`,
        );
      const { data, error } = await query;
      if (error) throw error;
      return data as Transaction[];
    },
    refetchInterval: 5 * 60_000,
  });
}

/** Resumo do mês atual (receitas, despesas, saldo). */
export function useMonthSummary(scope?: TransactionScope) {
  return useQuery({
    queryKey: [...KEY, "summary", "month", scope ?? "all"],
    queryFn: async (): Promise<FinanceSummary> => {
      const now = new Date();
      const start = toDateOnly(startOfMonth(now));
      const monthEnd = toDateOnly(endOfMonth(now));
      const today = todayISO();
      // Varre o mês inteiro (cofrinho fora) e separa o que já caiu (<= hoje) do
      // que ainda vai vencer (> hoje), para o saldo e a previsão do mês.
      let query = supabase
        .from("transactions")
        .select("kind,amount_cents,occurred_on")
        .eq("savings", false)
        .gte("occurred_on", start)
        .lte("occurred_on", monthEnd);
      if (scope) query = query.eq("scope", scope);
      const { data, error } = await query;
      if (error) throw error;

      let income = 0;
      let expense = 0;
      let upcomingExpense = 0;
      for (const t of data as Pick<
        Transaction,
        "kind" | "amount_cents" | "occurred_on"
      >[]) {
        const realized = t.occurred_on <= today;
        if (t.kind === "income") {
          if (realized) income += t.amount_cents;
        } else {
          if (realized) expense += t.amount_cents;
          else upcomingExpense += t.amount_cents;
        }
      }
      return {
        period_start: start,
        period_end: monthEnd,
        income_cents: income,
        expense_cents: expense,
        balance_cents: income - expense,
        upcoming_expense_cents: upcomingExpense,
      };
    },
    // "hoje" muda com o tempo: recalcula sozinho para incluir agendados vencidos.
    refetchInterval: 5 * 60_000,
  });
}

/** Total guardado no cofrinho (depósitos − retiradas), até hoje. */
export function useSavingsTotal() {
  return useQuery({
    queryKey: [...KEY, "savings-total"],
    queryFn: async (): Promise<number> => {
      const today = todayISO();
      const { data, error } = await supabase
        .from("transactions")
        .select("kind,amount_cents")
        .eq("savings", true)
        .lte("occurred_on", today);
      if (error) throw error;
      let total = 0;
      for (const t of data as Pick<Transaction, "kind" | "amount_cents">[]) {
        total += t.kind === "income" ? t.amount_cents : -t.amount_cents;
      }
      return total;
    },
    refetchInterval: 5 * 60_000,
  });
}

export function useCreateTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateTransactionInput): Promise<Transaction> => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Sessão expirada.");

      const recurrence = input.recurrence ?? "none";

      // Lançamento único (sem recorrência): comportamento original.
      if (recurrence === "none") {
        const { recurrence: _r, recurrence_until: _u, ...rest } = input;
        const { data, error } = await supabase
          .from("transactions")
          .insert({ ...rest, user_id: user.id, recurrence: "none" })
          .select()
          .single();
        if (error) throw error;
        return data as Transaction;
      }

      // Recorrência: materializa a série até o horizonte, ligada por um group.
      const group = crypto.randomUUID();
      const until = input.recurrence_until ?? null;
      const throughOn = addMonthsISO(
        input.occurred_on,
        RECURRENCE_HORIZON_MONTHS[recurrence],
      );
      const dates = recurrenceDates({
        startOn: input.occurred_on,
        recurrence,
        until,
        throughOn,
      });
      const { recurrence: _r, recurrence_until: _u, occurred_on: _o, ...rest } =
        input;
      const rows = dates.map((occurred_on) => ({
        ...rest,
        user_id: user.id,
        occurred_on,
        recurrence,
        recurrence_group: group,
        recurrence_until: until,
      }));
      const { data, error } = await supabase
        .from("transactions")
        .insert(rows)
        .select();
      if (error) throw error;
      const list = (data as Transaction[]) ?? [];
      return list[0] as Transaction;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useUpdateTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: UpdateTransactionInput;
    }): Promise<Transaction> => {
      const { data, error } = await supabase
        .from("transactions")
        .update(patch)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data as Transaction;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useDeleteTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      const { error } = await supabase.from("transactions").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

/**
 * Exclui uma série recorrente deste lançamento em diante (occurred_on >= from),
 * preservando o histórico já ocorrido.
 */
export function useDeleteTransactionSeries() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      group,
      from,
    }: {
      group: string;
      from: string;
    }): Promise<void> => {
      const { error } = await supabase
        .from("transactions")
        .delete()
        .eq("recurrence_group", group)
        .gte("occurred_on", from);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}
