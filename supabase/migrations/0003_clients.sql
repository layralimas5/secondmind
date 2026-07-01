-- ============================================================
-- SecondMind OS — Workspace: Clientes
-- Cole no Supabase > SQL Editor e execute (depois do 0002).
-- ============================================================

create table if not exists public.clients (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 160),
  company     text check (char_length(company) <= 160),
  email       text check (char_length(email) <= 160),
  phone       text check (char_length(phone) <= 40),
  status      text not null default 'active'
              check (status in ('lead','active','inactive')),
  notes       text check (char_length(notes) <= 5000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists clients_user_idx on public.clients (user_id, created_at desc);
create index if not exists clients_user_status_idx on public.clients (user_id, status);

-- updated_at automático (reusa a função do 0001)
drop trigger if exists set_updated_at on public.clients;
create trigger set_updated_at before update on public.clients
  for each row execute function public.set_updated_at();

-- RLS: dono via user_id
alter table public.clients enable row level security;

drop policy if exists "clients_select_own" on public.clients;
create policy "clients_select_own" on public.clients
  for select using (auth.uid() = user_id);

drop policy if exists "clients_insert_own" on public.clients;
create policy "clients_insert_own" on public.clients
  for insert with check (auth.uid() = user_id);

drop policy if exists "clients_update_own" on public.clients;
create policy "clients_update_own" on public.clients
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "clients_delete_own" on public.clients;
create policy "clients_delete_own" on public.clients
  for delete using (auth.uid() = user_id);
