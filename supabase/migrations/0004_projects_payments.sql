-- ============================================================
-- SecondMind OS — Projetos + Cobrança (entrada/parcelas) e
-- integração com o Financeiro (receita marcada como empresa).
-- Cole no Supabase > SQL Editor e execute (depois do 0003).
-- ============================================================

-- ── Projetos (serviço/contrato feito para um cliente) ────────
create table if not exists public.projects (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users (id) on delete cascade,
  client_id          uuid references public.clients (id) on delete set null,
  title              text not null check (char_length(title) between 1 and 200),
  description        text check (char_length(description) <= 5000),
  total_amount_cents bigint not null default 0 check (total_amount_cents >= 0),
  status             text not null default 'open'
                     check (status in ('open','done','canceled')),
  started_on         date not null default current_date,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists projects_user_client_idx on public.projects (user_id, client_id);
create index if not exists projects_user_status_idx on public.projects (user_id, status);

drop trigger if exists set_updated_at on public.projects;
create trigger set_updated_at before update on public.projects
  for each row execute function public.set_updated_at();

-- ── Cobranças do projeto (entrada + parcelas) ────────────────
create table if not exists public.project_payments (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  project_id     uuid not null references public.projects (id) on delete cascade,
  client_id      uuid references public.clients (id) on delete set null,
  kind           text not null check (kind in ('entrada','parcela')),
  seq            int not null default 1,
  amount_cents   bigint not null check (amount_cents > 0),
  due_on         date not null default current_date,
  paid           boolean not null default false,
  paid_on        date,
  transaction_id uuid references public.transactions (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists payments_user_project_idx on public.project_payments (user_id, project_id);
create index if not exists payments_user_due_idx on public.project_payments (user_id, due_on);
create index if not exists payments_user_paid_idx on public.project_payments (user_id, paid);

drop trigger if exists set_updated_at on public.project_payments;
create trigger set_updated_at before update on public.project_payments
  for each row execute function public.set_updated_at();

-- ── Transações: escopo (pessoal/empresa) + vínculo cliente/projeto
alter table public.transactions
  add column if not exists scope text not null default 'personal'
    check (scope in ('personal','business'));
alter table public.transactions
  add column if not exists client_id uuid references public.clients (id) on delete set null;
alter table public.transactions
  add column if not exists project_id uuid references public.projects (id) on delete set null;
create index if not exists transactions_user_scope_idx on public.transactions (user_id, scope);

-- ── RLS: dono via user_id ────────────────────────────────────
alter table public.projects         enable row level security;
alter table public.project_payments enable row level security;

do $$
declare t text;
begin
  foreach t in array array['projects','project_payments']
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
