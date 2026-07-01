import { z } from "zod";

export const ClientStatus = z.enum(["lead", "active", "inactive"]);
export type ClientStatus = z.infer<typeof ClientStatus>;

/** Linha como vive no banco (snake_case, igual ao Postgres/Supabase). */
export const ClientSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  name: z.string().min(1).max(160),
  company: z.string().max(160).nullable().default(null),
  email: z.string().max(160).nullable().default(null),
  phone: z.string().max(40).nullable().default(null),
  status: ClientStatus.default("active"),
  notes: z.string().max(5000).nullable().default(null),
  created_at: z.string().datetime({ offset: true }),
  updated_at: z.string().datetime({ offset: true }),
});
export type Client = z.infer<typeof ClientSchema>;

/** Payload aceito ao criar um cliente. */
export const CreateClientSchema = z.object({
  name: z.string().min(1).max(160),
  company: z.string().max(160).nullable().optional(),
  email: z.string().email().max(160).nullable().optional().or(z.literal("")),
  phone: z.string().max(40).nullable().optional(),
  status: ClientStatus.optional(),
  notes: z.string().max(5000).nullable().optional(),
});
export type CreateClientInput = z.infer<typeof CreateClientSchema>;

export const UpdateClientSchema = CreateClientSchema.partial();
export type UpdateClientInput = z.infer<typeof UpdateClientSchema>;

export const CLIENT_STATUS_LABELS: Record<ClientStatus, string> = {
  lead: "Lead",
  active: "Ativo",
  inactive: "Inativo",
};

/** Empresa de um cliente (um cliente pode ter várias). */
export const ClientCompanySchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  client_id: z.string().uuid(),
  name: z.string().min(1).max(160),
  created_at: z.string().datetime({ offset: true }),
  updated_at: z.string().datetime({ offset: true }),
});
export type ClientCompany = z.infer<typeof ClientCompanySchema>;

export const CreateClientCompanySchema = z.object({
  client_id: z.string().uuid(),
  name: z.string().min(1).max(160),
});
export type CreateClientCompanyInput = z.infer<
  typeof CreateClientCompanySchema
>;
