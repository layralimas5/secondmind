-- ============================================================
-- SecondMind OS — Ventures: seus projetos/produtos em
-- desenvolvimento (SaaS, apps, sites). Kanban por estágio +
-- milestones para acompanhar o andamento de cada um.
-- Cole no Supabase > SQL Editor e execute (depois do 0015).
-- ============================================================

-- ── Ventures (projeto/produto próprio) ───────────────────────
create table if not exists public.ventures (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 200),
  description  text check (char_length(description) <= 5000),
  stage        text not null default 'idea'
               check (stage in ('idea','building','testing','live','paused')),
  kind         text not null default 'saas'
               check (kind in ('saas','app','website','mobile','other')),
  priority     text not null default 'medium'
               check (priority in ('low','medium','high')),
  repo_url     text check (char_length(repo_url) <= 500),
  live_url     text check (char_length(live_url) <= 500),
  tech_stack   text[] not null default '{}',
  started_on   date not null default current_date,
  target_date  date,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists ventures_user_stage_idx on public.ventures (user_id, stage);

drop trigger if exists set_updated_at on public.ventures;
create trigger set_updated_at before update on public.ventures
  for each row execute function public.set_updated_at();

-- ── Milestones (etapas que geram o progresso do venture) ─────
create table if not exists public.venture_milestones (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  venture_id  uuid not null references public.ventures (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 200),
  done        boolean not null default false,
  position    int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists venture_milestones_venture_idx
  on public.venture_milestones (user_id, venture_id);

drop trigger if exists set_updated_at on public.venture_milestones;
create trigger set_updated_at before update on public.venture_milestones
  for each row execute function public.set_updated_at();

-- ── RLS: dono via user_id ────────────────────────────────────
alter table public.ventures           enable row level security;
alter table public.venture_milestones enable row level security;

do $$
declare t text;
begin
  foreach t in array array['ventures','venture_milestones']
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
