-- ============================================================
-- SecondMind OS — Objetivos (OKR).
-- Objetivo = direção qualitativa, aspiracional (o "onde chegar").
-- Metas (tabela goals) passam a poder pertencer a um objetivo e a
-- guardar valor atual/alvo/unidade para medir o progresso.
-- Cole no Supabase > SQL Editor e execute (depois do 0021).
-- ============================================================

-- ── Objetivos ────────────────────────────────────────────────
create table if not exists public.objectives (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 200),
  description  text check (char_length(description) <= 5000),
  category     text check (char_length(category) <= 60),
  status       text not null default 'active'
               check (status in ('active','done','paused')),
  target_date  date,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists objectives_user_status_idx
  on public.objectives (user_id, status);

drop trigger if exists set_updated_at on public.objectives;
create trigger set_updated_at before update on public.objectives
  for each row execute function public.set_updated_at();

alter table public.objectives enable row level security;

drop policy if exists "objectives_select_own" on public.objectives;
create policy "objectives_select_own" on public.objectives
  for select using (auth.uid() = user_id);
drop policy if exists "objectives_insert_own" on public.objectives;
create policy "objectives_insert_own" on public.objectives
  for insert with check (auth.uid() = user_id);
drop policy if exists "objectives_update_own" on public.objectives;
create policy "objectives_update_own" on public.objectives
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "objectives_delete_own" on public.objectives;
create policy "objectives_delete_own" on public.objectives
  for delete using (auth.uid() = user_id);

-- ── Metas mensuráveis + vínculo com objetivo ─────────────────
-- Apagar o objetivo NÃO apaga a meta: ela só fica "solta" (set null).
alter table public.goals
  add column if not exists objective_id uuid
    references public.objectives (id) on delete set null,
  add column if not exists current_value numeric,
  add column if not exists target_value  numeric,
  add column if not exists unit          text check (char_length(unit) <= 20);
create index if not exists goals_objective_idx on public.goals (objective_id);
