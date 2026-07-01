import { createClient } from "@supabase/supabase-js";
import { env } from "./env.js";

/**
 * Cliente admin (service role) — ignora RLS. Use SOMENTE no servidor,
 * para operações de sistema (guardar tokens do Google, gravar eventos sync).
 */
export const supabaseAdmin = createClient(
  env.SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: { autoRefreshToken: false, persistSession: false },
  },
);
