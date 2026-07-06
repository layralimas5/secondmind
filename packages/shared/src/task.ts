import { z } from "zod";

export const TaskStatus = z.enum(["todo", "in_progress", "done"]);
export type TaskStatus = z.infer<typeof TaskStatus>;

export const TaskPriority = z.enum(["low", "medium", "high", "urgent"]);
export type TaskPriority = z.infer<typeof TaskPriority>;

/** Linha como vive no banco (snake_case, igual ao Postgres/Supabase). */
export const TaskSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  title: z.string().min(1).max(280),
  description: z.string().max(5000).nullable().default(null),
  status: TaskStatus.default("todo"),
  priority: TaskPriority.default("medium"),
  category: z.string().max(60).nullable().default(null),
  // Vínculo opcional com o CRM (tarefa "de cliente"). project_id implica client_id.
  client_id: z.string().uuid().nullable().default(null),
  project_id: z.string().uuid().nullable().default(null),
  start_date: z.string().datetime({ offset: true }).nullable().default(null),
  due_date: z.string().datetime({ offset: true }).nullable().default(null),
  estimated_minutes: z.number().int().nonnegative().nullable().default(null),
  completed_at: z.string().datetime({ offset: true }).nullable().default(null),
  created_at: z.string().datetime({ offset: true }),
  updated_at: z.string().datetime({ offset: true }),
});
export type Task = z.infer<typeof TaskSchema>;

/** Payload aceito ao criar uma task (servidor preenche o resto). */
export const CreateTaskSchema = z.object({
  title: z.string().min(1).max(280),
  description: z.string().max(5000).nullable().optional(),
  status: TaskStatus.optional(),
  priority: TaskPriority.optional(),
  category: z.string().max(60).nullable().optional(),
  client_id: z.string().uuid().nullable().optional(),
  project_id: z.string().uuid().nullable().optional(),
  start_date: z.string().datetime({ offset: true }).nullable().optional(),
  due_date: z.string().datetime({ offset: true }).nullable().optional(),
  estimated_minutes: z.number().int().nonnegative().nullable().optional(),
});
export type CreateTaskInput = z.infer<typeof CreateTaskSchema>;

export const UpdateTaskSchema = CreateTaskSchema.partial().extend({
  completed_at: z.string().datetime({ offset: true }).nullable().optional(),
});
export type UpdateTaskInput = z.infer<typeof UpdateTaskSchema>;

/** Subtarefa (item de checklist dentro de uma tarefa). */
export const SubtaskSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  task_id: z.string().uuid(),
  title: z.string().min(1).max(280),
  done: z.boolean().default(false),
  position: z.number().int().default(0),
  created_at: z.string().datetime({ offset: true }),
  updated_at: z.string().datetime({ offset: true }),
});
export type Subtask = z.infer<typeof SubtaskSchema>;

/** Item de checklist ainda não persistido (usado no formulário). */
export interface SubtaskDraft {
  title: string;
  done: boolean;
}
