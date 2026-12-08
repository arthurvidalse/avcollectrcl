-- =====================================================================
-- AV Collectr — 0002 · Lógica de negócio
-- is_admin, rateio, travas de imutabilidade e RPCs transacionais:
-- confirm_purchase, cancel_purchase, confirm_sale, cancel_sale,
-- reverse_transaction, settle_transaction.
-- =====================================================================

-- ---------- Papel de administrador ----------------------------------
create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role = 'admin'
  )
$$;

create or replace function public.assert_admin()
returns void
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception 'Acesso negado: apenas administradores.' using errcode = '42501';
  end if;
end $$;

-- Liga a "chave" que permite às RPCs alterarem registros travados.
-- Vale só até o fim da transação atual.
create or replace function public._open_guard()
returns void language sql volatile
as $$ select set_config('app.bypass_guard', 'on', true) $$;

create or replace function public._guard_open()
returns boolean language sql stable
as $$ select coalesce(current_setting('app.bypass_guard', true), '') = 'on' $$;

-- ---------- Rateio em centavos --------------------------------------
-- Distribui "total" proporcionalmente aos pesos, arredondando em
-- centavos. A diferença de arredondamento vai para o item de MAIOR peso
-- (o primeiro, em caso de empate), garantindo soma EXATA = total.
-- Se todos os pesos forem zero, divide igualmente.
create or replace function public.allocate_amount(total numeric, weights numeric[])
returns numeric[]
language plpgsql immutable
as $$
declare
  n int := coalesce(array_length(weights, 1), 0);
  w numeric[] := weights;
  sum_w numeric := 0;
  result numeric[] := '{}';
  acc numeric := 0;
  max_i int := 1;
  i int;
  part numeric;
begin
  if n = 0 then
    return result;
  end if;
  for i in 1..n loop
    if w[i] is null or w[i] < 0 then
      raise exception 'Peso de rateio inválido na posição %', i;
    end if;
    sum_w := sum_w + w[i];
  end loop;
  if sum_w = 0 then
    for i in 1..n loop w[i] := 1; end loop;
    sum_w := n;
  end if;
  for i in 1..n loop
    part := round(total * w[i] / sum_w, 2);
    result := result || part;
    acc := acc + part;
    if w[i] > w[max_i] then max_i := i; end if;
  end loop;
  result[max_i] := result[max_i] + (round(total, 2) - acc);
  return result;
end $$;

-- ---------- Travas de imutabilidade ---------------------------------
-- Compras/vendas confirmadas ou canceladas só mudam pelas RPCs.
create or replace function public.guard_document()
returns trigger language plpgsql
as $$
begin
  if public._guard_open() then
    return coalesce(new, old);
  end if;
  if tg_op = 'INSERT' then
    if new.status <> 'rascunho' then
      raise exception 'Crie como rascunho e use a função de confirmação.';
    end if;
    return new;
  end if;
  if old.status <> 'rascunho' then
    if tg_op = 'UPDATE'
       and (to_jsonb(new) - array['notes','updated_at','total_invested','net_received'])
         = (to_jsonb(old) - array['notes','updated_at','total_invested','net_received']) then
      return new; -- só observações mudaram: permitido (colunas geradas vêm nulas em BEFORE)
    end if;
    raise exception '% % está %: alterações só por cancelamento/estorno.',
      tg_table_name, old.id, old.status;
  end if;
  if tg_op = 'UPDATE' and new.status <> 'rascunho' then
    raise exception 'Mudança de status só pelas funções de confirmação/cancelamento.';
  end if;
  return coalesce(new, old);
end $$;

create trigger purchases_guard before insert or update or delete on public.purchases
  for each row execute function public.guard_document();
create trigger sales_guard before insert or update or delete on public.sales
  for each row execute function public.guard_document();

-- Itens só mudam enquanto o documento-pai é rascunho.
create or replace function public.guard_document_items()
returns trigger language plpgsql
as $$
declare
  parent_status public.document_status;
  parent_id uuid;
begin
  if public._guard_open() then
    return coalesce(new, old);
  end if;
  if tg_table_name = 'purchase_items' then
    parent_id := coalesce(new.purchase_id, old.purchase_id);
    select status into parent_status from public.purchases where id = parent_id;
    if tg_op = 'UPDATE' and old.purchase_id <> new.purchase_id then
      raise exception 'Não é permitido mover itens entre compras.';
    end if;
    if tg_op <> 'DELETE' and new.allocated_unit_cost is distinct from
       (case when tg_op = 'UPDATE' then old.allocated_unit_cost else null end) then
      raise exception 'allocated_unit_cost é calculado na confirmação.';
    end if;
  else
    parent_id := coalesce(new.sale_id, old.sale_id);
    select status into parent_status from public.sales where id = parent_id;
    if tg_op = 'UPDATE' and old.sale_id <> new.sale_id then
      raise exception 'Não é permitido mover itens entre vendas.';
    end if;
    if tg_op <> 'DELETE' and (
         new.is_confirmed or new.cost_snapshot is not null or new.profit is not null
         or new.allocated_discount is not null or new.allocated_fees_and_costs is not null) then
      raise exception 'Custo, rateios e lucro são calculados na confirmação.';
    end if;
  end if;
  -- parent_status nulo = pai já apagado (cascata de um rascunho)
  if parent_status is not null and parent_status <> 'rascunho' then
    raise exception 'Itens de documento % não podem ser alterados.', parent_status;
  end if;
  return coalesce(new, old);
end $$;

create trigger purchase_items_guard before insert or update or delete on public.purchase_items
  for each row execute function public.guard_document_items();
create trigger sale_items_guard before insert or update or delete on public.sale_items
  for each row execute function public.guard_document_items();

-- Unidades físicas: nascem só pela confirmação de compra, nunca são
-- apagadas, custo imutável. Manualmente só alterna disponível/reservado.
create or replace function public.guard_inventory_units()
returns trigger language plpgsql
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Unidades físicas nunca são apagadas. Use cancelamento ou baixa.';
  end if;
  if tg_op = 'UPDATE' and new.unit_cost is distinct from old.unit_cost then
    raise exception 'O custo de aquisição da unidade é imutável.';
  end if;
  if public._guard_open() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    raise exception 'Unidades são criadas pela confirmação da compra.';
  end if;
  if new.card_id <> old.card_id or new.purchase_item_id <> old.purchase_item_id
     or new.acquired_at <> old.acquired_at
     or new.supplier_id is distinct from old.supplier_id then
    raise exception 'Origem da unidade não pode ser alterada.';
  end if;
  if old.status not in ('disponivel','reservado') or new.status not in ('disponivel','reservado') then
    raise exception 'Status % → % só pelas funções de venda/cancelamento.', old.status, new.status;
  end if;
  return new;
end $$;

create trigger inventory_units_guard before insert or update or delete on public.inventory_units
  for each row execute function public.guard_inventory_units();

-- Livro caixa: nunca apaga, nunca edita valores. Lançamentos de compra,
-- venda e estorno só via RPC. Manualmente: aporte, retirada, despesa,
-- taxa, frete e ajuste.
create or replace function public.guard_financial_transactions()
returns trigger language plpgsql
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Lançamentos financeiros nunca são apagados. Use estorno.';
  end if;
  if public._guard_open() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.category in ('venda','compra_estoque','estorno')
       or new.purchase_id is not null or new.sale_id is not null or new.reverses_id is not null then
      raise exception 'Este tipo de lançamento é gerado automaticamente pelo sistema.';
    end if;
    if new.status = 'realizado' and new.settled_at is null then
      new.settled_at := new.transaction_date;
    end if;
    return new;
  end if;
  -- UPDATE manual: só a descrição.
  if (to_jsonb(new) - array['description','updated_at']) <> (to_jsonb(old) - array['description','updated_at']) then
    raise exception 'Lançamentos não são editados. Use estorno ou liquidação.';
  end if;
  return new;
end $$;

create trigger financial_transactions_guard before insert or update or delete on public.financial_transactions
  for each row execute function public.guard_financial_transactions();

-- Auditoria e user_roles não podem ser adulterados por clientes.
create or replace function public.guard_audit_log()
returns trigger language plpgsql
as $$ begin raise exception 'O log de auditoria é somente leitura.'; end $$;

create trigger audit_log_guard before update or delete on public.audit_log
  for each row execute function public.guard_audit_log();

-- ---------- confirm_purchase ----------------------------------------
create or replace function public.confirm_purchase(p_purchase_id uuid)
returns public.purchases
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  p public.purchases;
  it record;
  weights numeric[] := '{}';
  unit_items uuid[] := '{}';
  unit_cards uuid[] := '{}';
  costs numeric[];
  total_units int := 0;
  sum_paid numeric := 0;
  i int;
  k int;
begin
  perform public.assert_admin();
  select * into p from public.purchases where id = p_purchase_id for update;
  if not found then raise exception 'Compra não encontrada.'; end if;
  if p.status <> 'rascunho' then
    raise exception 'Só rascunhos podem ser confirmados (status atual: %).', p.status;
  end if;

  for it in
    select * from public.purchase_items where purchase_id = p.id order by created_at, id
  loop
    if p.allocation_method = 'por_valor_pago' and it.unit_price_paid is null then
      raise exception 'Informe o valor pago de cada item (rateio por valor pago).';
    end if;
    if p.allocation_method = 'por_valor_referencia' and it.reference_value_unit is null then
      raise exception 'Informe o valor de referência de cada item (rateio por valor de referência).';
    end if;
    sum_paid := sum_paid + coalesce(it.unit_price_paid, 0) * it.quantity;
    for k in 1..it.quantity loop
      weights := weights || case p.allocation_method
        when 'por_valor_pago'       then it.unit_price_paid
        when 'por_valor_referencia' then it.reference_value_unit
        else 1::numeric end;
      unit_items := unit_items || it.id;
      unit_cards := unit_cards || it.card_id;
    end loop;
    total_units := total_units + it.quantity;
  end loop;

  if total_units = 0 then
    raise exception 'A compra não tem itens.';
  end if;
  if p.allocation_method = 'por_valor_pago' and sum_paid <> p.goods_amount then
    raise exception 'A soma dos valores pagos por item (R$ %) é diferente do valor das cartas (R$ %).',
      sum_paid, p.goods_amount;
  end if;

  costs := public.allocate_amount(p.total_invested, weights);

  perform public._open_guard();

  for i in 1..total_units loop
    insert into public.inventory_units (card_id, purchase_item_id, acquired_at, supplier_id, unit_cost, status)
    values (unit_cards[i], unit_items[i], p.purchase_date, p.supplier_id, costs[i], 'disponivel');
  end loop;

  update public.purchase_items pi
     set allocated_unit_cost = s.avg_cost
    from (select purchase_item_id, round(avg(unit_cost), 2) as avg_cost
            from public.inventory_units u
            join public.purchase_items x on x.id = u.purchase_item_id
           where x.purchase_id = p.id
           group by purchase_item_id) s
   where pi.id = s.purchase_item_id;

  if p.kind = 'compra' and p.total_invested > 0 then
    insert into public.financial_transactions
      (transaction_date, direction, category, amount, status, settled_at, purchase_id, description)
    values (p.purchase_date, 'saida', 'compra_estoque', p.total_invested,
            case when p.payment_status = 'pago' then 'realizado' else 'pendente' end::public.tx_status,
            case when p.payment_status = 'pago' then p.purchase_date end,
            p.id, 'Compra de estoque');
  end if;

  update public.purchases set status = 'confirmada', confirmed_at = now()
   where id = p.id returning * into p;
  return p;
end $$;

-- ---------- cancel_purchase -----------------------------------------
create or replace function public.cancel_purchase(p_purchase_id uuid, p_reason text default null)
returns public.purchases
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  p public.purchases;
  tx public.financial_transactions;
begin
  perform public.assert_admin();
  select * into p from public.purchases where id = p_purchase_id for update;
  if not found then raise exception 'Compra não encontrada.'; end if;
  if p.status = 'cancelada' then raise exception 'Compra já cancelada.'; end if;

  perform public._open_guard();

  if p.status = 'confirmada' then
    perform 1 from public.inventory_units u
      join public.purchase_items pi on pi.id = u.purchase_item_id
     where pi.purchase_id = p.id
     for update of u;
    if exists (
      select 1 from public.inventory_units u
        join public.purchase_items pi on pi.id = u.purchase_item_id
       where pi.purchase_id = p.id and u.status = 'vendido'
    ) then
      raise exception 'Há unidades desta compra já vendidas. Cancele as vendas antes.';
    end if;

    update public.inventory_units u
       set status = 'baixado', reserved_for_customer_id = null, reserved_until = null,
           notes = concat_ws(' · ', u.notes, 'Baixada pelo cancelamento da compra')
      from public.purchase_items pi
     where pi.id = u.purchase_item_id and pi.purchase_id = p.id;

    for tx in
      select * from public.financial_transactions t
       where t.purchase_id = p.id and t.category <> 'estorno'
         and not exists (select 1 from public.financial_transactions r where r.reverses_id = t.id)
    loop
      insert into public.financial_transactions
        (transaction_date, direction, category, amount, status, settled_at, purchase_id, reverses_id, description)
      values (public.today_br(),
              case when tx.direction = 'saida' then 'entrada' else 'saida' end::public.tx_direction,
              'estorno', tx.amount, tx.status,
              case when tx.status = 'realizado' then public.today_br() end,
              p.id, tx.id, 'Estorno: cancelamento da compra');
    end loop;
  end if;

  update public.purchases
     set status = 'cancelada', cancelled_at = now(), cancel_reason = p_reason
   where id = p.id returning * into p;
  return p;
end $$;

-- ---------- confirm_sale --------------------------------------------
create or replace function public.confirm_sale(p_sale_id uuid)
returns public.sales
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  s public.sales;
  it record;
  item_ids uuid[] := '{}';
  prices numeric[] := '{}';
  costs numeric[] := '{}';
  disc numeric[];
  extra numeric[];
  gross numeric := 0;
  n int := 0;
  i int;
  st public.tx_status;
begin
  perform public.assert_admin();
  select * into s from public.sales where id = p_sale_id for update;
  if not found then raise exception 'Venda não encontrada.'; end if;
  if s.status <> 'rascunho' then
    raise exception 'Só rascunhos podem ser confirmados (status atual: %).', s.status;
  end if;

  for it in
    select si.id, si.unit_price, u.id as unit_id, u.status, u.unit_cost, u.reserved_for_customer_id
      from public.sale_items si
      join public.inventory_units u on u.id = si.inventory_unit_id
     where si.sale_id = s.id
     order by si.created_at, si.id
     for update of u
  loop
    if it.status = 'reservado' and it.reserved_for_customer_id is distinct from s.customer_id then
      raise exception 'A unidade % está reservada para outro cliente.', it.unit_id;
    elsif it.status not in ('disponivel','reservado') then
      raise exception 'A unidade % não está disponível (status: %).', it.unit_id, it.status;
    end if;
    item_ids := item_ids || it.id;
    prices := prices || it.unit_price;
    costs := costs || it.unit_cost;
    gross := gross + it.unit_price;
    n := n + 1;
  end loop;

  if n = 0 then raise exception 'A venda não tem itens.'; end if;
  if s.discount > gross then
    raise exception 'Desconto (R$ %) maior que a soma dos preços (R$ %).', s.discount, gross;
  end if;

  disc  := public.allocate_amount(s.discount, prices);
  extra := public.allocate_amount(s.payment_fees + s.shipping_cost + s.other_costs - s.shipping_charged, prices);

  perform public._open_guard();

  for i in 1..n loop
    update public.sale_items
       set cost_snapshot = costs[i],
           allocated_discount = disc[i],
           allocated_fees_and_costs = extra[i],
           profit = prices[i] - disc[i] - costs[i] - extra[i],
           is_confirmed = true
     where id = item_ids[i];
  end loop;

  update public.inventory_units u
     set status = 'vendido', reserved_for_customer_id = null, reserved_until = null
    from public.sale_items si
   where si.sale_id = s.id and si.inventory_unit_id = u.id;

  update public.sales set gross_amount = gross, status = 'confirmada', confirmed_at = now()
   where id = s.id returning * into s;

  st := case when s.payment_status = 'recebido' then 'realizado' else 'pendente' end;

  if s.gross_amount - s.discount + s.shipping_charged > 0 then
    insert into public.financial_transactions
      (transaction_date, direction, category, amount, status, settled_at, sale_id, description)
    values (s.sale_date, 'entrada', 'venda', s.gross_amount - s.discount + s.shipping_charged, st,
            case when st = 'realizado' then s.sale_date end, s.id, 'Venda');
  end if;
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

-- ---------- cancel_sale ---------------------------------------------
create or replace function public.cancel_sale(p_sale_id uuid, p_reason text default null)
returns public.sales
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  s public.sales;
  tx public.financial_transactions;
begin
  perform public.assert_admin();
  select * into s from public.sales where id = p_sale_id for update;
  if not found then raise exception 'Venda não encontrada.'; end if;
  if s.status = 'cancelada' then raise exception 'Venda já cancelada.'; end if;

  perform public._open_guard();

  if s.status = 'confirmada' then
    update public.inventory_units u
       set status = 'disponivel'
      from public.sale_items si
     where si.sale_id = s.id and si.inventory_unit_id = u.id and u.status = 'vendido';

    update public.sale_items set is_confirmed = false where sale_id = s.id;

    for tx in
      select * from public.financial_transactions t
       where t.sale_id = s.id and t.category <> 'estorno'
         and not exists (select 1 from public.financial_transactions r where r.reverses_id = t.id)
    loop
      insert into public.financial_transactions
        (transaction_date, direction, category, amount, status, settled_at, sale_id, reverses_id, description)
      values (public.today_br(),
              case when tx.direction = 'saida' then 'entrada' else 'saida' end::public.tx_direction,
              'estorno', tx.amount, tx.status,
              case when tx.status = 'realizado' then public.today_br() end,
              s.id, tx.id, 'Estorno: cancelamento da venda');
    end loop;
  end if;

  update public.sales
     set status = 'cancelada', cancelled_at = now(), cancel_reason = p_reason
   where id = s.id returning * into s;
  return s;
end $$;

-- ---------- Estorno de lançamento manual ----------------------------
create or replace function public.reverse_transaction(p_tx_id uuid, p_reason text default null)
returns public.financial_transactions
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  tx public.financial_transactions;
  r public.financial_transactions;
begin
  perform public.assert_admin();
  select * into tx from public.financial_transactions where id = p_tx_id for update;
  if not found then raise exception 'Lançamento não encontrado.'; end if;
  if tx.purchase_id is not null or tx.sale_id is not null then
    raise exception 'Lançamentos de compra/venda são estornados cancelando a compra/venda.';
  end if;
  if tx.category = 'estorno' then raise exception 'Não é possível estornar um estorno.'; end if;
  if exists (select 1 from public.financial_transactions where reverses_id = tx.id) then
    raise exception 'Lançamento já estornado.';
  end if;
  perform public._open_guard();
  insert into public.financial_transactions
    (transaction_date, direction, category, amount, status, settled_at, reverses_id, description)
  values (public.today_br(),
          case when tx.direction = 'saida' then 'entrada' else 'saida' end::public.tx_direction,
          'estorno', tx.amount, tx.status,
          case when tx.status = 'realizado' then public.today_br() end,
          tx.id, coalesce('Estorno: ' || p_reason, 'Estorno de lançamento'))
  returning * into r;
  return r;
end $$;

-- ---------- Liquidação de pendente (recebido/pago) ------------------
create or replace function public.settle_transaction(p_tx_id uuid, p_date date default null)
returns public.financial_transactions
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  tx public.financial_transactions;
begin
  perform public.assert_admin();
  select * into tx from public.financial_transactions where id = p_tx_id for update;
  if not found then raise exception 'Lançamento não encontrado.'; end if;
  if tx.status <> 'pendente' then raise exception 'Lançamento já está realizado.'; end if;
  perform public._open_guard();
  update public.financial_transactions
     set status = 'realizado', settled_at = coalesce(p_date, public.today_br())
   where id = tx.id returning * into tx;
  -- Mantém o status de pagamento do documento em sincronia.
  if tx.purchase_id is not null and tx.category = 'compra_estoque' then
    update public.purchases set payment_status = 'pago' where id = tx.purchase_id;
  end if;
  if tx.sale_id is not null and tx.category = 'venda' then
    update public.sales set payment_status = 'recebido' where id = tx.sale_id;
    -- a taxa do meio de pagamento é descontada no recebimento
    update public.financial_transactions
       set status = 'realizado', settled_at = tx.settled_at
     where sale_id = tx.sale_id and category = 'taxa' and status = 'pendente'
       and reverses_id is null;
  end if;
  return tx;
end $$;
