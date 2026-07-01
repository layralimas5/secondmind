-- ============================================================
-- SecondMind OS — schema inicial
-- Cole no Supabase > SQL Editor e execute.
-- Multi-tenant por usuário: cada linha pertence a auth.uid().
-- RLS habilitado em TODAS as tabelas (least privilege).
-- ============================================================

create extension if not exists "pgcrypto";

-- ── Helper: mantém updated_at sempre atual ───────────────────
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ── Perfil (1:1 com auth.users) ──────────────────────────────
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  avatar_url  text,
  timezone    text not null default 'America/Sao_Paulo',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Cria o profile automaticamente quando um usuário se registra.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── Tasks ────────────────────────────────────────────────────
create table if not exists public.tasks (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  title         text not null check (char_length(title) between 1 and 280),
  description   text check (char_length(description) <= 5000),
  status        text not null default 'todo'   check (status in ('todo','in_progress','done')),
  priority      text not null default 'medium' check (priority in ('low','medium','high','urgent')),
  due_date      timestamptz,
  completed_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists tasks_user_status_idx on public.tasks (user_id, status);
create index if not exists tasks_user_due_idx    on public.tasks (user_id, due_date);

-- ── Categorias financeiras ───────────────────────────────────
create table if not exists public.finance_categories (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  kind        text not null check (kind in ('income','expense')),
  color       text not null default '#6366f1' check (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at  timestamptz not null default now(),
  unique (user_id, name, kind)
);
create index if not exists finance_categories_user_idx on public.finance_categories (user_id);

-- ── Transações financeiras (valor em centavos) ───────────────
create table if not exists public.transactions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  category_id   uuid references public.finance_categories (id) on delete set null,
  kind          text not null check (kind in ('income','expense')),
  amount_cents  bigint not null check (amount_cents > 0),
  currency      char(3) not null default 'BRL',
  description   text check (char_length(description) <= 280),
  occurred_on   date not null default current_date,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists transactions_user_date_idx on public.transactions (user_id, occurred_on desc);

-- ── Contas de calendário externas (Google) ───────────────────
create table if not exists public.calendar_accounts (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  provider       text not null check (provider in ('google')),
  email          text,
  -- tokens guardados pelo backend (service role); RLS impede leitura pelo client
  access_token   text,
  refresh_token  text,
  token_expiry   timestamptz,
  last_synced_at timestamptz,
  connected_at   timestamptz not null default now(),
  unique (user_id, provider)
);

-- ── Eventos de calendário (cache do provedor) ────────────────
create table if not exists public.calendar_events (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  account_id   uuid references public.calendar_accounts (id) on delete cascade,
  provider     text check (provider in ('google')),
  external_id  text,
  title        text not null default '(sem título)',
  description  text,
  location     text,
  starts_at    timestamptz not null,
  ends_at      timestamptz not null,
  all_day      boolean not null default false,
  html_link    text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (account_id, external_id)
);
create index if not exists calendar_events_user_start_idx on public.calendar_events (user_id, starts_at);

-- ── Notas / programação ──────────────────────────────────────
create table if not exists public.notes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  title       text not null default '',
  content     text not null default '',
  pinned      boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists notes_user_updated_idx on public.notes (user_id, updated_at desc);

-- ── Triggers de updated_at ───────────────────────────────────
do $$
declare t text;
begin
  foreach t in array array['profiles','tasks','transactions','calendar_events','notes']
  loop
    execute format('drop trigger if exists set_updated_at on public.%I;', t);
    execute format(
      'create trigger set_updated_at before update on public.%I
         for each row execute function public.set_updated_at();', t);
  end loop;
end $$;

-- ============================================================
-- Row Level Security: dono = auth.uid()
-- ============================================================
alter table public.profiles            enable row level security;
alter table public.tasks               enable row level security;
alter table public.finance_categories  enable row level security;
alter table public.transactions        enable row level security;
alter table public.calendar_accounts   enable row level security;
alter table public.calendar_events     enable row level security;
alter table public.notes               enable row level security;

-- Profiles: dono lê/atualiza o próprio
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Macro: políticas CRUD completas "dono via user_id" para uma tabela
do $$
declare t text;
begin
  foreach t in array array[
    'tasks','finance_categories','transactions','calendar_events','notes'
  ]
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

-- calendar_accounts: o client pode VER que conectou (sem expor tokens via API),
-- mas a escrita de tokens é feita só pelo backend (service role ignora RLS).
drop policy if exists "calendar_accounts_select_own" on public.calendar_accounts;
create policy "calendar_accounts_select_own" on public.calendar_accounts
  for select using (auth.uid() = user_id);
drop policy if exists "calendar_accounts_delete_own" on public.calendar_accounts;
create policy "calendar_accounts_delete_own" on public.calendar_accounts
  for delete using (auth.uid() = user_id);

-- Nota: NÃO criamos policy de SELECT das colunas de token. Para nunca vazar
-- access_token/refresh_token ao frontend, exponha uma view sem essas colunas
-- (abaixo) e consulte-a no client.
create or replace view public.calendar_accounts_public
with (security_invoker = true) as
  select id, user_id, provider, email, last_synced_at, connected_at
  from public.calendar_accounts;
