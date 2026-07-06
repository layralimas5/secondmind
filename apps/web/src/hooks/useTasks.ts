import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  Task,
  TaskStatus,
  CreateTaskInput,
  UpdateTaskInput,
  Subtask,
  SubtaskDraft,
} from "@secondmind/shared";
import { supabase } from "@/lib/supabase";

const KEY = ["tasks"] as const;
const SUBTASKS_KEY = ["subtasks"] as const;

async function currentUserId(): Promise<string> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Sessão expirada.");
  return user.id;
}

export function useTasks() {
  return useQuery({
    queryKey: KEY,
    queryFn: async (): Promise<Task[]> => {
      const { data, error } = await supabase
        .from("tasks")
        .select("*")
        .order("status", { ascending: true })
        .order("due_date", { ascending: true, nullsFirst: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Task[];
    },
  });
}

/** Tarefas vinculadas a um cliente (todas as dele, com ou sem projeto). */
export function useClientTasks(clientId?: string) {
  return useQuery({
    queryKey: [...KEY, "client", clientId ?? null],
    enabled: Boolean(clientId),
    queryFn: async (): Promise<Task[]> => {
      const { data, error } = await supabase
        .from("tasks")
        .select("*")
        .eq("client_id", clientId!)
        .order("status", { ascending: true })
        .order("due_date", { ascending: true, nullsFirst: false });
      if (error) throw error;
      return data as Task[];
    },
  });
}

/** Tarefas vinculadas a um projeto específico. */
export function useProjectTasks(projectId?: string) {
  return useQuery({
    queryKey: [...KEY, "project", projectId ?? null],
    enabled: Boolean(projectId),
    queryFn: async (): Promise<Task[]> => {
      const { data, error } = await supabase
        .from("tasks")
        .select("*")
        .eq("project_id", projectId!)
        .order("status", { ascending: true })
        .order("due_date", { ascending: true, nullsFirst: false });
      if (error) throw error;
      return data as Task[];
    },
  });
}

export function useCreateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateTaskInput): Promise<Task> => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Sessão expirada.");
      const { data, error } = await supabase
        .from("tasks")
        .insert({ ...input, user_id: user.id })
        .select()
        .single();
      if (error) throw error;
      return data as Task;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useUpdateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: UpdateTaskInput;
    }): Promise<Task> => {
      const { data, error } = await supabase
        .from("tasks")
        .update(patch)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data as Task;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useToggleTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (task: Task): Promise<void> => {
      const done = task.status === "done";
      const next: TaskStatus = done ? "todo" : "done";
      const { error } = await supabase
        .from("tasks")
        .update({
          status: next,
          completed_at: done ? null : new Date().toISOString(),
        })
        .eq("id", task.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useDeleteTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      const { error } = await supabase.from("tasks").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

/** Subtarefas de UMA tarefa (usado ao editar no formulário). */
export function useSubtasks(taskId?: string) {
  return useQuery({
    queryKey: [...SUBTASKS_KEY, taskId ?? null],
    enabled: Boolean(taskId),
    queryFn: async (): Promise<Subtask[]> => {
      const { data, error } = await supabase
        .from("task_subtasks")
        .select("*")
        .eq("task_id", taskId!)
        .order("position", { ascending: true });
      if (error) throw error;
      return data as Subtask[];
    },
  });
}

/** Todas as subtarefas do usuário (para mostrar progresso na lista). */
export function useAllSubtasks() {
  return useQuery({
    queryKey: [...SUBTASKS_KEY, "all"],
    queryFn: async (): Promise<Pick<Subtask, "task_id" | "done">[]> => {
      const { data, error } = await supabase
        .from("task_subtasks")
        .select("task_id,done");
      if (error) throw error;
      return data as Pick<Subtask, "task_id" | "done">[];
    },
  });
}

/**
 * Salva o checklist de uma tarefa por substituição: apaga os itens atuais e
 * insere a lista nova (mantém a ordem). Simples e consistente para listas
 * pequenas editadas dentro do formulário.
 */
export function useReplaceSubtasks() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      taskId,
      items,
    }: {
      taskId: string;
      items: SubtaskDraft[];
    }): Promise<void> => {
      const userId = await currentUserId();
      const { error: delError } = await supabase
        .from("task_subtasks")
        .delete()
        .eq("task_id", taskId);
      if (delError) throw delError;
      const clean = items
        .map((it, i) => ({ ...it, title: it.title.trim(), position: i }))
        .filter((it) => it.title.length > 0);
      if (clean.length > 0) {
        const rows = clean.map((it) => ({
          user_id: userId,
          task_id: taskId,
          title: it.title,
          done: it.done,
          position: it.position,
        }));
        const { error } = await supabase.from("task_subtasks").insert(rows);
        if (error) throw error;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: SUBTASKS_KEY }),
  });
}
