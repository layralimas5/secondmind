import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AssistantBriefingResponse,
  AssistantChatMessage,
  AssistantChatResponse,
} from "@secondmind/shared";
import { apiFetch } from "@/lib/api";

export function useAssistantChat() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (messages: AssistantChatMessage[]) =>
      apiFetch<AssistantChatResponse>("/assistant/chat", {
        method: "POST",
        body: JSON.stringify({ messages }),
      }),
    // O assistente pode ter usado notify_me — busca as notificações na hora
    // para o toast na tela aparecer sem esperar o polling.
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });
}

/** Relatório completo do dia gerado pela assistente (notificação inicial). */
export function useDailyBriefing() {
  return useQuery({
    queryKey: ["assistant", "briefing"],
    queryFn: () =>
      apiFetch<AssistantBriefingResponse>("/assistant/briefing"),
    staleTime: 30 * 60_000, // reaproveita por 30 min
    retry: false,
  });
}
