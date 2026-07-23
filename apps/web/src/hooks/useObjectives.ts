import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Objective, ObjectiveInput } from "@secondmind/shared";
import { supabase } from "@/lib/supabase";

const KEY = ["objectives"] as const;

async function currentUserId(): Promise<string> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Sessão expirada.");
  return user.id;
}

export function useObjectives() {
  return useQuery({
    queryKey: KEY,
    queryFn: async (): Promise<Objective[]> => {
      const { data, error } = await supabase
        .from("objectives")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Objective[];
    },
  });
}

function inputToRow(input: Partial<ObjectiveInput>) {
  const row: Record<string, unknown> = {};
  if (input.title !== undefined) row.title = input.title.trim();
  if (input.description !== undefined)
    row.description = input.description?.trim() || null;
  if (input.category !== undefined)
    row.category = input.category?.trim() || null;
  if (input.status !== undefined) row.status = input.status;
  if (input.target_date !== undefined)
    row.target_date = input.target_date ?? null;
  return row;
}

export function useCreateObjective() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: ObjectiveInput): Promise<Objective> => {
      const userId = await currentUserId();
      const { data, error } = await supabase
        .from("objectives")
        .insert({ user_id: userId, ...inputToRow(input) })
        .select()
        .single();
      if (error) throw error;
      return data as Objective;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useUpdateObjective() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: Partial<ObjectiveInput>;
    }): Promise<Objective> => {
      const { data, error } = await supabase
        .from("objectives")
        .update(inputToRow(patch))
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data as Objective;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

/**
 * Apaga o objetivo. As metas vinculadas NÃO são apagadas — o banco só zera o
 * vínculo (on delete set null). Revalidamos metas para refletir isso na tela.
 */
export function useDeleteObjective() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      const { error } = await supabase
        .from("objectives")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY });
      qc.invalidateQueries({ queryKey: ["goals"] });
    },
  });
}
