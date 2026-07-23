import { z } from "zod";
import { type Goal, goalProgress } from "./goal.js";

/** Situação de um objetivo (mesmos estados de uma meta). */
export const ObjectiveStatus = z.enum(["active", "done", "paused"]);
export type ObjectiveStatus = z.infer<typeof ObjectiveStatus>;

export const OBJECTIVE_STATUS_LABELS: Record<ObjectiveStatus, string> = {
  active: "Em andamento",
  done: "Concluído",
  paused: "Pausado",
};

export const OBJECTIVE_STATUSES: ObjectiveStatus[] = [
  "active",
  "done",
  "paused",
];

/**
 * Objetivo = direção qualitativa e aspiracional (o "onde chegar" / o porquê).
 * Não tem número próprio: seu progresso vem da média das metas vinculadas.
 */
export const ObjectiveSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  title: z.string().min(1).max(200),
  description: z.string().max(5000).nullable().default(null),
  category: z.string().max(60).nullable().default(null),
  status: ObjectiveStatus.default("active"),
  target_date: z.string().date().nullable().default(null),
  created_at: z.string().datetime({ offset: true }),
  updated_at: z.string().datetime({ offset: true }),
});
export type Objective = z.infer<typeof ObjectiveSchema>;

/** Campos editáveis de um objetivo (create e patch). */
export const ObjectiveInput = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(5000).nullable().optional(),
  category: z.string().max(60).nullable().optional(),
  status: ObjectiveStatus.optional(),
  target_date: z.string().date().nullable().optional(),
});
export type ObjectiveInput = z.infer<typeof ObjectiveInput>;

/**
 * Progresso de um objetivo (0..100): média do progresso das metas vinculadas.
 * Concluído → 100; sem metas → 0 (nada a medir ainda).
 */
export function objectiveProgress(
  objective: Pick<Objective, "id" | "status">,
  goals: Goal[],
): number {
  if (objective.status === "done") return 100;
  const linked = goals.filter((g) => g.objective_id === objective.id);
  if (linked.length === 0) return 0;
  const sum = linked.reduce((acc, g) => acc + goalProgress(g), 0);
  return Math.round(sum / linked.length);
}
