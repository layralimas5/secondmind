import { config } from "dotenv";
import { resolve } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { z } from "zod";

// Carrega o .env da raiz do monorepo (dois níveis acima de apps/api/src).
config({ path: resolve(process.cwd(), "../../.env") });
config(); // também tenta um .env local, se existir

const EnvSchema = z.object({
  SUPABASE_URL: z.string().url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  API_PORT: z.coerce.number().int().positive().default(4000),
  API_HOST: z.string().default("0.0.0.0"),
  WEB_ORIGIN: z.string().url().default("http://localhost:5173"),
  PUBLIC_API_URL: z.string().url().default("http://localhost:4000"),

  // Google é opcional: sem isso, o módulo de calendário fica desabilitado.
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_REDIRECT_URI: z
    .string()
    .url()
    .default("http://localhost:4000/auth/google/callback"),

  // Assistente IA (compatível com o padrão OpenAI: Groq, Gemini, Ollama...).
  // Sem AI_API_KEY o assistente fica desabilitado.
  AI_API_KEY: z.string().optional(),
  AI_BASE_URL: z.string().url().default("https://api.groq.com/openai/v1"),
  AI_MODEL: z.string().default("llama-3.3-70b-versatile"),
  AI_BRIEFING_MODEL: z.string().default("llama-3.1-8b-instant"),
});

const parsed = EnvSchema.safeParse(process.env);
if (!parsed.success) {
  console.error("❌ Variáveis de ambiente inválidas:");
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

export const googleEnabled = Boolean(
  env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET,
);

export const assistantEnabled = Boolean(env.AI_API_KEY);

// HTTPS local via mkcert: carrega os certificados de /certs se existirem.
const certPath = resolve(process.cwd(), "../../certs/dev-cert.pem");
const keyPath = resolve(process.cwd(), "../../certs/dev-key.pem");
export const httpsOptions =
  existsSync(certPath) && existsSync(keyPath)
    ? { cert: readFileSync(certPath), key: readFileSync(keyPath) }
    : null;

