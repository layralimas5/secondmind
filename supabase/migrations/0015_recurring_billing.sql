-- ============================================================
-- SecondMind OS — Cobrança recorrente (mensalidade/contrato) e
-- projeto "sem cobrança / já pago".
-- Cole no Supabase > SQL Editor e execute (depois do 0014).
-- ============================================================

-- Tipo de cobrança do projeto:
--   one_off  → valor único (entrada + parcelas / manual) — comportamento atual
--   monthly  → mensalidade recorrente (assinatura/contrato mensal)
--   none     → sem cobrança / já pago (não gera recebível)
alter table public.projects
  add column if not exists billing_type text not null default 'one_off'
    check (billing_type in ('one_off','monthly','none'));

-- Valor da mensalidade (quando billing_type = monthly).
alter table public.projects
  add column if not exists monthly_amount_cents bigint not null default 0
    check (monthly_amount_cents >= 0);

-- Dia do mês em que a mensalidade vence (1..31). Nulo = dia do início.
alter table public.projects
  add column if not exists billing_day int
    check (billing_day is null or (billing_day between 1 and 31));

-- Fim da recorrência (inclusivo). Nulo = indefinida (segue renovando).
alter table public.projects
  add column if not exists recurrence_until date;
