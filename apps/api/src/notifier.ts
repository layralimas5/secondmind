import notifier from "node-notifier";
import type { FastifyBaseLogger } from "fastify";
import { supabaseAdmin } from "./supabase.js";
import { ai, BRIEFING_MODEL } from "./ai.js";

const TICK_MS = 60_000; // varre a cada 1 minuto
const EVENT_LEAD_MS = 15 * 60_000; // avisa 15 min antes do compromisso
const MAX_TOASTS_PER_TICK = 5; // evita enxurrada de toasts de uma vez

interface PendingNotification {
  user_id: string;
  kind: string;
  title: string;
  body?: string | null;
  ref_type?: string | null;
  ref_id?: string | null;
  url?: string | null;
  dedupe_key: string;
}

/** Data local (YYYY-MM-DD) do fuso do servidor, que é o do usuário. */
function localDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function brl(cents: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

function hhmm(iso: string): string {
  return new Date(iso).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Insere a notificação se ainda não existir (dedupe por user_id+dedupe_key). */
async function insertIfNew(n: PendingNotification): Promise<void> {
  const { error } = await supabaseAdmin
    .from("notifications")
    .upsert(
      {
        user_id: n.user_id,
        kind: n.kind,
        title: n.title,
        body: n.body ?? null,
        ref_type: n.ref_type ?? null,
        ref_id: n.ref_id ?? null,
        url: n.url ?? null,
        dedupe_key: n.dedupe_key,
      },
      { onConflict: "user_id,dedupe_key", ignoreDuplicates: true },
    );
  if (error) throw error;
}

/** Gera avisos de compromissos, tarefas e pagamentos (deduplicados). */
async function generateNotifications(): Promise<void> {
  const now = new Date();
  const today = localDate(now);

  // ── Compromissos começando nos próximos 15 min ──────────────
  const soon = new Date(now.getTime() + EVENT_LEAD_MS);
  const { data: events } = await supabaseAdmin
    .from("calendar_events")
    .select("id,user_id,title,location,starts_at,all_day")
    .eq("all_day", false)
    .gte("starts_at", now.toISOString())
    .lte("starts_at", soon.toISOString());

  for (const e of events ?? []) {
    await insertIfNew({
      user_id: e.user_id,
      kind: "event_reminder",
      title: `Compromisso às ${hhmm(e.starts_at)}`,
      body: e.location ? `${e.title} · ${e.location}` : e.title,
      ref_type: "event",
      ref_id: e.id,
      url: "/agenda",
      dedupe_key: `event:${e.id}`,
    });
  }

  // ── Tarefas com prazo para hoje (uma vez por dia) ───────────
  const { data: tasks } = await supabaseAdmin
    .from("tasks")
    .select("id,user_id,title,due_date,status")
    .neq("status", "done")
    .not("due_date", "is", null);

  for (const t of tasks ?? []) {
    if (!t.due_date) continue;
    if (localDate(new Date(t.due_date)) !== today) continue;
    await insertIfNew({
      user_id: t.user_id,
      kind: "task_due",
      title: "Tarefa para hoje",
      body: t.title,
      ref_type: "task",
      ref_id: t.id,
      url: "/tarefas",
      dedupe_key: `task_due:${t.id}:${today}`,
    });
  }

  // ── Pagamentos a receber hoje (uma vez por dia) ─────────────
  const { data: payments } = await supabaseAdmin
    .from("project_payments")
    .select("id,user_id,amount_cents,due_on,paid")
    .eq("paid", false)
    .eq("due_on", today);

  for (const p of payments ?? []) {
    await insertIfNew({
      user_id: p.user_id,
      kind: "payment_due",
      title: "Recebimento previsto para hoje",
      body: `Cobrança de ${brl(p.amount_cents)} vence hoje.`,
      ref_type: "payment",
      ref_id: p.id,
      url: "/workspace/financeiro",
      dedupe_key: `payment:${p.id}:${today}`,
    });
  }

  // ── Cobranças condicionais em aberto (lembrete semanal) ─────
  if (now.getHours() >= 7) {
    const weekKey = Math.floor(now.getTime() / (7 * 24 * 3600_000));
    const { data: conditional } = await supabaseAdmin
      .from("project_payments")
      .select("id,user_id,amount_cents,note")
      .eq("paid", false)
      .is("due_on", null);

    for (const c of conditional ?? []) {
      await insertIfNew({
        user_id: c.user_id,
        kind: "payment_due",
        title: "Cobrança condicional em aberto",
        body: `${brl(c.amount_cents)}${c.note ? ` · ${c.note}` : ""} — lembre de cobrar quando a condição for atendida.`,
        ref_type: "payment",
        ref_id: c.id,
        url: "/workspace/financeiro",
        dedupe_key: `payment_cond:${c.id}:${weekKey}`,
      });
    }
  }

  // ── Resumo do dia (uma vez, a partir das 7h) ────────────────
  if (now.getHours() >= 7) {
    const userIds = new Set<string>();
    for (const t of tasks ?? []) userIds.add(t.user_id);
    for (const e of events ?? []) userIds.add(e.user_id);
    for (const p of payments ?? []) userIds.add(p.user_id);
    // Garante o briefing mesmo sem itens pendentes carregados acima.
    const { data: anyUser } = await supabaseAdmin
      .from("profiles")
      .select("id");
    for (const u of anyUser ?? []) userIds.add(u.id);

    for (const userId of userIds) {
      const summary = await buildBriefing(userId, today);
      await insertIfNew({
        user_id: userId,
        kind: "daily_briefing",
        title: `Bom dia! Seu resumo de hoje`,
        body: summary,
        ref_type: "briefing",
        url: "/",
        dedupe_key: `briefing:${today}`,
      });
    }
  }
}

/** Texto do resumo diário (Fase 1: templated; Fase 2: gerado pela IA). */
async function buildBriefing(userId: string, today: string): Promise<string> {
  const [{ count: tasksToday }, { count: overdue }, { count: eventsToday }] =
    await Promise.all([
      supabaseAdmin
        .from("tasks")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .neq("status", "done")
        .gte("due_date", `${today}T00:00:00`)
        .lte("due_date", `${today}T23:59:59`),
      supabaseAdmin
        .from("tasks")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .neq("status", "done")
        .lt("due_date", `${today}T00:00:00`),
      supabaseAdmin
        .from("calendar_events")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .gte("starts_at", `${today}T00:00:00`)
        .lte("starts_at", `${today}T23:59:59`),
    ]);

  const template =
    `${tasksToday ?? 0} tarefa(s) para hoje` +
    ((overdue ?? 0) > 0 ? ` e ${overdue} atrasada(s)` : "") +
    ` · ${eventsToday ?? 0} compromisso(s) na agenda.`;

  // Com IA: um resumo caloroso e natural. Sem IA (ou em falha): o template.
  if (!ai) return template;
  try {
    const res = await ai.chat.completions.create({
      model: BRIEFING_MODEL,
      max_tokens: 200,
      temperature: 0.5,
      messages: [
        {
          role: "system",
          content:
            "Você é o assistente pessoal da Layra. Escreva um resumo matinal curto (1-2 frases), caloroso e direto, em português do Brasil. Sem saudação repetida (o título já diz 'Bom dia'). Baseie-se só nos números dados.",
        },
        {
          role: "user",
          content: `Hoje: ${tasksToday ?? 0} tarefas para hoje, ${overdue ?? 0} atrasadas, ${eventsToday ?? 0} compromissos na agenda. Escreva o resumo do dia.`,
        },
      ],
    });
    return res.choices[0]?.message?.content?.trim() || template;
  } catch {
    return template;
  }
}

/**
 * Toast nativo do Windows como FALLBACK: só dispara para avisos que nenhum
 * navegador entregou (via Web Notifications) dentro de ~2 min. Quando o app
 * está aberto, o cliente marca delivered=true e o servidor não duplica.
 */
async function deliverPending(log: FastifyBaseLogger): Promise<void> {
  const grace = new Date(Date.now() - 2 * 60_000).toISOString();
  const { data: pending, error } = await supabaseAdmin
    .from("notifications")
    .select("id,title,body")
    .eq("delivered", false)
    .lt("created_at", grace)
    .order("created_at", { ascending: true })
    .limit(MAX_TOASTS_PER_TICK);
  if (error) throw error;
  if (!pending || pending.length === 0) return;

  for (const n of pending) {
    try {
      notifier.notify({
        title: n.title,
        message: n.body ?? "SecondMind",
        wait: false,
      });
    } catch (err) {
      log.warn({ err }, "Falha ao exibir toast");
    }
    await supabaseAdmin
      .from("notifications")
      .update({ delivered: true })
      .eq("id", n.id);
  }
}

async function tick(log: FastifyBaseLogger): Promise<void> {
  try {
    await generateNotifications();
    await deliverPending(log);
  } catch (err) {
    log.warn({ err }, "Falha no ciclo de notificações");
  }
}

/** Inicia o agendador de notificações (roda enquanto o servidor viver). */
export function startNotifier(log: FastifyBaseLogger): void {
  log.info("Motor de notificações iniciado (varredura a cada 1 min).");
  void tick(log); // primeira varredura imediata
  setInterval(() => void tick(log), TICK_MS);
}
