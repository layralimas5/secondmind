-- ============================================================
-- SecondMind OS — Configuração da assistente (por usuário).
-- Nome, tom e instruções personalizadas que o backend injeta no
-- system prompt do assistente.
-- Cole no Supabase > SQL Editor e execute (depois do 0019).
-- ============================================================

alter table public.profiles
  add column if not exists assistant_name text
    check (assistant_name is null or char_length(assistant_name) <= 40);

alter table public.profiles
  add column if not exists assistant_tone text not null default 'calorosa'
    check (assistant_tone in ('calorosa','direta','formal'));

alter table public.profiles
  add column if not exists assistant_instructions text
    check (assistant_instructions is null or char_length(assistant_instructions) <= 2000);
