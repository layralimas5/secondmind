import { useMutation } from "@tanstack/react-query";
import type {
  AssistantChatMessage,
  AssistantChatResponse,
} from "@secondmind/shared";
import { apiFetch } from "@/lib/api";

export function useAssistantChat() {
  return useMutation({
    mutationFn: (messages: AssistantChatMessage[]) =>
      apiFetch<AssistantChatResponse>("/assistant/chat", {
        method: "POST",
        body: JSON.stringify({ messages }),
      }),
  });
}
