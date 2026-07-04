import { z } from "zod";

/**
 * Venture = um projeto/produto SEU em desenvolvimento (SaaS, app, site…).
 * Diferente de `Project` (projeto de cliente, com cobranças): aqui o foco é
 * acompanhar o andamento do que você está construindo.
 */

/** Estágio no funil de desenvolvimento (colunas do kanban). */
export const VentureStage = z.enum([
  "idea",
  "building",
  "testing",
  "live",
  "paused",
]);
export type VentureStage = z.infer<typeof VentureStage>;

export const VENTURE_STAGE_LABELS: Record<VentureStage, string> = {
  idea: "Ideia",
  building: "Em desenvolvimento",
  testing: "Em testes",
  live: "No ar",
  paused: "Pausado",
};

/** Ordem das colunas no kanban. */
export const VENTURE_STAGES: VentureStage[] = [
  "idea",
  "building",
  "testing",
  "live",
  "paused",
];

/** Tipo de produto. */
export const VentureKind = z.enum([
  "saas",
  "app",
  "website",
  "mobile",
  "other",
]);
export type VentureKind = z.infer<typeof VentureKind>;

export const VENTURE_KIND_LABELS: Record<VentureKind, string> = {
  saas: "SaaS",
  app: "Aplicação web",
  website: "Site / landing",
  mobile: "App mobile",
  other: "Outro",
};

/** Prioridade do projeto. */
export const VenturePriority = z.enum(["low", "medium", "high"]);
export type VenturePriority = z.infer<typeof VenturePriority>;

export const VENTURE_PRIORITY_LABELS: Record<VenturePriority, string> = {
  low: "Baixa",
  medium: "Média",
  high: "Alta",
};

const urlField = z
  .string()
  .max(500)
  .nullable()
  .default(null);

/** Link extra da ficha (além de repositório/produção). */
export const VentureLinkSchema = z.object({
  label: z.string().min(1).max(60),
  url: z.string().min(1).max(500),
});
export type VentureLink = z.infer<typeof VentureLinkSchema>;

export const VentureSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  name: z.string().min(1).max(200),
  description: z.string().max(5000).nullable().default(null),
  stage: VentureStage.default("idea"),
  kind: VentureKind.default("saas"),
  priority: VenturePriority.default("medium"),
  repo_url: urlField,
  live_url: urlField,
  links: z.array(VentureLinkSchema).default([]),
  tech_stack: z.array(z.string().min(1).max(40)).default([]),
  notes: z.string().max(10000).nullable().default(null),
  started_on: z.string().date(),
  target_date: z.string().date().nullable().default(null),
  created_at: z.string().datetime({ offset: true }),
  updated_at: z.string().datetime({ offset: true }),
});
export type Venture = z.infer<typeof VentureSchema>;

export const VentureMilestoneSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  venture_id: z.string().uuid(),
  title: z.string().min(1).max(200),
  done: z.boolean().default(false),
  position: z.number().int().nonnegative().default(0),
  created_at: z.string().datetime({ offset: true }),
  updated_at: z.string().datetime({ offset: true }),
});
export type VentureMilestone = z.infer<typeof VentureMilestoneSchema>;

/** Dados do formulário "Novo/Editar projeto". */
export const VentureInput = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(5000).nullable().optional(),
  stage: VentureStage.default("idea"),
  kind: VentureKind.default("saas"),
  priority: VenturePriority.default("medium"),
  repo_url: z.string().max(500).nullable().optional(),
  live_url: z.string().max(500).nullable().optional(),
  links: z.array(VentureLinkSchema).default([]),
  tech_stack: z.array(z.string().min(1).max(40)).default([]),
  notes: z.string().max(10000).nullable().optional(),
  started_on: z.string().date(),
  target_date: z.string().date().nullable().optional(),
});
export type VentureInput = z.infer<typeof VentureInput>;

/** Progresso (0..100) a partir dos milestones concluídos. */
export function ventureProgress(milestones: Pick<VentureMilestone, "done">[]): {
  done: number;
  total: number;
  pct: number;
} {
  const total = milestones.length;
  const done = milestones.filter((m) => m.done).length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return { done, total, pct };
}
