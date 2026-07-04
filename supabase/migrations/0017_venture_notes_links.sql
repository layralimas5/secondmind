-- ============================================================
-- SecondMind OS — Ventures: campo de notas livres e lista de
-- links extras (além de repositório/produção).
-- Cole no Supabase > SQL Editor e execute (depois do 0016).
-- ============================================================

alter table public.ventures
  add column if not exists notes text check (char_length(notes) <= 10000);

-- Links extras: array de objetos { "label": ..., "url": ... }.
alter table public.ventures
  add column if not exists links jsonb not null default '[]'::jsonb;
