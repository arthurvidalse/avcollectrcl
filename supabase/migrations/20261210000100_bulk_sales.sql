-- Venda de bulk: cartas vendidas em quantidade SEM cadastro individual
-- (ex.: 100 comuns/incomuns). Fica na mesma tabela de vendas, então entra
-- no faturamento, no caixa, no cancelamento e no histórico como qualquer venda.
-- Lucro do bulk = valor líquido recebido − custo estimado do bulk (padrão 0).

create type public.sale_kind as enum ('cartas', 'bulk');

alter table public.sales
  add column kind public.sale_kind not null default 'cartas',
  add column bulk_description text,
  add column bulk_quantity integer,
  add column bulk_cost numeric(12,2) not null default 0,
  add constraint sales_bulk_fields check (
    (kind = 'cartas' and bulk_description is null and bulk_quantity is null and bulk_cost = 0)
    or (kind = 'bulk' and bulk_description is not null and length(trim(bulk_description)) > 0
        and bulk_quantity is not null and bulk_quantity > 0 and bulk_cost >= 0)
  );

-- Registra e confirma a venda de bulk de uma vez, com os lançamentos de caixa
-- (mesmas regras da confirm_sale). Cancelamento: cancel_sale normal.
create or replace function public.register_bulk_sale(
  p_sale_date date,
  p_description text,
  p_quantity integer,
  p_amount numeric,
  p_payment_method public.payment_method default 'pix',
  p_channel public.sale_channel default 'presencial',
  p_customer_id uuid default null,
  p_payment_status public.sale_payment_status default 'recebido',
  p_payment_fees numeric default 0,
  p_shipping_charged numeric default 0,
  p_shipping_cost numeric default 0,
  p_other_costs numeric default 0,
  p_bulk_cost numeric default 0,
  p_notes text default null
)
returns public.sales
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  s public.sales;
  st public.tx_status;
begin
  perform public.assert_admin();
  if p_amount is null or p_amount <= 0 then raise exception 'Informe o valor da venda.'; end if;
  if p_quantity is null or p_quantity <= 0 then raise exception 'Informe quantas cartas foram vendidas.'; end if;
  if p_description is null or length(trim(p_description)) = 0 then raise exception 'Descreva o que foi vendido.'; end if;
  if least(coalesce(p_payment_fees,0), coalesce(p_shipping_charged,0), coalesce(p_shipping_cost,0),
           coalesce(p_other_costs,0), coalesce(p_bulk_cost,0)) < 0 then
    raise exception 'Valores não podem ser negativos.';
  end if;

  perform public._open_guard();

  insert into public.sales
    (sale_date, customer_id, channel, payment_method, gross_amount, discount, payment_fees,
     shipping_charged, shipping_cost, other_costs, payment_status, status, confirmed_at, notes,
     kind, bulk_description, bulk_quantity, bulk_cost)
  values
    (coalesce(p_sale_date, public.today_br()), p_customer_id, p_channel, p_payment_method, round(p_amount, 2), 0,
     round(coalesce(p_payment_fees,0), 2), round(coalesce(p_shipping_charged,0), 2), round(coalesce(p_shipping_cost,0), 2),
     round(coalesce(p_other_costs,0), 2), p_payment_status, 'confirmada', now(), nullif(trim(p_notes), ''),
     'bulk', trim(p_description), p_quantity, round(coalesce(p_bulk_cost,0), 2))
  returning * into s;

  st := case when s.payment_status = 'recebido' then 'realizado' else 'pendente' end;

  insert into public.financial_transactions
    (transaction_date, direction, category, amount, status, settled_at, sale_id, description)
  values (s.sale_date, 'entrada', 'venda', s.gross_amount + s.shipping_charged, st,
          case when st = 'realizado' then s.sale_date end, s.id, 'Venda de bulk');
  if s.payment_fees > 0 then
    insert into public.financial_transactions
      (transaction_date, direction, category, amount, status, settled_at, sale_id, description)
    values (s.sale_date, 'saida', 'taxa', s.payment_fees, st,
            case when st = 'realizado' then s.sale_date end, s.id, 'Taxa de pagamento da venda');
  end if;
  if s.shipping_cost > 0 then
    insert into public.financial_transactions
      (transaction_date, direction, category, amount, status, settled_at, sale_id, description)
    values (s.sale_date, 'saida', 'frete', s.shipping_cost, 'realizado', s.sale_date, s.id, 'Frete pago pela loja');
  end if;
  if s.other_costs > 0 then
    insert into public.financial_transactions
      (transaction_date, direction, category, amount, status, settled_at, sale_id, description)
    values (s.sale_date, 'saida', 'despesa_operacional', s.other_costs, 'realizado', s.sale_date, s.id, 'Outros custos da venda');
  end if;
  return s;
end $$;

revoke execute on function public.register_bulk_sale(date, text, integer, numeric, public.payment_method, public.sale_channel,
  uuid, public.sale_payment_status, numeric, numeric, numeric, numeric, numeric, text) from public, anon;
grant execute on function public.register_bulk_sale(date, text, integer, numeric, public.payment_method, public.sale_channel,
  uuid, public.sale_payment_status, numeric, numeric, numeric, numeric, numeric, text) to authenticated;

-- Dashboard: lucro do mês passa a incluir o bulk (faturamento e nº de vendas já incluíam).
create or replace function public.admin_dashboard_metrics()
returns jsonb
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  m_start date := date_trunc('month', public.today_br())::date;
  m_end   date := (date_trunc('month', public.today_br()) + interval '1 month')::date;
  result jsonb;
begin
  perform public.assert_admin();
  select jsonb_build_object(
    'capital_disponivel', coalesce((
        select sum(case when direction = 'entrada' then amount else -amount end)
          from public.financial_transactions where status = 'realizado'), 0),
    -- Pendentes: entradas a receber e saídas a pagar (estornos pendentes compensam).
    'a_receber', coalesce((
        select sum(case when direction = 'entrada' and category <> 'estorno' then amount else 0 end)
             - sum(case when direction = 'saida' and category = 'estorno' then amount else 0 end)
          from public.financial_transactions where status = 'pendente'), 0),
    'a_pagar', coalesce((
        select sum(case when direction = 'saida' and category <> 'estorno' then amount else 0 end)
             - sum(case when direction = 'entrada' and category = 'estorno' then amount else 0 end)
          from public.financial_transactions where status = 'pendente'), 0),
    'estoque_custo', coalesce((
        select sum(unit_cost) from public.inventory_units where status in ('disponivel','reservado')), 0),
    'estoque_preco_venda_estimado', coalesce((
        select sum(c.sale_price) from public.inventory_units u join public.cards c on c.id = u.card_id
         where u.status in ('disponivel','reservado')), 0),
    'unidades_disponiveis', (select count(*) from public.inventory_units where status = 'disponivel'),
    'unidades_reservadas',  (select count(*) from public.inventory_units where status = 'reservado'),
    'faturamento_mes', coalesce((
        select sum(s.gross_amount - s.discount) from public.sales s
         where s.status = 'confirmada' and s.sale_date >= m_start and s.sale_date < m_end), 0),
    'lucro_vendas_mes', coalesce((
        select sum(si.profit) from public.sale_items si join public.sales s on s.id = si.sale_id
         where s.status = 'confirmada' and s.sale_date >= m_start and s.sale_date < m_end), 0)
      + coalesce((
        select sum(s.net_received - s.bulk_cost) from public.sales s
         where s.kind = 'bulk' and s.status = 'confirmada' and s.sale_date >= m_start and s.sale_date < m_end), 0),
    'vendas_mes', (select count(*) from public.sales s
         where s.status = 'confirmada' and s.sale_date >= m_start and s.sale_date < m_end),
    'compras_mes', coalesce((
        select sum(total_invested) from public.purchases p
         where p.status = 'confirmada' and p.kind = 'compra' and p.purchase_date >= m_start and p.purchase_date < m_end), 0)
  ) into result;
  return result;
end $$;

