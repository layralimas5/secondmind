-- ============================================================
-- SecondMind OS — Saldo em conta (saldo real acumulado).
-- Diferente do "saldo do mês" (que zera no dia 1º), este acompanha o
-- saldo da conta bancária de forma contínua:
--   saldo em conta = saldo inicial
--                  + receitas recebidas (occurred_on <= hoje)
--                  − despesas pagas     (paid_at preenchido)
-- Cofrinho (savings) é earmark interno: não altera o saldo da conta.
-- Cole no Supabase > SQL Editor e execute (depois do 0024).
-- ============================================================

-- Saldo inicial da conta quando o usuário começou a usar o sistema.
alter table public.profiles
  add column if not exists opening_balance_cents bigint not null default 0;

-- Data de referência do saldo inicial. Nulo = considera todo o histórico.
alter table public.profiles
  add column if not exists opening_balance_on date;

-- Agrega no servidor (sem risco de limite de linhas do client). Respeita RLS:
-- roda como o próprio usuário e só enxerga as linhas dele.
create or replace function public.account_balance()
returns bigint
language plpgsql
security invoker
stable
as $$
declare
  v_open_cents bigint := 0;
  v_open_on    date   := null;
  v_delta      bigint := 0;
begin
  select coalesce(opening_balance_cents, 0), opening_balance_on
    into v_open_cents, v_open_on
    from public.profiles
   where id = auth.uid();

  select coalesce(sum(
           case when kind = 'income' then amount_cents else -amount_cents end
         ), 0)
    into v_delta
    from public.transactions
   where user_id = auth.uid()
     and savings = false
     and (
           (kind = 'income'  and occurred_on <= current_date)
        or (kind = 'expense' and paid_at is not null)
     )
     and (v_open_on is null or occurred_on >= v_open_on);

  return coalesce(v_open_cents, 0) + v_delta;
end;
$$;

grant execute on function public.account_balance() to authenticated;
