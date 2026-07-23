-- ============================================================
-- SecondMind OS — Rotina: período do dia + frequência semanal.
-- period: em que parte do dia o hábito acontece.
-- days_of_week: em quais dias ele "vale" (0=domingo … 6=sábado).
-- Cole no Supabase > SQL Editor e execute (depois do 0022).
-- ============================================================

alter table public.routine_items
  add column if not exists period text not null default 'anytime'
    check (period in ('morning','afternoon','evening','anytime')),
  add column if not exists days_of_week int[] not null
    default '{0,1,2,3,4,5,6}';
