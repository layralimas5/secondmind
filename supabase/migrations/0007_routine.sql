-- ============================================================
-- SecondMind OS — Rotina (vida pessoal: saúde, leitura, devocional...)
-- Cole no Supabase > SQL Editor e execute (depois do 0006).
-- ============================================================

-- Itens da rotina (hábitos diários que você define).
create table if not exists public.routine_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 120),
  icon        text,
  sort        int not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);
create index if not exists routine_items_user_idx on public.routine_items (user_id, sort);

-- Registro diário de conclusão de cada item.
create table if not exists public.routine_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  item_id     uuid not null references public.routine_items (id) on delete cascade,
  log_date    date not null default current_date,
  done        boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (user_id, item_id, log_date)
);
create index if not exists routine_logs_user_date_idx on public.routine_logs (user_id, log_date);

-- RLS: dono via user_id
alter table public.routine_items enable row level security;
alter table public.routine_logs  enable row level security;

do $$
declare t text;
begin
  foreach t in array array['routine_items','routine_logs']
  loop
    execute format('drop policy if exists "%1$s_select_own" on public.%1$I;', t);
    execute format('create policy "%1$s_select_own" on public.%1$I
                      for select using (auth.uid() = user_id);', t);
    execute format('drop policy if exists "%1$s_insert_own" on public.%1$I;', t);
    execute format('create policy "%1$s_insert_own" on public.%1$I
                      for insert with check (auth.uid() = user_id);', t);
    execute format('drop policy if exists "%1$s_update_own" on public.%1$I;', t);
    execute format('create policy "%1$s_update_own" on public.%1$I
                      for update using (auth.uid() = user_id)
                      with check (auth.uid() = user_id);', t);
    execute format('drop policy if exists "%1$s_delete_own" on public.%1$I;', t);
    execute format('create policy "%1$s_delete_own" on public.%1$I
                      for delete using (auth.uid() = user_id);', t);
  end loop;
end $$;
