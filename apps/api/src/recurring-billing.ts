import type { FastifyBaseLogger } from "fastify";
import {
  addMonthsISO,
  monthlyDueDates,
  recurrenceDates,
  RECURRENCE_HORIZON_MONTHS,
  RECURRING_HORIZON_MONTHS,
} from "@secondmind/shared";
import { supabaseAdmin } from "./supabase.js";

const TOP_UP_INTERVAL_MS = 6 * 3600_000; // renova a cada 6 horas

/** Data local (YYYY-MM-DD) do fuso do servidor, que é o do usuário. */
function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

interface MonthlyProject {
  id: string;
  user_id: string;
  client_id: string | null;
  company_id: string | null;
  title: string;
  monthly_amount_cents: number;
  billing_day: number | null;
  recurrence_until: string | null;
  started_on: string;
}

/**
 * Mantém as mensalidades (billing_type = monthly) com recebíveis gerados até o
 * horizonte (12 meses à frente). Cada mês vira uma cobrança + um recebível
 * agendado (transação de receita datada no vencimento), igual ao fluxo do app.
 * É idempotente: só gera os meses que ainda faltam.
 */
export async function topUpRecurringBilling(
  log: FastifyBaseLogger,
): Promise<void> {
  const through = addMonthsISO(localToday(), RECURRING_HORIZON_MONTHS);

  const { data: projects, error } = await supabaseAdmin
    .from("projects")
    .select(
      "id,user_id,client_id,company_id,title,monthly_amount_cents,billing_day,recurrence_until,started_on",
    )
    .eq("billing_type", "monthly")
    .eq("status", "open");
  if (error) throw error;

  for (const p of (projects ?? []) as MonthlyProject[]) {
    if (p.monthly_amount_cents <= 0) continue;
    try {
      await topUpProject(p, through);
    } catch (err) {
      log.warn({ err, projectId: p.id }, "Falha ao renovar mensalidade");
    }
  }
}

async function topUpProject(
  p: MonthlyProject,
  through: string,
): Promise<void> {
  // Último vencimento já gerado + maior seq, para continuar a numeração.
  const { data: existing } = await supabaseAdmin
    .from("project_payments")
    .select("seq,due_on")
    .eq("project_id", p.id);

  let maxDue: string | null = null;
  let maxSeq = 0;
  for (const r of (existing ?? []) as {
    seq: number;
    due_on: string | null;
  }[]) {
    if (r.due_on && (!maxDue || r.due_on > maxDue)) maxDue = r.due_on;
    if (r.seq > maxSeq) maxSeq = r.seq;
  }

  const dates = monthlyDueDates({
    startOn: p.started_on,
    billingDay: p.billing_day,
    until: p.recurrence_until,
    throughOn: through,
    fromAfter: maxDue,
  });
  if (dates.length === 0) return;

  // Nome do cliente/empresa para a descrição do recebível.
  let clientName = "Cliente";
  if (p.client_id) {
    const { data: c } = await supabaseAdmin
      .from("clients")
      .select("name")
      .eq("id", p.client_id)
      .maybeSingle();
    clientName = (c as { name?: string } | null)?.name ?? clientName;
  }
  let companyName: string | null = null;
  if (p.company_id) {
    const { data: co } = await supabaseAdmin
      .from("client_companies")
      .select("name")
      .eq("id", p.company_id)
      .maybeSingle();
    companyName = (co as { name?: string } | null)?.name ?? null;
  }
  const who = companyName ? `${clientName} (${companyName})` : clientName;

  let seq = maxSeq;
  for (const due of dates) {
    seq += 1;
    const { data: pay, error } = await supabaseAdmin
      .from("project_payments")
      .insert({
        user_id: p.user_id,
        project_id: p.id,
        client_id: p.client_id,
        kind: "parcela",
        seq,
        amount_cents: p.monthly_amount_cents,
        due_on: due,
        note: "Mensalidade",
      })
      .select("id")
      .single();
    if (error) throw error;

    const { data: tx, error: txErr } = await supabaseAdmin
      .from("transactions")
      .insert({
        user_id: p.user_id,
        kind: "income",
        scope: "business",
        amount_cents: p.monthly_amount_cents,
        occurred_on: due,
        description: `${who} · ${p.title} · Mensalidade`,
        client_id: p.client_id,
        project_id: p.id,
      })
      .select("id")
      .single();
    if (txErr) throw txErr;

    await supabaseAdmin
      .from("project_payments")
      .update({ transaction_id: (tx as { id: string }).id })
      .eq("id", (pay as { id: string }).id);
  }
}

// ── Recorrências do financeiro pessoal (lançamentos que se repetem) ──

interface RecurringTx {
  id: string;
  user_id: string;
  recurrence: "weekly" | "monthly" | "yearly";
  recurrence_group: string;
  recurrence_until: string | null;
  occurred_on: string;
  kind: string;
  amount_cents: number;
  currency: string;
  description: string | null;
  category: string | null;
  method: string | null;
  notes: string | null;
  scope: string;
  client_id: string | null;
  project_id: string | null;
}

/**
 * Mantém as recorrências de lançamentos (recurrence != none) com ocorrências
 * geradas até o horizonte de cada cadência. Idempotente: só gera o que falta,
 * usando a ocorrência mais recente de cada série como molde.
 */
export async function topUpRecurringFinance(
  log: FastifyBaseLogger,
): Promise<void> {
  const { data, error } = await supabaseAdmin
    .from("transactions")
    .select(
      "id,user_id,recurrence,recurrence_group,recurrence_until,occurred_on,kind,amount_cents,currency,description,category,method,notes,scope,client_id,project_id",
    )
    .neq("recurrence", "none")
    .not("recurrence_group", "is", null);
  if (error) throw error;

  const groups = new Map<string, RecurringTx[]>();
  for (const t of (data ?? []) as RecurringTx[]) {
    const arr = groups.get(t.recurrence_group) ?? [];
    arr.push(t);
    groups.set(t.recurrence_group, arr);
  }

  for (const [group, items] of groups) {
    try {
      await topUpFinanceGroup(items);
    } catch (err) {
      log.warn({ err, group }, "Falha ao renovar recorrência financeira");
    }
  }
}

async function topUpFinanceGroup(items: RecurringTx[]): Promise<void> {
  if (items.length === 0) return;
  let template = items[0]!;
  let minDate = template.occurred_on;
  for (const t of items) {
    if (t.occurred_on < minDate) minDate = t.occurred_on;
    if (t.occurred_on > template.occurred_on) template = t; // mais recente = molde
  }

  const through = addMonthsISO(
    localToday(),
    RECURRENCE_HORIZON_MONTHS[template.recurrence],
  );
  const dates = recurrenceDates({
    startOn: minDate,
    recurrence: template.recurrence,
    until: template.recurrence_until,
    throughOn: through,
    fromAfter: template.occurred_on,
  });
  if (dates.length === 0) return;

  const rows = dates.map((occurred_on) => ({
    user_id: template.user_id,
    kind: template.kind,
    amount_cents: template.amount_cents,
    currency: template.currency,
    description: template.description,
    category: template.category,
    method: template.method,
    notes: template.notes,
    scope: template.scope,
    client_id: template.client_id,
    project_id: template.project_id,
    occurred_on,
    recurrence: template.recurrence,
    recurrence_group: template.recurrence_group,
    recurrence_until: template.recurrence_until,
  }));
  const { error } = await supabaseAdmin.from("transactions").insert(rows);
  if (error) throw error;
}

/** Inicia a renovação automática (mensalidades + recorrências) enquanto o servidor viver. */
export function startRecurringBilling(log: FastifyBaseLogger): void {
  log.info("Renovação de mensalidades e recorrências iniciada (a cada 6h).");
  const run = () => {
    void topUpRecurringBilling(log).catch((err) =>
      log.warn({ err }, "Falha no ciclo de renovação de mensalidades"),
    );
    void topUpRecurringFinance(log).catch((err) =>
      log.warn({ err }, "Falha no ciclo de renovação de recorrências financeiras"),
    );
  };
  run(); // primeira renovação imediata
  setInterval(run, TOP_UP_INTERVAL_MS);
}
