-- ============================================================
-- SecondMind OS — Metas (objetivos pessoais/profissionais).
-- Cada meta tem status, progresso (0..100) e data-alvo opcional.
-- Cole no Supabase > SQL Editor e execute (depois do 0020).
-- ============================================================

create table if not exists public.goals (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 200),
  description  text check (char_length(description) <= 5000),
  category     text check (char_length(category) <= 60),
  status       text not null default 'active'
               check (status in ('active','done','paused')),
  progress     int not null default 0 check (progress between 0 and 100),
  target_date  date,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists goals_user_status_idx on public.goals (user_id, status);

drop trigger if exists set_updated_at on public.goals;
create trigger set_updated_at before update on public.goals
  for each row execute function public.set_updated_at();

-- ── RLS: dono via user_id ────────────────────────────────────
alter table public.goals enable row level security;

drop policy if exists "goals_select_own" on public.goals;
create policy "goals_select_own" on public.goals
  for select using (auth.uid() = user_id);
drop policy if exists "goals_insert_own" on public.goals;
create policy "goals_insert_own" on public.goals
  for insert with check (auth.uid() = user_id);
drop policy if exists "goals_update_own" on public.goals;
create policy "goals_update_own" on public.goals
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "goals_delete_own" on public.goals;
create policy "goals_delete_own" on public.goals
  for delete using (auth.uid() = user_id);
