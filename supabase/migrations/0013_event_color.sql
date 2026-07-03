-- ============================================================
-- SecondMind OS — Cor por evento na agenda.
-- Cor local (só do app); a sincronização do Google não a sobrescreve.
-- Cole no Supabase > SQL Editor e execute (depois do 0012).
-- ============================================================

alter table public.calendar_events
  add column if not exists color text
    check (color is null or color ~ '^#[0-9a-fA-F]{6}$');
