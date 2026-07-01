import { z } from "zod";

export const TransactionKind = z.enum(["income", "expense"]);
export type TransactionKind = z.infer<typeof TransactionKind>;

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
  scope: TransactionScope.default("personal"),
  client_id: z.string().uuid().nullable().default(null),
  project_id: z.string().uuid().nullable().default(null),
  category: z.string().max(60).nullable().default(null),
  method: FinanceMethod.nullable().default(null),
  notes: z.string().max(2000).nullable().default(null),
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
  scope: TransactionScope.optional(),
  client_id: z.string().uuid().nullable().optional(),
  project_id: z.string().uuid().nullable().optional(),
  category: z.string().max(60).nullable().optional(),
  method: FinanceMethod.nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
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
  balance_cents: z.number().int(),
});
export type FinanceSummary = z.infer<typeof FinanceSummarySchema>;
