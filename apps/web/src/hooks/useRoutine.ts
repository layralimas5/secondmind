import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format, subDays } from "date-fns";
import {
  DEFAULT_ROUTINE,
  type RoutineItem,
  type RoutineItemInput,
  type RoutineLog,
} from "@secondmind/shared";
import { supabase } from "@/lib/supabase";
import { todayISO } from "@/lib/format";

const ITEMS_KEY = ["routine", "items"] as const;
const LOGS_KEY = ["routine", "logs", "today"] as const;
const HISTORY_KEY = ["routine", "logs", "history"] as const;

async function currentUserId(): Promise<string> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Sessão expirada.");
  return user.id;
}

export function useRoutineItems() {
  return useQuery({
    queryKey: ITEMS_KEY,
    queryFn: async (): Promise<RoutineItem[]> => {
      const { data, error } = await supabase
        .from("routine_items")
        .select("*")
        .eq("active", true)
        .order("sort", { ascending: true })
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data as RoutineItem[];
    },
  });
}

/** Logs de HOJE: retorna o conjunto de item_ids concluídos hoje. */
export function useRoutineToday() {
  return useQuery({
    queryKey: LOGS_KEY,
    queryFn: async (): Promise<Set<string>> => {
      const { data, error } = await supabase
        .from("routine_logs")
        .select("item_id, done")
        .eq("log_date", todayISO());
      if (error) throw error;
      const set = new Set<string>();
      for (const r of data as Pick<RoutineLog, "item_id" | "done">[]) {
        if (r.done) set.add(r.item_id);
      }
      return set;
    },
  });
}

/**
 * Histórico dos últimos `days` dias: mapa data(yyyy-MM-dd) → conjunto de
 * item_ids concluídos. Base para sequências (streaks) e constância.
 */
export function useRoutineHistory(days = 30) {
  return useQuery({
    queryKey: [...HISTORY_KEY, days],
    queryFn: async (): Promise<Map<string, Set<string>>> => {
      const start = format(subDays(new Date(), days - 1), "yyyy-MM-dd");
      const { data, error } = await supabase
        .from("routine_logs")
        .select("item_id, log_date, done")
        .gte("log_date", start)
        .eq("done", true);
      if (error) throw error;
      const map = new Map<string, Set<string>>();
      for (const r of data as Pick<
        RoutineLog,
        "item_id" | "log_date" | "done"
      >[]) {
        const set = map.get(r.log_date) ?? new Set<string>();
        set.add(r.item_id);
        map.set(r.log_date, set);
      }
      return map;
    },
  });
}

export function useToggleRoutine() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      itemId,
      done,
    }: {
      itemId: string;
      done: boolean;
    }): Promise<void> => {
      const userId = await currentUserId();
      const { error } = await supabase.from("routine_logs").upsert(
        {
          user_id: userId,
          item_id: itemId,
          log_date: todayISO(),
          done,
        },
        { onConflict: "user_id,item_id,log_date" },
      );
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["routine", "logs"] }),
  });
}

function inputToRow(input: Partial<RoutineItemInput>) {
  const row: Record<string, unknown> = {};
  if (input.title !== undefined) row.title = input.title.trim();
  if (input.icon !== undefined) row.icon = input.icon ?? null;
  if (input.period !== undefined) row.period = input.period;
  if (input.days_of_week !== undefined) row.days_of_week = input.days_of_week;
  if (input.sort !== undefined) row.sort = input.sort;
  return row;
}

export function useCreateRoutineItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: RoutineItemInput): Promise<RoutineItem> => {
      const userId = await currentUserId();
      const { data, error } = await supabase
        .from("routine_items")
        .insert({ user_id: userId, ...inputToRow(input) })
        .select()
        .single();
      if (error) throw error;
      return data as RoutineItem;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ITEMS_KEY }),
  });
}

export function useUpdateRoutineItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: Partial<RoutineItemInput>;
    }): Promise<void> => {
      const { error } = await supabase
        .from("routine_items")
        .update(inputToRow(patch))
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ITEMS_KEY }),
  });
}

/** Persiste a nova ordem: grava sort = índice para cada id, na ordem dada. */
export function useReorderRoutine() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (orderedIds: string[]): Promise<void> => {
      await Promise.all(
        orderedIds.map((id, i) =>
          supabase.from("routine_items").update({ sort: i }).eq("id", id),
        ),
      );
    },
    onMutate: async (orderedIds) => {
      // Otimista: reordena a lista em cache na hora para o drag não "piscar".
      await qc.cancelQueries({ queryKey: ITEMS_KEY });
      const prev = qc.getQueryData<RoutineItem[]>(ITEMS_KEY);
      if (prev) {
        const byId = new Map(prev.map((i) => [i.id, i]));
        const next = orderedIds
          .map((id, i) => {
            const item = byId.get(id);
            return item ? { ...item, sort: i } : null;
          })
          .filter((i): i is RoutineItem => i != null);
        qc.setQueryData(ITEMS_KEY, next);
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(ITEMS_KEY, ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ITEMS_KEY }),
  });
}

export function useDeleteRoutineItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      const { error } = await supabase
        .from("routine_items")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ITEMS_KEY }),
  });
}

/** Cria a rotina inicial sugerida (saúde, leitura, devocional). */
export function useSeedRoutine() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<void> => {
      const userId = await currentUserId();
      const rows = DEFAULT_ROUTINE.map((r, i) => ({
        user_id: userId,
        title: r.title,
        icon: r.icon,
        period: r.period,
        sort: i,
      }));
      const { error } = await supabase.from("routine_items").insert(rows);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ITEMS_KEY }),
  });
}
