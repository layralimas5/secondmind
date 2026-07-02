-- ============================================================
-- SecondMind OS — Cobranças flexíveis / manuais.
-- Permite cobranças SEM data fixa (condicionais, ex.: "até sair a
-- obra") e uma observação/condição em texto por cobrança.
-- Cole no Supabase > SQL Editor e execute (depois do 0010).
-- ============================================================

-- Cobrança condicional não tem vencimento definido → due_on nulo.
alter table public.project_payments
  alter column due_on drop not null;

-- Observação/condição da cobrança (ex.: "50% à vista", "até sair a obra").
alter table public.project_payments
  add column if not exists note text
    check (note is null or char_length(note) <= 300);
