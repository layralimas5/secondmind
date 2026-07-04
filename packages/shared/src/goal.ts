import { z } from "zod";

/** Situação de uma meta. */
export const GoalStatus = z.enum(["active", "done", "paused"]);
export type GoalStatus = z.infer<typeof GoalStatus>;

export const GOAL_STATUS_LABELS: Record<GoalStatus, string> = {
  active: "Em andamento",
  done: "Concluída",
  paused: "Pausada",
};

export const GOAL_STATUSES: GoalStatus[] = ["active", "done", "paused"];

export const GoalSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  title: z.string().min(1).max(200),
  description: z.string().max(5000).nullable().default(null),
  category: z.string().max(60).nullable().default(null),
  status: GoalStatus.default("active"),
  progress: z.number().int().min(0).max(100).default(0),
  target_date: z.string().date().nullable().default(null),
  created_at: z.string().datetime({ offset: true }),
  updated_at: z.string().datetime({ offset: true }),
});
export type Goal = z.infer<typeof GoalSchema>;

/** Campos editáveis de uma meta (usado no create e no patch). */
export const GoalInput = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(5000).nullable().optional(),
  category: z.string().max(60).nullable().optional(),
  status: GoalStatus.optional(),
  progress: z.number().int().min(0).max(100).optional(),
  target_date: z.string().date().nullable().optional(),
});
export type GoalInput = z.infer<typeof GoalInput>;
