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
  features: z
    .object({
      googleCalendar: z.boolean(),
      assistant: z.boolean(),
    })
    .optional(),
});
export type Health = z.infer<typeof HealthSchema>;

/** Assistente IA (Claude): mensagem do chat e resposta. */
export interface AssistantChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AssistantTaskProposal {
  title: string;
  description?: string | null;
  priority?: "low" | "medium" | "high" | "urgent";
  due_date?: string | null;
}

export interface AssistantChatResponse {
  reply: string;
  proposals: AssistantTaskProposal[];
}

/** Relatório completo do dia (notificação inicial). */
export interface AssistantBriefingResponse {
  report: string;
}
