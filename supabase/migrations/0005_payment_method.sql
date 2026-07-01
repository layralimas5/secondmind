-- ============================================================
-- SecondMind OS — Projetos: forma de pagamento (crédito/débito)
-- Cole no Supabase > SQL Editor e execute (depois do 0004).
--
-- Crédito: o cliente parcela no cartão, mas você recebe o valor
--   total de uma vez (1 cobrança cheia). `installments` guarda o
--   nº de parcelas do cliente só como informação.
-- Débito: você recebe entrada + parcelas (como antes).
-- ============================================================

alter table public.projects
  add column if not exists payment_method text not null default 'debito'
    check (payment_method in ('credito','debito'));

alter table public.projects
  add column if not exists installments int not null default 1
    check (installments >= 0);
