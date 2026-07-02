import { z } from "zod";

export const NotificationKind = z.enum([
  "event_reminder",
  "task_due",
  "payment_due",
  "daily_briefing",
  "assistant",
  "info",
]);
export type NotificationKind = z.infer<typeof NotificationKind>;

export const NotificationSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  kind: NotificationKind,
  title: z.string(),
  body: z.string().nullable().default(null),
  ref_type: z.string().nullable().default(null),
  ref_id: z.string().nullable().default(null),
  url: z.string().nullable().default(null),
  dedupe_key: z.string(),
  read: z.boolean().default(false),
  delivered: z.boolean().default(false),
  created_at: z.string().datetime({ offset: true }),
});
export type Notification = z.infer<typeof NotificationSchema>;
