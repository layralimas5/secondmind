-- ============================================================
-- SecondMind OS — Financeiro: ficha detalhada do lançamento
-- Cole no Supabase > SQL Editor e execute (depois do 0005).
-- ============================================================

alter table public.transactions
  add column if not exists category text check (char_length(category) <= 60);
alter table public.transactions
  add column if not exists method text
    check (method in ('dinheiro','pix','credito','debito','transferencia','boleto','outro'));
alter table public.transactions
  add column if not exists notes text check (char_length(notes) <= 2000);

create index if not exists transactions_user_category_idx
  on public.transactions (user_id, category);
