import { z } from "zod";

/** Conta de calendário externa conectada (ex.: Google). */
export const CalendarProvider = z.enum(["google"]);
export type CalendarProvider = z.infer<typeof CalendarProvider>;

export const CalendarAccountSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  provider: CalendarProvider,
  email: z.string().email().nullable().default(null),
  connected_at: z.string().datetime({ offset: true }),
});
export type CalendarAccount = z.infer<typeof CalendarAccountSchema>;

/** Evento sincronizado (cache local do provedor externo). */
export const CalendarEventSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  account_id: z.string().uuid().nullable().default(null),
  provider: CalendarProvider.nullable().default(null),
  external_id: z.string().nullable().default(null),
  title: z.string(),
  description: z.string().nullable().default(null),
  location: z.string().nullable().default(null),
  starts_at: z.string().datetime({ offset: true }),
  ends_at: z.string().datetime({ offset: true }),
  all_day: z.boolean().default(false),
  html_link: z.string().url().nullable().default(null),
  color: z.string().nullable().default(null),
  // Id do evento-mestre (série) no Google — presente quando é recorrente.
  recurring_event_id: z.string().nullable().default(null),
  created_at: z.string().datetime({ offset: true }),
  updated_at: z.string().datetime({ offset: true }),
});
export type CalendarEvent = z.infer<typeof CalendarEventSchema>;

export const GoogleAuthStatusSchema = z.object({
  connected: z.boolean(),
  email: z.string().email().nullable(),
  last_synced_at: z.string().datetime({ offset: true }).nullable(),
});
export type GoogleAuthStatus = z.infer<typeof GoogleAuthStatusSchema>;

/** Payload para criar um evento (é enviado ao Google e espelhado localmente). */
export const CreateCalendarEventSchema = z
  .object({
    title: z.string().min(1).max(500),
    description: z.string().max(5000).nullable().optional(),
    location: z.string().max(500).nullable().optional(),
    starts_at: z.string().datetime({ offset: true }),
    ends_at: z.string().datetime({ offset: true }),
    all_day: z.boolean().optional().default(false),
    color: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .nullable()
      .optional(),
    // Regras de recorrência no formato RRULE (ex.: "RRULE:FREQ=WEEKLY;BYDAY=MO,WE").
    recurrence: z.array(z.string().max(500)).max(5).optional(),
  })
  .refine((v) => new Date(v.ends_at) >= new Date(v.starts_at), {
    message: "O fim deve ser depois do início.",
    path: ["ends_at"],
  });
export type CreateCalendarEventInput = z.infer<
  typeof CreateCalendarEventSchema
>;

export const UpdateCalendarEventSchema = z.object({
  title: z.string().min(1).max(500).optional(),
  description: z.string().max(5000).nullable().optional(),
  location: z.string().max(500).nullable().optional(),
  starts_at: z.string().datetime({ offset: true }).optional(),
  ends_at: z.string().datetime({ offset: true }).optional(),
  all_day: z.boolean().optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .nullable()
    .optional(),
});
export type UpdateCalendarEventInput = z.infer<
  typeof UpdateCalendarEventSchema
>;
