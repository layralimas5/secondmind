-- ============================================================
-- SecondMind OS — Detalhes extras nas tarefas:
-- categoria, data de início, tempo estimado e checklist (subtarefas).
-- Cole no Supabase > SQL Editor e execute (depois do 0007).
-- ============================================================

-- ── Novas colunas em tasks ───────────────────────────────────
alter table public.tasks
  add column if not exists category text
    check (category is null or char_length(category) <= 60);
alter table public.tasks
  add column if not exists start_date timestamptz;
alter table public.tasks
  add column if not exists estimated_minutes int
    check (estimated_minutes is null or estimated_minutes >= 0);

-- ── Subtarefas (checklist de uma tarefa) ─────────────────────
create table if not exists public.task_subtasks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  task_id     uuid not null references public.tasks (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 280),
  done        boolean not null default false,
  position    int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists task_subtasks_user_task_idx
  on public.task_subtasks (user_id, task_id);

drop trigger if exists set_updated_at on public.task_subtasks;
create trigger set_updated_at before update on public.task_subtasks
  for each row execute function public.set_updated_at();

-- ── RLS: dono via user_id ────────────────────────────────────
alter table public.task_subtasks enable row level security;

drop policy if exists "task_subtasks_select_own" on public.task_subtasks;
create policy "task_subtasks_select_own" on public.task_subtasks
  for select using (auth.uid() = user_id);
drop policy if exists "task_subtasks_insert_own" on public.task_subtasks;
create policy "task_subtasks_insert_own" on public.task_subtasks
  for insert with check (auth.uid() = user_id);
drop policy if exists "task_subtasks_update_own" on public.task_subtasks;
create policy "task_subtasks_update_own" on public.task_subtasks
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "task_subtasks_delete_own" on public.task_subtasks;
create policy "task_subtasks_delete_own" on public.task_subtasks
  for delete using (auth.uid() = user_id);
