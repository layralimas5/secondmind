import { z } from "zod";
import { addMonthsISO } from "./project.js";

export const TransactionKind = z.enum(["income", "expense"]);
export type TransactionKind = z.infer<typeof TransactionKind>;

/** Recorrência de um lançamento (conta/receita que se repete). */
export const TransactionRecurrence = z.enum([
  "none",
  "weekly",
  "monthly",
  "yearly",
]);
export type TransactionRecurrence = z.infer<typeof TransactionRecurrence>;

export const RECURRENCE_LABELS: Record<TransactionRecurrence, string> = {
  none: "Não repete",
  weekly: "Semanal",
  monthly: "Mensal",
  yearly: "Anual",
};

/** Quantos meses à frente materializamos cada tipo de recorrência. */
export const RECURRENCE_HORIZON_MONTHS: Record<
  Exclude<TransactionRecurrence, "none">,
  number
> = {
  weekly: 3,
  monthly: 12,
  yearly: 36,
};

function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const base = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + days));
  return base.toISOString().slice(0, 10);
}

/**
 * Datas de uma série recorrente a partir de `startOn`, uma por período, até
 * `throughOn` (horizonte) e nunca depois de `until`. `fromAfter` gera só o que
 * falta (idempotência na renovação). Inclui `startOn` quando não há `fromAfter`.
 */
export function recurrenceDates(opts: {
  startOn: string; // YYYY-MM-DD
  recurrence: Exclude<TransactionRecurrence, "none">;
  until?: string | null;
  throughOn: string;
  fromAfter?: string | null;
}): string[] {
  const { startOn, recurrence, until, throughOn, fromAfter } = opts;
  const out: string[] = [];
  for (let i = 0; i < 600; i++) {
    const due =
      recurrence === "weekly"
        ? addDaysISO(startOn, i * 7)
        : recurrence === "yearly"
          ? addMonthsISO(startOn, i * 12)
          : addMonthsISO(startOn, i);
    if (until && due > until) break;
    if (due > throughOn) break;
    if (!fromAfter || due > fromAfter) out.push(due);
  }
  return out;
}

export const TransactionScope = z.enum(["personal", "business"]);
export type TransactionScope = z.infer<typeof TransactionScope>;

export const FinanceMethod = z.enum([
  "dinheiro",
  "pix",
  "credito",
  "debito",
  "transferencia",
  "boleto",
  "outro",
]);
export type FinanceMethod = z.infer<typeof FinanceMethod>;

export const FINANCE_METHOD_LABELS: Record<FinanceMethod, string> = {
  dinheiro: "Dinheiro",
  pix: "Pix",
  credito: "Crédito",
  debito: "Débito",
  transferencia: "Transferência",
  boleto: "Boleto",
  outro: "Outro",
};

/** Categorias sugeridas (texto livre, mas com presets úteis). */
export const EXPENSE_CATEGORIES = [
  "Alimentação",
  "Mercado",
  "Transporte",
  "Moradia",
  "Contas",
  "Saúde",
  "Educação",
  "Lazer",
  "Assinaturas",
  "Impostos",
  "Investimentos",
  "Outros",
] as const;

export const INCOME_CATEGORIES = [
  "Salário",
  "Cliente",
  "Freelance",
  "Reembolso",
  "Rendimentos",
  "Outros",
] as const;

export const FinanceCategorySchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  name: z.string().min(1).max(80),
  kind: TransactionKind,
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#6366f1"),
  created_at: z.string().datetime({ offset: true }),
});
export type FinanceCategory = z.infer<typeof FinanceCategorySchema>;

export const TransactionSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  category_id: z.string().uuid().nullable().default(null),
  kind: TransactionKind,
  /** Valor em centavos para evitar erro de ponto flutuante. */
  amount_cents: z.number().int(),
  currency: z.string().length(3).default("BRL"),
  description: z.string().max(280).nullable().default(null),
  occurred_on: z.string().date(),
  // Quando a despesa foi confirmada como paga. Nulo = a pagar (fora do saldo).
  // Só se aplica a despesas; receitas seguem pela data (occurred_on).
  paid_at: z.string().datetime({ offset: true }).nullable().default(null),
  scope: TransactionScope.default("personal"),
  client_id: z.string().uuid().nullable().default(null),
  project_id: z.string().uuid().nullable().default(null),
  category: z.string().max(60).nullable().default(null),
  method: FinanceMethod.nullable().default(null),
  notes: z.string().max(2000).nullable().default(null),
  // Cofrinho ("outro bolso"): não é receita nem despesa, mas move dinheiro para
  // fora da conta. Sinal invertido — income = depósito (guarda), expense = retirada.
  savings: z.boolean().default(false),
  recurrence: TransactionRecurrence.default("none"),
  recurrence_group: z.string().uuid().nullable().default(null),
  recurrence_until: z.string().date().nullable().default(null),
  created_at: z.string().datetime({ offset: true }),
  updated_at: z.string().datetime({ offset: true }),
});
export type Transaction = z.infer<typeof TransactionSchema>;

export const CreateTransactionSchema = z.object({
  category_id: z.string().uuid().nullable().optional(),
  kind: TransactionKind,
  amount_cents: z.number().int().positive(),
  currency: z.string().length(3).optional(),
  description: z.string().max(280).nullable().optional(),
  occurred_on: z.string().date(),
  paid_at: z.string().datetime({ offset: true }).nullable().optional(),
  scope: TransactionScope.optional(),
  client_id: z.string().uuid().nullable().optional(),
  project_id: z.string().uuid().nullable().optional(),
  category: z.string().max(60).nullable().optional(),
  method: FinanceMethod.nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  savings: z.boolean().optional(),
  recurrence: TransactionRecurrence.optional(),
  recurrence_until: z.string().date().nullable().optional(),
});
export type CreateTransactionInput = z.infer<typeof CreateTransactionSchema>;

export const UpdateTransactionSchema = CreateTransactionSchema.partial();
export type UpdateTransactionInput = z.infer<typeof UpdateTransactionSchema>;

/** Resumo financeiro para o dashboard. */
export const FinanceSummarySchema = z.object({
  period_start: z.string().date(),
  period_end: z.string().date(),
  income_cents: z.number().int(),
  expense_cents: z.number().int(),
  // Guardado no cofrinho no mês (depósitos − retiradas). Não é despesa —
  // o dinheiro não foi gasto, só mudou de bolso —, mas sai do saldo.
  saved_cents: z.number().int().default(0),
  // Receitas − despesas pagas − guardado no cofrinho.
  balance_cents: z.number().int(),
  // Despesas do mês ainda a vencer (data futura, dentro do mês corrente).
  upcoming_expense_cents: z.number().int().default(0),
});
export type FinanceSummary = z.infer<typeof FinanceSummarySchema>;
