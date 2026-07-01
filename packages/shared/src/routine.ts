import { z } from "zod";

export const RoutineItemSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  title: z.string().min(1).max(120),
  icon: z.string().nullable().default(null),
  sort: z.number().int().default(0),
  active: z.boolean().default(true),
  created_at: z.string().datetime({ offset: true }),
});
export type RoutineItem = z.infer<typeof RoutineItemSchema>;

export const RoutineLogSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  item_id: z.string().uuid(),
  log_date: z.string().date(),
  done: z.boolean().default(true),
  created_at: z.string().datetime({ offset: true }),
});
export type RoutineLog = z.infer<typeof RoutineLogSchema>;

/** Rotina inicial sugerida (vida pessoal). */
export const DEFAULT_ROUTINE: { title: string; icon: string }[] = [
  { title: "Saúde e descanso", icon: "heart" },
  { title: "Leitura diária", icon: "book" },
  { title: "Devocional", icon: "sparkles" },
];
