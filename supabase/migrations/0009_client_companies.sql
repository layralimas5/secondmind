-- ============================================================
-- SecondMind OS — Múltiplas empresas por cliente.
-- Um cliente (pessoa/contato) pode ter várias empresas, e cada
-- projeto pode ser vinculado a uma delas.
-- Cole no Supabase > SQL Editor e execute (depois do 0008).
-- ============================================================

-- ── Empresas de um cliente ───────────────────────────────────
create table if not exists public.client_companies (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  client_id   uuid not null references public.clients (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 160),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists client_companies_user_client_idx
  on public.client_companies (user_id, client_id);

drop trigger if exists set_updated_at on public.client_companies;
create trigger set_updated_at before update on public.client_companies
  for each row execute function public.set_updated_at();

-- ── Projeto pode apontar para uma empresa do cliente ─────────
alter table public.projects
  add column if not exists company_id uuid
    references public.client_companies (id) on delete set null;

-- ── RLS: dono via user_id ────────────────────────────────────
alter table public.client_companies enable row level security;

drop policy if exists "client_companies_select_own" on public.client_companies;
create policy "client_companies_select_own" on public.client_companies
  for select using (auth.uid() = user_id);
drop policy if exists "client_companies_insert_own" on public.client_companies;
create policy "client_companies_insert_own" on public.client_companies
  for insert with check (auth.uid() = user_id);
drop policy if exists "client_companies_update_own" on public.client_companies;
create policy "client_companies_update_own" on public.client_companies
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "client_companies_delete_own" on public.client_companies;
create policy "client_companies_delete_own" on public.client_companies
  for delete using (auth.uid() = user_id);
