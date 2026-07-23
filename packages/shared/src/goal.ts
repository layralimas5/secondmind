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

/**
 * Meta = alvo mensurável (o "quanto/quando"). Pode pertencer a um objetivo
 * e guardar valor atual/alvo/unidade; nesse caso o progresso é calculado.
 */
export const GoalSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  objective_id: z.string().uuid().nullable().default(null),
  title: z.string().min(1).max(200),
  description: z.string().max(5000).nullable().default(null),
  category: z.string().max(60).nullable().default(null),
  status: GoalStatus.default("active"),
  progress: z.number().int().min(0).max(100).default(0),
  current_value: z.number().nullable().default(null),
  target_value: z.number().nullable().default(null),
  unit: z.string().max(20).nullable().default(null),
  target_date: z.string().date().nullable().default(null),
  created_at: z.string().datetime({ offset: true }),
  updated_at: z.string().datetime({ offset: true }),
});
export type Goal = z.infer<typeof GoalSchema>;

/** Campos editáveis de uma meta (usado no create e no patch). */
export const GoalInput = z.object({
  title: z.string().min(1).max(200),
  objective_id: z.string().uuid().nullable().optional(),
  description: z.string().max(5000).nullable().optional(),
  category: z.string().max(60).nullable().optional(),
  status: GoalStatus.optional(),
  progress: z.number().int().min(0).max(100).optional(),
  current_value: z.number().nullable().optional(),
  target_value: z.number().nullable().optional(),
  unit: z.string().max(20).nullable().optional(),
  target_date: z.string().date().nullable().optional(),
});
export type GoalInput = z.infer<typeof GoalInput>;

/** Uma meta é "mensurável" quando tem valor-alvo positivo. */
export function isMeasurable(
  goal: Pick<Goal, "target_value">,
): boolean {
  return goal.target_value != null && goal.target_value > 0;
}

/**
 * Progresso efetivo (0..100) de uma meta:
 * - concluída → 100;
 * - mensurável → atual ÷ alvo (limitado a 0..100);
 * - caso contrário → progresso manual.
 */
export function goalProgress(
  goal: Pick<
    Goal,
    "status" | "progress" | "current_value" | "target_value"
  >,
): number {
  if (goal.status === "done") return 100;
  if (isMeasurable(goal) && goal.current_value != null) {
    const pct = (goal.current_value / goal.target_value!) * 100;
    return Math.max(0, Math.min(100, Math.round(pct)));
  }
  return goal.progress;
}
