-- ============================================================
-- SecondMind OS — Vínculo de tarefas com cliente/projeto.
-- Permite marcar uma tarefa como "de cliente": ela continua na aba
-- Tarefas e passa a aparecer também no CRM (ficha do cliente e do projeto).
--   client_id nulo  → tarefa pessoal comum (comportamento atual)
--   client_id       → tarefa do cliente (aparece na ficha do cliente)
--   project_id      → além do cliente, ligada a um projeto específico
-- ON DELETE SET NULL: apagar o cliente/projeto NÃO apaga a tarefa,
-- apenas a desvincula. RLS já é herdada da tabela (0001, por user_id).
-- Cole no Supabase > SQL Editor e execute (depois do 0025).
-- ============================================================

alter table public.tasks
  add column if not exists client_id  uuid references public.clients (id)  on delete set null,
  add column if not exists project_id uuid references public.projects (id) on delete set null;

-- Índices parciais: só as tarefas de cliente entram (a maioria é pessoal).
create index if not exists tasks_user_client_idx
  on public.tasks (user_id, client_id)
  where client_id is not null;

create index if not exists tasks_user_project_idx
  on public.tasks (user_id, project_id)
  where project_id is not null;
