-- ============================================================
-- SecondMind OS — Notificações proativas.
-- O backend (sempre ligado) gera avisos de compromissos, tarefas e
-- pagamentos; o app mostra no sino e o sistema mostra um toast nativo.
-- Cole no Supabase > SQL Editor e execute (depois do 0009).
-- ============================================================

create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  -- event_reminder | task_due | payment_due | daily_briefing | assistant | info
  kind        text not null,
  title       text not null check (char_length(title) between 1 and 300),
  body        text check (char_length(body) <= 2000),
  ref_type    text,           -- event | task | payment | briefing | assistant
  ref_id      text,           -- id da entidade relacionada
  url         text,           -- deep link opcional (ex.: /agenda)
  -- chave única por usuário para não duplicar o mesmo aviso
  dedupe_key  text not null,
  read        boolean not null default false,
  -- toast nativo já exibido pelo backend?
  delivered   boolean not null default false,
  created_at  timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);
create index if not exists notifications_undelivered_idx
  on public.notifications (delivered) where delivered = false;

-- ── RLS: dono via user_id (o backend usa service role e ignora RLS) ──
alter table public.notifications enable row level security;

drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own" on public.notifications
  for select using (auth.uid() = user_id);
drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own" on public.notifications
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "notifications_delete_own" on public.notifications;
create policy "notifications_delete_own" on public.notifications
  for delete using (auth.uid() = user_id);
