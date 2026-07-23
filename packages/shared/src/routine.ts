import { z } from "zod";

/** Parte do dia em que o hábito acontece. */
export const RoutinePeriod = z.enum([
  "morning",
  "afternoon",
  "evening",
  "anytime",
]);
export type RoutinePeriod = z.infer<typeof RoutinePeriod>;

export const ROUTINE_PERIOD_LABELS: Record<RoutinePeriod, string> = {
  morning: "Manhã",
  afternoon: "Tarde",
  evening: "Noite",
  anytime: "Qualquer hora",
};

/** Ordem de exibição dos períodos ao longo do dia. */
export const ROUTINE_PERIODS: RoutinePeriod[] = [
  "morning",
  "afternoon",
  "evening",
  "anytime",
];

/** Dias da semana (getDay: 0=domingo … 6=sábado), exibidos começando na segunda. */
export const WEEKDAYS: { value: number; short: string; label: string }[] = [
  { value: 1, short: "S", label: "Seg" },
  { value: 2, short: "T", label: "Ter" },
  { value: 3, short: "Q", label: "Qua" },
  { value: 4, short: "Q", label: "Qui" },
  { value: 5, short: "S", label: "Sex" },
  { value: 6, short: "S", label: "Sáb" },
  { value: 0, short: "D", label: "Dom" },
];

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

export const RoutineItemSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  title: z.string().min(1).max(120),
  icon: z.string().nullable().default(null),
  period: RoutinePeriod.default("anytime"),
  days_of_week: z.array(z.number().int().min(0).max(6)).default(EVERY_DAY),
  sort: z.number().int().default(0),
  active: z.boolean().default(true),
  created_at: z.string().datetime({ offset: true }),
});
export type RoutineItem = z.infer<typeof RoutineItemSchema>;

/** Campos editáveis de um hábito (create e patch). */
export const RoutineItemInput = z.object({
  title: z.string().min(1).max(120),
  icon: z.string().nullable().optional(),
  period: RoutinePeriod.optional(),
  days_of_week: z.array(z.number().int().min(0).max(6)).optional(),
  sort: z.number().int().optional(),
});
export type RoutineItemInput = z.infer<typeof RoutineItemInput>;

export const RoutineLogSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  item_id: z.string().uuid(),
  log_date: z.string().date(),
  done: z.boolean().default(true),
  created_at: z.string().datetime({ offset: true }),
});
export type RoutineLog = z.infer<typeof RoutineLogSchema>;

/** Um hábito "vale" na data quando o dia da semana está na frequência dele. */
export function isScheduledOn(
  item: Pick<RoutineItem, "days_of_week">,
  date: Date,
): boolean {
  // Sem dias definidos = todo dia (defensivo contra linha antiga/vazia).
  if (!item.days_of_week || item.days_of_week.length === 0) return true;
  return item.days_of_week.includes(date.getDay());
}

/** True quando o hábito roda em todos os dias da semana. */
export function isEveryDay(item: Pick<RoutineItem, "days_of_week">): boolean {
  return EVERY_DAY.every((d) => item.days_of_week.includes(d));
}

/** Rotina inicial sugerida (vida pessoal). */
export const DEFAULT_ROUTINE: {
  title: string;
  icon: string;
  period: RoutinePeriod;
}[] = [
  { title: "Exercício", icon: "dumbbell", period: "morning" },
  { title: "Devocional", icon: "faith", period: "morning" },
  { title: "Beber água", icon: "water", period: "anytime" },
  { title: "Leitura diária", icon: "book", period: "evening" },
];
