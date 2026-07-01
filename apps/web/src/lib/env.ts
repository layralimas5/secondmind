import { z } from "zod";

const EnvSchema = z.object({
  VITE_SUPABASE_URL: z.string().url(),
  VITE_SUPABASE_ANON_KEY: z.string().min(1),
  VITE_API_URL: z.string().url().default("http://localhost:4000"),
});

const parsed = EnvSchema.safeParse(import.meta.env);

if (!parsed.success) {
  // Falha cedo e clara em dev se as envs não estiverem configuradas.
  console.error("Variáveis VITE_* inválidas:", parsed.error.flatten().fieldErrors);
  throw new Error(
    "Configuração ausente. Copie .env.example para .env e preencha VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY.",
  );
}

export const env = parsed.data;
