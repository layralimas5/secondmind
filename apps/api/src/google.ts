import { google, type calendar_v3 } from "googleapis";
import type { OAuth2Client } from "google-auth-library";
import { env } from "./env.js";
import { supabaseAdmin } from "./supabase.js";

export const GOOGLE_SCOPES = [
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.readonly",
  "openid",
  "email",
  "profile",
];

export function createOAuthClient(): OAuth2Client {
  return new google.auth.OAuth2(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.GOOGLE_REDIRECT_URI,
  );
}

export function buildConsentUrl(state: string): string {
  const client = createOAuthClient();
  return client.generateAuthUrl({
    access_type: "offline", // garante refresh_token
    prompt: "consent",
    scope: GOOGLE_SCOPES,
    state,
    include_granted_scopes: true,
  });
}

interface CalendarAccountAuth {
  id: string;
  access_token: string | null;
  refresh_token: string | null;
  token_expiry: string | null;
}

/**
 * Monta um cliente do Google Calendar autenticado para o usuário, persistindo
 * tokens renovados automaticamente. Retorna null se o Google não estiver
 * conectado. Reaproveitado por sync e pelas rotas de CRUD de eventos.
 */
export async function getAuthedCalendar(
  userId: string,
): Promise<{ calendar: calendar_v3.Calendar; accountId: string } | null> {
  const { data: account } = await supabaseAdmin
    .from("calendar_accounts")
    .select("id,access_token,refresh_token,token_expiry")
    .eq("user_id", userId)
    .eq("provider", "google")
    .maybeSingle<CalendarAccountAuth>();

  if (!account?.refresh_token) return null;

  const client = createOAuthClient();
  client.setCredentials({
    access_token: account.access_token ?? undefined,
    refresh_token: account.refresh_token,
    expiry_date: account.token_expiry
      ? new Date(account.token_expiry).getTime()
      : undefined,
  });
  client.on("tokens", (t) => {
    void supabaseAdmin
      .from("calendar_accounts")
      .update({
        access_token: t.access_token ?? account.access_token,
        token_expiry: t.expiry_date
          ? new Date(t.expiry_date).toISOString()
          : account.token_expiry,
      })
      .eq("id", account.id);
  });

  return {
    calendar: google.calendar({ version: "v3", auth: client }),
    accountId: account.id,
  };
}
