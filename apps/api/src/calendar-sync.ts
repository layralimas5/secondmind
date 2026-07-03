import type { FastifyBaseLogger } from "fastify";
import { supabaseAdmin } from "./supabase.js";
import { getAuthedCalendar } from "./google.js";

const SYNC_INTERVAL_MS = 10 * 60_000; // sincroniza o Google a cada 10 min

/**
 * Puxa os eventos do Google Calendar (primary) para o cache local
 * `calendar_events`. Reutilizado pela rota /calendar/sync e pelo
 * sincronizador automático em segundo plano.
 */
export async function syncCalendarForUser(userId: string): Promise<number> {
  const authed = await getAuthedCalendar(userId);
  if (!authed) return 0;

  const now = new Date();
  const timeMin = new Date(now.getTime() - 7 * 24 * 3600 * 1000);
  const timeMax = new Date(now.getTime() + 60 * 24 * 3600 * 1000);

  const { data: list } = await authed.calendar.events.list({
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
        user_id: userId,
        account_id: authed.accountId,
        provider: "google" as const,
        external_id: e.id ?? null,
        title: e.summary ?? "(sem título)",
        description: e.description ?? null,
        location: e.location ?? null,
        starts_at: new Date(startsAt).toISOString(),
        ends_at: new Date(endsAt).toISOString(),
        all_day: allDay,
        html_link: e.htmlLink ?? null,
        recurring_event_id: e.recurringEventId ?? null,
      };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);

  if (rows.length > 0) {
    await supabaseAdmin
      .from("calendar_events")
      .upsert(rows, { onConflict: "account_id,external_id" });
  }

  await supabaseAdmin
    .from("calendar_accounts")
    .update({ last_synced_at: new Date().toISOString() })
    .eq("id", authed.accountId);

  // Cor é local (o Google não a devolve). Propaga a cor de cada série para
  // as ocorrências que chegaram sem cor, para elas ficarem coloridas também.
  const { data: colored } = await supabaseAdmin
    .from("calendar_events")
    .select("recurring_event_id,color")
    .eq("user_id", userId)
    .not("recurring_event_id", "is", null)
    .not("color", "is", null);
  const seriesColor = new Map<string, string>();
  for (const r of (colored ?? []) as {
    recurring_event_id: string;
    color: string;
  }[]) {
    if (!seriesColor.has(r.recurring_event_id)) {
      seriesColor.set(r.recurring_event_id, r.color);
    }
  }
  for (const [rid, color] of seriesColor) {
    await supabaseAdmin
      .from("calendar_events")
      .update({ color })
      .eq("user_id", userId)
      .eq("recurring_event_id", rid)
      .is("color", null);
  }

  return rows.length;
}

/** Sincroniza todas as contas Google conectadas. */
async function syncAll(log: FastifyBaseLogger): Promise<void> {
  const { data: accounts, error } = await supabaseAdmin
    .from("calendar_accounts")
    .select("user_id")
    .eq("provider", "google")
    .not("refresh_token", "is", null);
  if (error) throw error;

  for (const acc of accounts ?? []) {
    try {
      const n = await syncCalendarForUser(acc.user_id);
      log.info(`Google Calendar sincronizado: ${n} evento(s).`);
    } catch (err) {
      log.warn({ err }, "Falha ao sincronizar um calendário");
    }
  }
}

/** Inicia o sincronizador automático do Google Calendar. */
export function startCalendarSync(log: FastifyBaseLogger): void {
  log.info("Sincronização do Google Calendar iniciada (a cada 10 min).");
  void syncAll(log); // primeira sincronização imediata
  setInterval(() => void syncAll(log), SYNC_INTERVAL_MS);
}
