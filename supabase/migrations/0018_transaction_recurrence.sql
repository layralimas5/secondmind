-- ============================================================
-- SecondMind OS — Recorrência de lançamentos (financeiro pessoal).
-- Uma conta/receita que se repete (semanal/mensal/anual) gera vários
-- lançamentos agendados, ligados por um recurrence_group.
-- Cole no Supabase > SQL Editor e execute (depois do 0017).
-- ============================================================

alter table public.transactions
  add column if not exists recurrence text not null default 'none'
    check (recurrence in ('none','weekly','monthly','yearly'));

-- Liga todas as ocorrências de uma mesma série.
alter table public.transactions
  add column if not exists recurrence_group uuid;

-- Fim da recorrência (inclusivo). Nulo = indefinida (segue renovando).
alter table public.transactions
  add column if not exists recurrence_until date;

create index if not exists transactions_recurrence_group_idx
  on public.transactions (user_id, recurrence_group);
