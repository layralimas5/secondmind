-- ============================================================
-- SecondMind OS — Cofrinho (poupança) no financeiro pessoal.
-- Lançamentos marcados como "savings" não entram no saldo do mês;
-- só somam/subtraem no total guardado do cofrinho.
--   savings + kind=income  → depósito (guarda dinheiro)
--   savings + kind=expense → retirada (tira do cofrinho)
-- Cole no Supabase > SQL Editor e execute (depois do 0018).
-- ============================================================

alter table public.transactions
  add column if not exists savings boolean not null default false;

create index if not exists transactions_user_savings_idx
  on public.transactions (user_id, savings);
