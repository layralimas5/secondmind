import type { FastifyInstance } from "fastify";
import { google, type calendar_v3 } from "googleapis";
import {
  CreateCalendarEventSchema,
  UpdateCalendarEventSchema,
} from "@secondmind/shared";
import { env, googleEnabled } from "../env.js";
import { requireUser, signState, verifyState } from "../auth.js";
import { supabaseAdmin } from "../supabase.js";
import {
  buildConsentUrl,
  createOAuthClient,
  getAuthedCalendar,
} from "../google.js";
import { syncCalendarForUser } from "../calendar-sync.js";
import { brazilianNationalHolidays } from "../holidays.js";

/** Soma um dia a uma data YYYY-MM-DD (fim exclusivo do Google para all-day). */
function addOneDay(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

// Cor local dos feriados e marcador em extendedProperties (idempotência).
const HOLIDAY_COLOR = "#16a34a";
const HOLIDAY_MARK = "secondmindHoliday";
// Eventos cujo título casa com isto são o "suporte golden".
const GOLDEN_SUPPORT_RE = /golden/i;

/**
 * Normaliza o par (starts_at, ends_at) para o cache local usando a mesma
 * convenção do Google: em all-day o fim é EXCLUSIVO (dia seguinte ao último).
 * Assim o cache local e o que o sync traz do Google ficam idênticos.
 */
function toLocalTiming(
  startsAt: string,
  endsAt: string,
  allDay: boolean,
): { starts_at: string; ends_at: string } {
  const t = toGoogleTiming(startsAt, endsAt, allDay);
  if (allDay) {
    return {
      starts_at: new Date(`${t.start!.date}T00:00:00`).toISOString(),
      ends_at: new Date(`${t.end!.date}T00:00:00`).toISOString(),
    };
  }
  return {
    starts_at: new Date(t.start!.dateTime!).toISOString(),
    ends_at: new Date(t.end!.dateTime!).toISOString(),
  };
}

/** Dia local (YYYY-MM-DD) de um evento do Google (all-day ou com hora). */
function localDayOf(start: calendar_v3.Schema$EventDateTime | undefined): string | null {
  if (!start) return null;
  if (start.date) return start.date;
  if (!start.dateTime) return null;
  const d = new Date(start.dateTime);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

// Fuso do servidor (= o do usuário, já que roda na máquina dele).
// Necessário para o Google expandir eventos recorrentes.
const TIME_ZONE =
  Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Sao_Paulo";

/** Converte nossos campos para o corpo de evento do Google (start/end). */
function toGoogleTiming(
  startsAt: string,
  endsAt: string,
  allDay: boolean,
): Pick<calendar_v3.Schema$Event, "start" | "end"> {
  if (allDay) {
    const startDate = startsAt.slice(0, 10);
    const endDate = endsAt.slice(0, 10);
    const last = endDate >= startDate ? endDate : startDate;
    return {
      start: { date: startDate, dateTime: null, timeZone: TIME_ZONE },
      end: { date: addOneDay(last), dateTime: null, timeZone: TIME_ZONE },
    };
  }
  return {
    start: {
      dateTime: new Date(startsAt).toISOString(),
      date: null,
      timeZone: TIME_ZONE,
    },
    end: {
      dateTime: new Date(endsAt).toISOString(),
      date: null,
      timeZone: TIME_ZONE,
    },
  };
}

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

  // ── Cria um evento (envia ao Google e espelha no cache local) ─
  app.post("/calendar/events", async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;

    const parsed = CreateCalendarEventSchema.safeParse(req.body);
    if (!parsed.success) {
      reply.code(400).send({
        error: {
          code: "invalid_input",
          message: parsed.error.issues[0]?.message ?? "Dados inválidos.",
        },
      });
      return;
    }
    const input = parsed.data;
    const localTiming = toLocalTiming(
      input.starts_at,
      input.ends_at,
      input.all_day,
    );

    const authed = await getAuthedCalendar(user.id);
    if (!authed) {
      reply.code(409).send({
        error: { code: "not_connected", message: "Conecte o Google primeiro." },
      });
      return;
    }

    const { data: gEvent } = await authed.calendar.events.insert({
      calendarId: "primary",
      requestBody: {
        summary: input.title,
        description: input.description ?? undefined,
        location: input.location ?? undefined,
        ...toGoogleTiming(input.starts_at, input.ends_at, input.all_day),
        ...(input.recurrence?.length ? { recurrence: input.recurrence } : {}),
      },
    });

    // Recorrente: NÃO guarda o evento-mestre (evitaria duplicar a 1ª
    // ocorrência). O sync popula as ocorrências já expandidas.
    if (input.recurrence?.length) {
      try {
        await syncCalendarForUser(user.id);
      } catch {
        /* se falhar, o sync automático (10 min) resolve depois */
      }
      // Aplica a cor escolhida a TODAS as ocorrências da série (a cor é
      // local — o Google não a fornece na sincronização).
      if (input.color && gEvent.id) {
        await supabaseAdmin
          .from("calendar_events")
          .update({ color: input.color })
          .eq("user_id", user.id)
          .eq("recurring_event_id", gEvent.id);
      }
      return {
        id: gEvent.id ?? "",
        user_id: user.id,
        account_id: authed.accountId,
        provider: "google" as const,
        external_id: gEvent.id ?? null,
        title: input.title,
        description: input.description ?? null,
        location: input.location ?? null,
        starts_at: localTiming.starts_at,
        ends_at: localTiming.ends_at,
        all_day: input.all_day,
        html_link: gEvent.htmlLink ?? null,
        color: input.color ?? null,
        recurring_event_id: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
    }

    const { data: saved, error } = await supabaseAdmin
      .from("calendar_events")
      .upsert(
        {
          user_id: user.id,
          account_id: authed.accountId,
          provider: "google" as const,
          external_id: gEvent.id ?? null,
          title: input.title,
          description: input.description ?? null,
          location: input.location ?? null,
          starts_at: localTiming.starts_at,
          ends_at: localTiming.ends_at,
          all_day: input.all_day,
          html_link: gEvent.htmlLink ?? null,
          color: input.color ?? null,
        },
        { onConflict: "account_id,external_id" },
      )
      .select()
      .single();

    if (error) {
      reply
        .code(500)
        .send({ error: { code: "storage_failed", message: error.message } });
      return;
    }
    return saved;
  });

  // ── Edita um evento (atualiza no Google e no cache local) ─────
  app.patch<{ Params: { id: string } }>(
    "/calendar/events/:id",
    async (req, reply) => {
      const user = await requireUser(req, reply);
      if (!user) return;

      const parsed = UpdateCalendarEventSchema.safeParse(req.body);
      if (!parsed.success) {
        reply.code(400).send({
          error: {
            code: "invalid_input",
            message: parsed.error.issues[0]?.message ?? "Dados inválidos.",
          },
        });
        return;
      }
      const patch = parsed.data;

      const { data: existing } = await supabaseAdmin
        .from("calendar_events")
        .select("*")
        .eq("id", req.params.id)
        .eq("user_id", user.id)
        .maybeSingle<{
          external_id: string | null;
          starts_at: string;
          ends_at: string;
          all_day: boolean;
          recurring_event_id: string | null;
        }>();

      if (!existing) {
        reply.code(404).send({
          error: { code: "not_found", message: "Evento não encontrado." },
        });
        return;
      }

      const startsAt = patch.starts_at ?? existing.starts_at;
      const endsAt = patch.ends_at ?? existing.ends_at;
      const allDay = patch.all_day ?? existing.all_day;
      const timingChanged =
        patch.starts_at !== undefined ||
        patch.ends_at !== undefined ||
        patch.all_day !== undefined;

      const authed = await getAuthedCalendar(user.id);
      if (!authed) {
        reply.code(409).send({
          error: {
            code: "not_connected",
            message: "Conecte o Google primeiro.",
          },
        });
        return;
      }

      if (existing.external_id) {
        const body: calendar_v3.Schema$Event = {};
        if (patch.title !== undefined) body.summary = patch.title;
        if (patch.description !== undefined)
          body.description = patch.description ?? "";
        if (patch.location !== undefined) body.location = patch.location ?? "";
        if (timingChanged) Object.assign(body, toGoogleTiming(startsAt, endsAt, allDay));
        await authed.calendar.events.patch({
          calendarId: "primary",
          eventId: existing.external_id,
          requestBody: body,
        });
      }

      const localPatch: Record<string, unknown> = {};
      if (patch.title !== undefined) localPatch.title = patch.title;
      if (patch.description !== undefined)
        localPatch.description = patch.description ?? null;
      if (patch.location !== undefined)
        localPatch.location = patch.location ?? null;
      // Timing normalizado (all-day com fim exclusivo, igual ao Google).
      if (timingChanged) {
        const t = toLocalTiming(startsAt, endsAt, allDay);
        localPatch.starts_at = t.starts_at;
        localPatch.ends_at = t.ends_at;
        localPatch.all_day = allDay;
      }
      // Cor é só do app (não vai ao Google).
      if (patch.color !== undefined) localPatch.color = patch.color ?? null;

      const { data: saved, error } = await supabaseAdmin
        .from("calendar_events")
        .update(localPatch)
        .eq("id", req.params.id)
        .select()
        .single();

      if (error) {
        reply
          .code(500)
          .send({ error: { code: "storage_failed", message: error.message } });
        return;
      }

      // Mudou a cor de um evento recorrente → pinta a série inteira.
      if (patch.color !== undefined && existing.recurring_event_id) {
        await supabaseAdmin
          .from("calendar_events")
          .update({ color: patch.color ?? null })
          .eq("user_id", user.id)
          .eq("recurring_event_id", existing.recurring_event_id);
      }
      return saved;
    },
  );

  // ── Exclui um evento (remove no Google e no cache local) ──────
  // ?scope=all + evento recorrente → apaga a série inteira.
  app.delete<{ Params: { id: string }; Querystring: { scope?: string } }>(
    "/calendar/events/:id",
    async (req, reply) => {
      const user = await requireUser(req, reply);
      if (!user) return;

      const { data: existing } = await supabaseAdmin
        .from("calendar_events")
        .select("id,external_id,recurring_event_id")
        .eq("id", req.params.id)
        .eq("user_id", user.id)
        .maybeSingle<{
          id: string;
          external_id: string | null;
          recurring_event_id: string | null;
        }>();

      if (!existing) {
        reply.code(404).send({
          error: { code: "not_found", message: "Evento não encontrado." },
        });
        return;
      }

      const authed = await getAuthedCalendar(user.id);
      const deleteAll =
        req.query.scope === "all" && Boolean(existing.recurring_event_id);

      if (deleteAll && existing.recurring_event_id) {
        // Apaga a série inteira no Google (o evento-mestre).
        if (authed) {
          try {
            await authed.calendar.events.delete({
              calendarId: "primary",
              eventId: existing.recurring_event_id,
            });
          } catch {
            /* pode já ter sido removida — segue removendo local */
          }
        }
        await supabaseAdmin
          .from("calendar_events")
          .delete()
          .eq("user_id", user.id)
          .eq("recurring_event_id", existing.recurring_event_id);
      } else {
        // Apaga só esta ocorrência/evento.
        if (authed && existing.external_id) {
          try {
            await authed.calendar.events.delete({
              calendarId: "primary",
              eventId: existing.external_id,
            });
          } catch {
            /* pode já ter sido removido — segue removendo local */
          }
        }
        await supabaseAdmin
          .from("calendar_events")
          .delete()
          .eq("id", req.params.id);
      }

      reply.code(204).send();
    },
  );

  // ── Cria os feriados nacionais no Google e cancela o suporte golden ──
  // Idempotente: feriados já criados por nós (marcador em extendedProperties)
  // são ignorados. Toda ocorrência de "suporte golden" que caia num feriado é
  // cancelada (removida do Google e do cache local).
  app.post<{ Body?: { years?: number[] } }>(
    "/calendar/holidays",
    async (req, reply) => {
      const user = await requireUser(req, reply);
      if (!user) return;

      const currentYear = new Date().getFullYear();
      const requested = req.body?.years?.filter(
        (y) => Number.isInteger(y) && y >= 1970 && y <= 2100,
      );
      const years = (
        requested?.length ? [...new Set(requested)] : [currentYear, currentYear + 1]
      ).sort((a, b) => a - b);

      const authed = await getAuthedCalendar(user.id);
      if (!authed) {
        reply.code(409).send({
          error: {
            code: "not_connected",
            message: "Conecte o Google primeiro.",
          },
        });
        return;
      }

      const holidays = years.flatMap((y) => brazilianNationalHolidays(y));
      const holidayDates = new Set(holidays.map((h) => h.date));
      const firstYear = years[0]!;
      const lastYear = years[years.length - 1]!;
      const rangeMin = `${firstYear}-01-01T00:00:00Z`;
      const rangeMax = `${lastYear + 1}-01-01T00:00:00Z`;

      // Feriados que já criamos antes (evita duplicar).
      const { data: existingList } = await authed.calendar.events.list({
        calendarId: "primary",
        privateExtendedProperty: [`${HOLIDAY_MARK}=1`],
        timeMin: rangeMin,
        timeMax: rangeMax,
        singleEvents: true,
        maxResults: 250,
      });
      const already = new Set(
        (existingList.items ?? [])
          .map((e) => e.start?.date)
          .filter((d): d is string => Boolean(d)),
      );

      let created = 0;
      const localRows: Record<string, unknown>[] = [];
      for (const h of holidays) {
        if (already.has(h.date)) continue;
        const { data: gEvent } = await authed.calendar.events.insert({
          calendarId: "primary",
          requestBody: {
            summary: h.name,
            start: { date: h.date, timeZone: TIME_ZONE },
            end: { date: addOneDay(h.date), timeZone: TIME_ZONE },
            transparency: "transparent",
            extendedProperties: { private: { [HOLIDAY_MARK]: "1" } },
          },
        });
        created += 1;
        localRows.push({
          user_id: user.id,
          account_id: authed.accountId,
          provider: "google" as const,
          external_id: gEvent.id ?? null,
          title: h.name,
          description: "Feriado nacional",
          starts_at: new Date(`${h.date}T00:00:00`).toISOString(),
          ends_at: new Date(`${addOneDay(h.date)}T00:00:00`).toISOString(),
          all_day: true,
          html_link: gEvent.htmlLink ?? null,
          color: HOLIDAY_COLOR,
        });
      }
      if (localRows.length > 0) {
        await supabaseAdmin
          .from("calendar_events")
          .upsert(localRows, { onConflict: "account_id,external_id" });
      }

      // Cancela o suporte golden que cai em feriado.
      let goldenCancelled = 0;
      const { data: allInRange } = await authed.calendar.events.list({
        calendarId: "primary",
        timeMin: rangeMin,
        timeMax: rangeMax,
        singleEvents: true,
        orderBy: "startTime",
        maxResults: 2500,
      });
      for (const e of allInRange.items ?? []) {
        if (e.status === "cancelled" || !e.id) continue;
        if (!GOLDEN_SUPPORT_RE.test(e.summary ?? "")) continue;
        const day = localDayOf(e.start ?? undefined);
        if (!day || !holidayDates.has(day)) continue;
        try {
          await authed.calendar.events.delete({
            calendarId: "primary",
            eventId: e.id,
          });
        } catch {
          /* pode já ter sido removido — segue removendo local */
        }
        await supabaseAdmin
          .from("calendar_events")
          .delete()
          .eq("user_id", user.id)
          .eq("external_id", e.id);
        goldenCancelled += 1;
      }

      return {
        years,
        created,
        skipped: holidays.length - created,
        goldenCancelled,
      };
    },
  );
}
