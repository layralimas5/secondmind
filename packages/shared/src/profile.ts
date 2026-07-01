import { z } from "zod";

export const ProfileSchema = z.object({
  id: z.string().uuid(),
  full_name: z.string().nullable().default(null),
  display_name: z.string().nullable().default(null),
  avatar_url: z.string().nullable().default(null),
  timezone: z.string().default("America/Sao_Paulo"),
  created_at: z.string().datetime({ offset: true }),
  updated_at: z.string().datetime({ offset: true }),
});
export type Profile = z.infer<typeof ProfileSchema>;

export const UpdateProfileSchema = z.object({
  full_name: z.string().max(120).nullable().optional(),
  display_name: z.string().max(60).nullable().optional(),
  timezone: z.string().max(60).optional(),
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
