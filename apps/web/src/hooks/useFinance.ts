import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { endOfMonth, startOfMonth } from "date-fns";
import type {
  Transaction,
  CreateTransactionInput,
  UpdateTransactionInput,
  FinanceSummary,
  TransactionScope,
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

/** Resumo do mês atual (receitas, despesas, saldo). */
export function useMonthSummary(scope?: TransactionScope) {
  return useQuery({
    queryKey: [...KEY, "summary", "month", scope ?? "all"],
    queryFn: async (): Promise<FinanceSummary> => {
      const now = new Date();
      const start = toDateOnly(startOfMonth(now));
      const monthEnd = toDateOnly(endOfMonth(now));
      // Conta só até HOJE: valores com data futura entram no total apenas
      // quando a data do recebimento chegar (não "puxam" o saldo antes).
      const today = todayISO();
      const end = today < monthEnd ? today : monthEnd;
      let query = supabase
        .from("transactions")
        .select("kind,amount_cents")
        .gte("occurred_on", start)
        .lte("occurred_on", end);
      if (scope) query = query.eq("scope", scope);
      const { data, error } = await query;
      if (error) throw error;

      let income = 0;
      let expense = 0;
      for (const t of data as Pick<Transaction, "kind" | "amount_cents">[]) {
        if (t.kind === "income") income += t.amount_cents;
        else expense += t.amount_cents;
      }
      return {
        period_start: start,
        period_end: end,
        income_cents: income,
        expense_cents: expense,
        balance_cents: income - expense,
      };
    },
    // "hoje" muda com o tempo: recalcula sozinho para incluir agendados vencidos.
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
      const { data, error } = await supabase
        .from("transactions")
        .insert({ ...input, user_id: user.id })
        .select()
        .single();
      if (error) throw error;
      return data as Transaction;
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
