import { z } from "zod";

/** Envelope de erro padrão da API. */
export const ApiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;

export const HealthSchema = z.object({
  status: z.literal("ok"),
  service: z.string(),
  time: z.string().datetime({ offset: true }),
});
export type Health = z.infer<typeof HealthSchema>;
