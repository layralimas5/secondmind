import type { FastifyInstance } from "fastify";
import { google } from "googleapis";
import { env, googleEnabled } from "../env.js";
import { requireUser, signState, verifyState } from "../auth.js";
import { supabaseAdmin } from "../supabase.js";
import { buildConsentUrl, createOAuthClient } from "../google.js";

interface CalendarAccountRow {
  id: string;
  user_id: string;
  email: string | null;
  access_token: string | null;
  refresh_token: string | null;
  token_expiry: string | null;
  last_synced_at: string | null;
}

export async function googleRoutes(app: FastifyInstance): Promise<void> {
  // Guarda: se o Google não estiver configurado, todas as rotas respondem 503.
  app.addHook("onRequest", async (_req, reply) => {
    if (!googleEnabled) {
      reply.code(503).send({
        error: {
          code: "google_disabled",
          message:
            "Google Calendar não configurado. Preencha GOOGLE_CLIENT_ID/SECRET no .env.",
        },
      });
    }
  });

  // ── Status da conexão ───────────────────────────────────────
  app.get("/auth/google/status", async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;

    const { data } = await supabaseAdmin
      .from("calendar_accounts")
      .select("email,last_synced_at")
      .eq("user_id", user.id)
      .eq("provider", "google")
      .maybeSingle();

    return {
      connected: Boolean(data),
      email: data?.email ?? null,
      last_synced_at: data?.last_synced_at ?? null,
    };
  });

  // ── Inicia o consentimento OAuth (retorna a URL) ────────────
  app.get("/auth/google/start", async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    return { url: buildConsentUrl(signState(user.id)) };
  });

  // ── Callback do Google (troca code por tokens) ──────────────
  app.get<{ Querystring: { code?: string; state?: string; error?: string } }>(
    "/auth/google/callback",
    async (req, reply) => {
      const { code, state, error } = req.query;
      const fail = (msg: string) =>
        reply.redirect(
          `${env.WEB_ORIGIN}/agenda?google_error=${encodeURIComponent(msg)}`,
        );

      if (error) return fail(error);
      if (!code || !state) return fail("missing_code_or_state");

      const userId = verifyState(state);
      if (!userId) return fail("invalid_state");

      const client = createOAuthClient();
      const { tokens } = await client.getToken(code);
      client.setCredentials(tokens);

      // Descobre o e-mail da conta conectada.
      let email: string | null = null;
      try {
        const oauth2 = google.oauth2({ version: "v2", auth: client });
        const me = await oauth2.userinfo.get();
        email = me.data.email ?? null;
      } catch {
        /* segue sem o email */
      }

      const { error: upsertError } = await supabaseAdmin
        .from("calendar_accounts")
        .upsert(
          {
            user_id: userId,
            provider: "google",
            email,
            access_token: tokens.access_token ?? null,
            refresh_token: tokens.refresh_token ?? null,
            token_expiry: tokens.expiry_date
              ? new Date(tokens.expiry_date).toISOString()
              : null,
          },
          { onConflict: "user_id,provider" },
        );

      if (upsertError) return fail("storage_failed");
      return reply.redirect(`${env.WEB_ORIGIN}/agenda?google_connected=1`);
    },
  );

  // ── Sincroniza eventos do Google para o cache local ─────────
  app.post("/calendar/sync", async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;

    const { data: account } = await supabaseAdmin
      .from("calendar_accounts")
      .select(
        "id,user_id,email,access_token,refresh_token,token_expiry,last_synced_at",
      )
      .eq("user_id", user.id)
      .eq("provider", "google")
      .maybeSingle<CalendarAccountRow>();

    if (!account?.refresh_token) {
      reply.code(409).send({
        error: { code: "not_connected", message: "Conecte o Google primeiro." },
      });
      return;
    }

    const client = createOAuthClient();
    client.setCredentials({
      access_token: account.access_token ?? undefined,
      refresh_token: account.refresh_token,
      expiry_date: account.token_expiry
        ? new Date(account.token_expiry).getTime()
        : undefined,
    });

    // Persiste tokens renovados automaticamente.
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

    const calendar = google.calendar({ version: "v3", auth: client });
    const now = new Date();
    const timeMin = new Date(now.getTime() - 7 * 24 * 3600 * 1000);
    const timeMax = new Date(now.getTime() + 60 * 24 * 3600 * 1000);

    const { data: list } = await calendar.events.list({
      calendarId: "primary",
      timeMin: timeMin.toISOString(),
      timeMax: timeMax.toISOString(),
      singleEvents: true,
      orderBy: "startTime",
      maxResults: 250,
    });

    const rows = (list.items ?? [])
      .filter((e) => e.status !== "cancelled")
      .map((e) => {
        const allDay = Boolean(e.start?.date);
        const startsAt = e.start?.dateTime ?? e.start?.date ?? null;
        const endsAt = e.end?.dateTime ?? e.end?.date ?? null;
        if (!startsAt || !endsAt) return null;
        return {
          user_id: user.id,
          account_id: account.id,
          provider: "google" as const,
          external_id: e.id ?? null,
          title: e.summary ?? "(sem título)",
          description: e.description ?? null,
          location: e.location ?? null,
          starts_at: new Date(startsAt).toISOString(),
          ends_at: new Date(endsAt).toISOString(),
          all_day: allDay,
          html_link: e.htmlLink ?? null,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);

    if (rows.length > 0) {
      await supabaseAdmin
        .from("calendar_events")
        .upsert(rows, { onConflict: "account_id,external_id" });
    }

    const syncedAt = new Date().toISOString();
    await supabaseAdmin
      .from("calendar_accounts")
      .update({ last_synced_at: syncedAt })
      .eq("id", account.id);

    return { synced: rows.length, last_synced_at: syncedAt };
  });
}
