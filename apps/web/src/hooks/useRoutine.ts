import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  DEFAULT_ROUTINE,
  type RoutineItem,
  type RoutineLog,
} from "@secondmind/shared";
import { supabase } from "@/lib/supabase";
import { todayISO } from "@/lib/format";

const ITEMS_KEY = ["routine", "items"] as const;
const LOGS_KEY = ["routine", "logs", "today"] as const;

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

export function useCreateRoutineItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (title: string): Promise<RoutineItem> => {
      const userId = await currentUserId();
      const { data, error } = await supabase
        .from("routine_items")
        .insert({ user_id: userId, title })
        .select()
        .single();
      if (error) throw error;
      return data as RoutineItem;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ITEMS_KEY }),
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
        sort: i,
      }));
      const { error } = await supabase.from("routine_items").insert(rows);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ITEMS_KEY }),
  });
}
