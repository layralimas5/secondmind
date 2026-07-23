-- ============================================================
-- SecondMind OS — Baixa de despesas (pago vs. a pagar).
-- Uma despesa só é abatida do saldo depois de confirmada como paga.
-- A data de vencimento (occurred_on) continua servindo de referência;
-- paid_at nulo = ainda a pagar (aparece em "A vencer", não no saldo).
--   paid_at nulo      → despesa a pagar / vencida (fora do saldo)
--   paid_at preenchido→ despesa paga (entra no saldo do mês)
-- Receitas não usam paid_at: continuam pela data (occurred_on).
-- Cole no Supabase > SQL Editor e execute (depois do 0023).
-- ============================================================

alter table public.transactions
  add column if not exists paid_at timestamptz;

-- Backfill: preserva os números atuais. Toda despesa cuja data já chegou
-- (<= hoje) era considerada realizada, então nasce marcada como paga.
-- Despesas futuras seguem "a pagar" (paid_at nulo).
update public.transactions
   set paid_at = now()
 where kind = 'expense'
   and paid_at is null
   and occurred_on <= current_date;

-- Consulta rápida das despesas ainda em aberto (a vencer / vencidas).
create index if not exists transactions_unpaid_expense_idx
  on public.transactions (user_id, occurred_on)
  where kind = 'expense' and paid_at is null;
