-- ============================================================
-- SecondMind OS — Suporte a excluir "somente este" ou "toda a série"
-- de eventos recorrentes. Guarda o id do evento-mestre (série) do
-- Google em cada ocorrência sincronizada.
-- Cole no Supabase > SQL Editor e execute (depois do 0013).
-- ============================================================

alter table public.calendar_events
  add column if not exists recurring_event_id text;

create index if not exists calendar_events_recurring_idx
  on public.calendar_events (recurring_event_id)
  where recurring_event_id is not null;
