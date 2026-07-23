import { z } from "zod";

/** Tom de voz da assistente. */
export const AssistantTone = z.enum(["calorosa", "direta", "formal"]);
export type AssistantTone = z.infer<typeof AssistantTone>;

export const ASSISTANT_TONE_LABELS: Record<AssistantTone, string> = {
  calorosa: "Calorosa",
  direta: "Direta",
  formal: "Formal",
};

export const DEFAULT_ASSISTANT_NAME = "SecondMind";

export const ProfileSchema = z.object({
  id: z.string().uuid(),
  full_name: z.string().nullable().default(null),
  display_name: z.string().nullable().default(null),
  avatar_url: z.string().nullable().default(null),
  timezone: z.string().default("America/Sao_Paulo"),
  assistant_name: z.string().nullable().default(null),
  assistant_tone: AssistantTone.default("calorosa"),
  assistant_instructions: z.string().nullable().default(null),
  // Saldo em conta: base inicial e data de referência do acumulado.
  opening_balance_cents: z.number().int().default(0),
  opening_balance_on: z.string().date().nullable().default(null),
  created_at: z.string().datetime({ offset: true }),
  updated_at: z.string().datetime({ offset: true }),
});
export type Profile = z.infer<typeof ProfileSchema>;

export const UpdateProfileSchema = z.object({
  full_name: z.string().max(120).nullable().optional(),
  display_name: z.string().max(60).nullable().optional(),
  timezone: z.string().max(60).optional(),
  assistant_name: z.string().max(40).nullable().optional(),
  assistant_tone: AssistantTone.optional(),
  assistant_instructions: z.string().max(2000).nullable().optional(),
  opening_balance_cents: z.number().int().optional(),
  opening_balance_on: z.string().date().nullable().optional(),
});
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;

/** Primeiro nome para saudações; cai pra fallback se vazio. */
export function preferredName(
  profile: Pick<Profile, "display_name" | "full_name"> | null | undefined,
  fallback = "você",
): string {
  const dn = profile?.display_name?.trim();
  if (dn) return dn;
  const fn = profile?.full_name?.trim();
  if (fn) return fn.split(/\s+/)[0] ?? fallback;
  return fallback;
}
