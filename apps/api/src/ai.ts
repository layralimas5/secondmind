import OpenAI from "openai";
import { env } from "./env.js";

/**
 * Cliente de IA compatível com o padrão OpenAI. Aponta para o provedor
 * configurado no .env (por padrão o Groq — gratuito). Trocar de provedor
 * (Gemini, Ollama, etc.) é só mudar AI_BASE_URL / AI_MODEL / AI_API_KEY.
 */
export const ai = env.AI_API_KEY
  ? new OpenAI({ apiKey: env.AI_API_KEY, baseURL: env.AI_BASE_URL })
  : null;

export const CHAT_MODEL = env.AI_MODEL;
export const BRIEFING_MODEL = env.AI_BRIEFING_MODEL;
