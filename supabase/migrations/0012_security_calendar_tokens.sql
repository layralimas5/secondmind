-- ============================================================
-- SecondMind OS — Endurecimento de segurança.
-- Impede que o cliente (chave anônima + JWT do usuário) leia os
-- tokens OAuth do Google guardados em calendar_accounts.
-- O backend acessa via service role (ignora RLS), então nada quebra.
-- Cole no Supabase > SQL Editor e execute (depois do 0011).
-- ============================================================

-- Remove o SELECT do cliente: com RLS ligada e sem policy de select,
-- o papel authenticated/anon não recebe nenhuma linha desta tabela.
drop policy if exists "calendar_accounts_select_own" on public.calendar_accounts;

-- Defesa em profundidade: revoga SELECT direto dos papéis do cliente.
revoke select on public.calendar_accounts from anon, authenticated;
