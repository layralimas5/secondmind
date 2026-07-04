import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  Venture,
  VentureInput,
  VentureMilestone,
  VentureStage,
} from "@secondmind/shared";
import { supabase } from "@/lib/supabase";

async function currentUserId(): Promise<string> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Sessão expirada.");
  return user.id;
}

/** Todos os projetos (ventures) do usuário. */
export function useVentures() {
  return useQuery({
    queryKey: ["ventures"],
    queryFn: async (): Promise<Venture[]> => {
      const { data, error } = await supabase
        .from("ventures")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Venture[];
    },
  });
}

export function useVenture(id: string) {
  return useQuery({
    queryKey: ["venture", id],
    enabled: Boolean(id),
    queryFn: async (): Promise<Venture | null> => {
      const { data, error } = await supabase
        .from("ventures")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data as Venture | null;
    },
  });
}

/** Milestones de um venture (ordenadas). */
export function useMilestones(ventureId: string) {
  return useQuery({
    queryKey: ["venture-milestones", ventureId],
    enabled: Boolean(ventureId),
    queryFn: async (): Promise<VentureMilestone[]> => {
      const { data, error } = await supabase
        .from("venture_milestones")
        .select("*")
        .eq("venture_id", ventureId)
        .order("position", { ascending: true })
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data as VentureMilestone[];
    },
  });
}

/** Todas as milestones do usuário (para o progresso no kanban/visão geral). */
export function useAllMilestones() {
  return useQuery({
    queryKey: ["venture-milestones", "all"],
    queryFn: async (): Promise<VentureMilestone[]> => {
      const { data, error } = await supabase
        .from("venture_milestones")
        .select("id,venture_id,done");
      if (error) throw error;
      return data as VentureMilestone[];
    },
  });
}

function inputToRow(input: VentureInput) {
  return {
    name: input.name.trim(),
    description: input.description?.trim() || null,
    stage: input.stage,
    kind: input.kind,
    priority: input.priority,
    repo_url: input.repo_url?.trim() || null,
    live_url: input.live_url?.trim() || null,
    links: input.links ?? [],
    tech_stack: input.tech_stack,
    notes: input.notes?.trim() || null,
    started_on: input.started_on,
    target_date: input.target_date ?? null,
  };
}

export function useCreateVenture() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: VentureInput): Promise<Venture> => {
      const userId = await currentUserId();
      const { data, error } = await supabase
        .from("ventures")
        .insert({ user_id: userId, ...inputToRow(input) })
        .select()
        .single();
      if (error) throw error;
      return data as Venture;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ventures"] }),
  });
}

export function useUpdateVenture() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      input,
    }: {
      id: string;
      input: VentureInput;
    }): Promise<Venture> => {
      const { data, error } = await supabase
        .from("ventures")
        .update(inputToRow(input))
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data as Venture;
    },
    onSuccess: (v) => {
      qc.invalidateQueries({ queryKey: ["ventures"] });
      qc.invalidateQueries({ queryKey: ["venture", v.id] });
    },
  });
}

/** Move um venture de estágio (drag no kanban). */
export function useUpdateVentureStage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      stage,
    }: {
      id: string;
      stage: VentureStage;
    }): Promise<void> => {
      const { error } = await supabase
        .from("ventures")
        .update({ stage })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, { id }) => {
      qc.invalidateQueries({ queryKey: ["ventures"] });
      qc.invalidateQueries({ queryKey: ["venture", id] });
    },
  });
}

export function useDeleteVenture() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      const { error } = await supabase.from("ventures").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ventures"] });
      qc.invalidateQueries({ queryKey: ["venture-milestones"] });
    },
  });
}

const invalidateMilestones = (
  qc: ReturnType<typeof useQueryClient>,
  ventureId: string,
) => {
  qc.invalidateQueries({ queryKey: ["venture-milestones", ventureId] });
  qc.invalidateQueries({ queryKey: ["venture-milestones", "all"] });
};

export function useAddMilestone(ventureId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      title,
      position,
    }: {
      title: string;
      position: number;
    }): Promise<void> => {
      const userId = await currentUserId();
      const { error } = await supabase.from("venture_milestones").insert({
        user_id: userId,
        venture_id: ventureId,
        title: title.trim(),
        position,
      });
      if (error) throw error;
    },
    onSuccess: () => invalidateMilestones(qc, ventureId),
  });
}

export function useUpdateMilestone(ventureId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      title,
    }: {
      id: string;
      title: string;
    }): Promise<void> => {
      const { error } = await supabase
        .from("venture_milestones")
        .update({ title: title.trim() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => invalidateMilestones(qc, ventureId),
  });
}

export function useToggleMilestone(ventureId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (milestone: VentureMilestone): Promise<void> => {
      const { error } = await supabase
        .from("venture_milestones")
        .update({ done: !milestone.done })
        .eq("id", milestone.id);
      if (error) throw error;
    },
    onSuccess: () => invalidateMilestones(qc, ventureId),
  });
}

export function useDeleteMilestone(ventureId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      const { error } = await supabase
        .from("venture_milestones")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => invalidateMilestones(qc, ventureId),
  });
}

/** Reordena as etapas: grava a posição de cada id conforme a ordem recebida. */
export function useReorderMilestones(ventureId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (orderedIds: string[]): Promise<void> => {
      await Promise.all(
        orderedIds.map((id, index) =>
          supabase
            .from("venture_milestones")
            .update({ position: index })
            .eq("id", id),
        ),
      );
    },
    onMutate: async (orderedIds) => {
      const key = ["venture-milestones", ventureId];
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<VentureMilestone[]>(key);
      if (prev) {
        const byId = new Map(prev.map((m) => [m.id, m]));
        const next = orderedIds
          .map((id, index) => {
            const m = byId.get(id);
            return m ? { ...m, position: index } : null;
          })
          .filter((m): m is VentureMilestone => m != null);
        qc.setQueryData(key, next);
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev)
        qc.setQueryData(["venture-milestones", ventureId], ctx.prev);
    },
    onSettled: () => invalidateMilestones(qc, ventureId),
  });
}
