import Anthropic from "@anthropic-ai/sdk";
import { env } from "./env.js";

/** Cliente Anthropic — null quando a chave não está configurada. */
export const anthropic = env.ANTHROPIC_API_KEY
  ? new Anthropic({ apiKey: env.ANTHROPIC_API_KEY })
  : null;

// Chat do assistente: raciocínio sobre os dados do usuário.
export const CHAT_MODEL = "claude-opus-4-8";
// Resumo diário: tarefa simples e frequente → modelo econômico.
export const BRIEFING_MODEL = "claude-haiku-4-5";
