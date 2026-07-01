-- ============================================================
-- SecondMind OS — perfil: "como você quer ser chamada"
-- Cole no Supabase > SQL Editor e execute (depois do 0001).
-- ============================================================

-- Nome de exibição / apelido usado na saudação do dashboard.
alter table public.profiles
  add column if not exists display_name text;

-- Permite o próprio usuário criar seu profile (caso ainda não exista),
-- complementando o trigger handle_new_user.
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
