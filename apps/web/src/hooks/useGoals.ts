import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Goal, GoalInput } from "@secondmind/shared";
import { supabase } from "@/lib/supabase";

const KEY = ["goals"] as const;

async function currentUserId(): Promise<string> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Sessão expirada.");
  return user.id;
}

export function useGoals() {
  return useQuery({
    queryKey: KEY,
    queryFn: async (): Promise<Goal[]> => {
      const { data, error } = await supabase
        .from("goals")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Goal[];
    },
  });
}

function inputToRow(input: Partial<GoalInput>) {
  const row: Record<string, unknown> = {};
  if (input.title !== undefined) row.title = input.title.trim();
  if (input.objective_id !== undefined)
    row.objective_id = input.objective_id ?? null;
  if (input.description !== undefined)
    row.description = input.description?.trim() || null;
  if (input.category !== undefined)
    row.category = input.category?.trim() || null;
  if (input.status !== undefined) row.status = input.status;
  if (input.progress !== undefined) row.progress = input.progress;
  if (input.current_value !== undefined)
    row.current_value = input.current_value ?? null;
  if (input.target_value !== undefined)
    row.target_value = input.target_value ?? null;
  if (input.unit !== undefined) row.unit = input.unit?.trim() || null;
  if (input.target_date !== undefined)
    row.target_date = input.target_date ?? null;
  return row;
}

export function useCreateGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: GoalInput): Promise<Goal> => {
      const userId = await currentUserId();
      const { data, error } = await supabase
        .from("goals")
        .insert({ user_id: userId, ...inputToRow(input) })
        .select()
        .single();
      if (error) throw error;
      return data as Goal;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

/** Atualiza campos de uma meta (patch parcial — serve para o modal e ações rápidas). */
export function useUpdateGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: Partial<GoalInput>;
    }): Promise<Goal> => {
      const { data, error } = await supabase
        .from("goals")
        .update(inputToRow(patch))
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data as Goal;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useDeleteGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      const { error } = await supabase.from("goals").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}
