import { z } from "zod";

export const ProjectStatus = z.enum(["open", "done", "canceled"]);
export type ProjectStatus = z.infer<typeof ProjectStatus>;

/**
 * Como o projeto é cobrado:
 * - one_off: valor único (entrada + parcelas ou cobranças manuais).
 * - monthly: mensalidade recorrente (assinatura/contrato mensal).
 * - none: sem cobrança / já pago (não gera recebível).
 */
export const BillingType = z.enum(["one_off", "monthly", "none"]);
export type BillingType = z.infer<typeof BillingType>;

export const BILLING_TYPE_LABELS: Record<BillingType, string> = {
  one_off: "Valor único",
  monthly: "Mensalidade",
  none: "Sem cobrança / já pago",
};

/** Quantos meses de recebíveis mantemos gerados à frente para mensalidades. */
export const RECURRING_HORIZON_MONTHS = 12;

export const PaymentKind = z.enum(["entrada", "parcela"]);
export type PaymentKind = z.infer<typeof PaymentKind>;

export const PaymentMethod = z.enum(["credito", "debito"]);
export type PaymentMethod = z.infer<typeof PaymentMethod>;

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  credito: "Crédito",
  debito: "Débito",
};

export const ProjectSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  client_id: z.string().uuid().nullable().default(null),
  company_id: z.string().uuid().nullable().default(null),
  title: z.string().min(1).max(200),
  description: z.string().max(5000).nullable().default(null),
  total_amount_cents: z.number().int().nonnegative(),
  status: ProjectStatus.default("open"),
  payment_method: PaymentMethod.default("debito"),
  installments: z.number().int().nonnegative().default(1),
  // Cobrança recorrente (mensalidade).
  billing_type: BillingType.default("one_off"),
  monthly_amount_cents: z.number().int().nonnegative().default(0),
  billing_day: z.number().int().min(1).max(31).nullable().default(null),
  recurrence_until: z.string().date().nullable().default(null),
  started_on: z.string().date(),
  created_at: z.string().datetime({ offset: true }),
  updated_at: z.string().datetime({ offset: true }),
});
export type Project = z.infer<typeof ProjectSchema>;

export const ProjectPaymentSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  project_id: z.string().uuid(),
  client_id: z.string().uuid().nullable().default(null),
  kind: PaymentKind,
  seq: z.number().int(),
  amount_cents: z.number().int().positive(),
  // Cobrança condicional (ex.: "até sair a obra") não tem data → null.
  due_on: z.string().date().nullable().default(null),
  note: z.string().max(300).nullable().default(null),
  paid: z.boolean().default(false),
  paid_on: z.string().date().nullable().default(null),
  transaction_id: z.string().uuid().nullable().default(null),
  created_at: z.string().datetime({ offset: true }),
  updated_at: z.string().datetime({ offset: true }),
});
export type ProjectPayment = z.infer<typeof ProjectPaymentSchema>;

/** Cobrança montada manualmente no formulário (modo manual). */
export const ChargeDraftSchema = z.object({
  kind: PaymentKind,
  seq: z.number().int(),
  amount_cents: z.number().int().positive(),
  due_on: z.string().date().nullable(),
  note: z.string().max(300).nullable().optional(),
});
export type ChargeDraft = z.infer<typeof ChargeDraftSchema>;

/** Dados do formulário "Novo projeto" (valores em centavos). */
export const CreateProjectInput = z.object({
  client_id: z.string().uuid().nullable().optional(),
  company_id: z.string().uuid().nullable().optional(),
  title: z.string().min(1).max(200),
  description: z.string().max(5000).nullable().optional(),
  total_amount_cents: z.number().int().nonnegative(),
  payment_method: PaymentMethod.default("debito"),
  entrada_cents: z.number().int().nonnegative().default(0),
  installments: z.number().int().min(0).max(120).default(1),
  started_on: z.string().date(),
  // Tipo de cobrança + campos da mensalidade (quando billing_type = monthly).
  billing_type: BillingType.default("one_off"),
  monthly_amount_cents: z.number().int().nonnegative().default(0),
  billing_day: z.number().int().min(1).max(31).nullable().optional(),
  recurrence_until: z.string().date().nullable().optional(),
  // Modo manual: cobranças montadas à mão. Se presente, ignora o schedule automático.
  charges: z.array(ChargeDraftSchema).optional(),
});
export type CreateProjectInput = z.infer<typeof CreateProjectInput>;

/** Campos editáveis de um projeto (não mexe nas cobranças já geradas). */
export const UpdateProjectInput = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(5000).nullable().optional(),
  status: ProjectStatus.optional(),
  total_amount_cents: z.number().int().nonnegative().optional(),
  started_on: z.string().date().optional(),
  company_id: z.string().uuid().nullable().optional(),
});
export type UpdateProjectInput = z.infer<typeof UpdateProjectInput>;

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  open: "Em andamento",
  done: "Concluído",
  canceled: "Cancelado",
};

export interface ScheduleItem {
  kind: PaymentKind;
  seq: number;
  amount_cents: number;
  due_on: string; // YYYY-MM-DD
}

function addMonths(iso: string, months: number): string {
  const parts = iso.split("-").map(Number);
  const y = parts[0] ?? 1970;
  const m = parts[1] ?? 1;
  const d = parts[2] ?? 1;
  const base = new Date(Date.UTC(y, m - 1 + months, d));
  return base.toISOString().slice(0, 10);
}

/**
 * Gera as cobranças que VOCÊ recebe.
 *
 * - Crédito: o cliente parcela no cartão, mas você recebe o valor total
 *   de uma vez → uma única cobrança cheia (vencimento na data de início).
 * - Débito: entrada (vence em `startOn`) + parcelas mensais iguais a partir
 *   do mês seguinte; a última parcela absorve o arredondamento.
 */
export function generateSchedule(input: {
  method?: PaymentMethod;
  totalCents: number;
  entradaCents: number;
  installments: number;
  startOn: string;
}): ScheduleItem[] {
  const { method = "debito", totalCents, entradaCents, installments, startOn } =
    input;

  if (method === "credito") {
    if (totalCents <= 0) return [];
    return [
      { kind: "parcela", seq: 1, amount_cents: totalCents, due_on: startOn },
    ];
  }

  const items: ScheduleItem[] = [];

  const entrada = Math.min(Math.max(entradaCents, 0), totalCents);
  if (entrada > 0) {
    items.push({ kind: "entrada", seq: 0, amount_cents: entrada, due_on: startOn });
  }

  const remaining = totalCents - entrada;
  const n = Math.max(0, Math.floor(installments));
  if (remaining > 0 && n > 0) {
    const base = Math.floor(remaining / n);
    let accumulated = 0;
    for (let i = 1; i <= n; i++) {
      const isLast = i === n;
      const amount = isLast ? remaining - accumulated : base;
      accumulated += amount;
      items.push({
        kind: "parcela",
        seq: i,
        amount_cents: amount,
        due_on: addMonths(startOn, i),
      });
    }
  } else if (remaining > 0 && n === 0) {
    // Sem parcelas: o restante vira uma cobrança única no mês seguinte.
    items.push({
      kind: "parcela",
      seq: 1,
      amount_cents: remaining,
      due_on: addMonths(startOn, 1),
    });
  }

  return items;
}

/** Soma `months` a uma data YYYY-MM-DD, preservando o dia (público). */
export function addMonthsISO(iso: string, months: number): string {
  return addMonths(iso, months);
}

function lastDayOfMonth(year: number, month0: number): number {
  return new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();
}

function ymd(year: number, month0: number, day: number): string {
  return `${year}-${String(month0 + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * Datas de vencimento de uma mensalidade, uma por mês.
 *
 * A cobrança cai no `billingDay` de cada mês (ou no dia do início, se não
 * informado), começando no mês de `startOn` — pulando para o mês seguinte se o
 * dia já passou. Gera até `throughOn` (horizonte) e nunca depois de `until`.
 * `fromAfter` permite gerar só o que falta (idempotência na renovação).
 */
export function monthlyDueDates(opts: {
  startOn: string; // YYYY-MM-DD — início do contrato
  billingDay?: number | null; // 1..31 (padrão: dia do início)
  until?: string | null; // YYYY-MM-DD inclusivo, ou null = indefinido
  throughOn: string; // YYYY-MM-DD — não gera além disto
  fromAfter?: string | null; // só datas > isto (renovação)
}): string[] {
  const { startOn, throughOn } = opts;
  const parts = startOn.split("-").map(Number);
  const sy = parts[0] ?? 1970;
  const sm0 = (parts[1] ?? 1) - 1;
  const sd = parts[2] ?? 1;
  const day = opts.billingDay ?? sd;

  let y = sy;
  let m0 = sm0;
  // Se o primeiro vencimento no mês de início já passou, começa no mês seguinte.
  if (ymd(y, m0, Math.min(day, lastDayOfMonth(y, m0))) < startOn) {
    m0 += 1;
    if (m0 > 11) {
      m0 = 0;
      y += 1;
    }
  }

  const out: string[] = [];
  for (let i = 0; i < 600; i++) {
    const due = ymd(y, m0, Math.min(day, lastDayOfMonth(y, m0)));
    if (opts.until && due > opts.until) break;
    if (due > throughOn) break;
    if (!opts.fromAfter || due > opts.fromAfter) out.push(due);
    m0 += 1;
    if (m0 > 11) {
      m0 = 0;
      y += 1;
    }
  }
  return out;
}
