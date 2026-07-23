-- ============================================================
-- SecondMind OS — Cofrinho passa a sair do saldo em conta.
--
-- Antes (0025) o cofrinho era um earmark: guardar dinheiro não mexia em nada,
-- então o mesmo valor aparecia cheio no saldo E no cofrinho (contado 2x).
-- Agora o cofrinho é o "outro bolso": o dinheiro sai da conta ao ser guardado.
--
--   saldo em conta = saldo inicial
--                  + receitas recebidas (occurred_on <= hoje)
--                  − despesas pagas     (paid_at preenchido)
--                  − depósitos no cofrinho   (savings + income)
--                  + retiradas do cofrinho   (savings + expense)
--
-- Cofrinho tem o sinal INVERTIDO da carteira (ver 0019):
--   savings + income  → depósito: guarda dinheiro  → sai da conta
--   savings + expense → retirada: tira do cofrinho → volta para a conta
--
-- Patrimônio total = saldo em conta + cofrinho (nada é contado duas vezes).
-- É só recálculo: nenhum dado é alterado, o histórico existente já se corrige.
-- Cole no Supabase > SQL Editor e execute (depois do 0025).
-- ============================================================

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
           case
             -- Carteira: recebeu entra, pagou sai.
             when savings = false and kind = 'income'  then  amount_cents
             when savings = false and kind = 'expense' then -amount_cents
             -- Cofrinho: guardar sai da conta, retirar devolve.
             when savings = true  and kind = 'income'  then -amount_cents
             when savings = true  and kind = 'expense' then  amount_cents
           end
         ), 0)
    into v_delta
    from public.transactions
   where user_id = auth.uid()
     and (
           -- Receita conta pela data (já caiu na conta).
           (savings = false and kind = 'income'  and occurred_on <= current_date)
           -- Despesa só conta depois de paga.
        or (savings = false and kind = 'expense' and paid_at is not null)
           -- Cofrinho conta pela data: a movimentação já aconteceu.
        or (savings = true  and occurred_on <= current_date)
     )
     and (v_open_on is null or occurred_on >= v_open_on);

  return coalesce(v_open_cents, 0) + v_delta;
end;
$$;

grant execute on function public.account_balance() to authenticated;
