-- Testes das regras de negócio. Cada bloco falha (raise) se a regra quebrar.
\set ON_ERROR_STOP 1
\echo '== preparando admin e não-admin'
insert into auth.users values ('00000000-0000-0000-0000-00000000000a', 'admin@test'),
                              ('00000000-0000-0000-0000-00000000000b', 'intruso@test');
insert into public.user_roles (user_id) values ('00000000-0000-0000-0000-00000000000a');

-- Helpers de sessão
create or replace function pg_temp.as_admin() returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false) $$;

select pg_temp.as_admin();
set role authenticated;

\echo '== 1. Rateio de lote do exemplo (300 + 20 frete; ref 200/50/50) => 213,34 + 53,33 + 53,33'
do $$
declare
  s uuid; c1 uuid; c2 uuid; c3 uuid; sup uuid; p uuid; costs numeric[];
begin
  insert into public.sets (name, code) values ('Coleção Teste', 'TST') returning id into s;
  insert into public.suppliers (name) values ('Fornecedor A') returning id into sup;
  insert into public.cards (slug, card_name, pokemon_name, set_id, card_number, rarity, sale_price, is_published)
    values ('carta-a', 'Carta A', 'Alfa', s, '001/100', 'Special Illustration Rare', 300, true) returning id into c1;
  insert into public.cards (slug, card_name, pokemon_name, set_id, card_number, rarity, sale_price, is_published)
    values ('carta-b', 'Carta B', 'Beta', s, '002/100', 'Rare', 80, true) returning id into c2;
  insert into public.cards (slug, card_name, pokemon_name, set_id, card_number, rarity, sale_price, is_published)
    values ('carta-c', 'Carta C', 'Gama', s, '003/100', 'Rare', 80, false) returning id into c3;
  insert into public.purchases (supplier_id, goods_amount, shipping_cost, allocation_method)
    values (sup, 300, 20, 'por_valor_referencia') returning id into p;
  insert into public.purchase_items (purchase_id, card_id, quantity, reference_value_unit) values
    (p, c1, 1, 200), (p, c2, 1, 50), (p, c3, 1, 50);
  perform public.confirm_purchase(p);
  select array_agg(u.unit_cost order by u.unit_cost desc) into costs
    from public.inventory_units u join public.purchase_items pi on pi.id = u.purchase_item_id
   where pi.purchase_id = p;
  if costs <> array[213.34, 53.33, 53.33]::numeric[] then
    raise exception 'Rateio errado: %', costs;
  end if;
  if (select sum(amount) from public.financial_transactions where purchase_id = p and direction = 'saida') <> 320 then
    raise exception 'Lançamento de compra errado';
  end if;
  raise notice 'OK rateio: %', costs;
end $$;

\echo '== 2. Rateio por valor pago com unidades repetidas e custo exato'
do $$
declare p uuid; c uuid; total numeric;
begin
  select id into c from public.cards where slug = 'carta-b';
  insert into public.purchases (goods_amount, discount, shipping_cost, other_costs, allocation_method)
    values (100, 10, 7.77, 0, 'por_valor_pago') returning id into p;
  insert into public.purchase_items (purchase_id, card_id, quantity, unit_price_paid) values (p, c, 3, 33.33), (p, c, 1, 0.01);
  perform public.confirm_purchase(p);
  select sum(unit_cost) into total from public.inventory_units u
    join public.purchase_items pi on pi.id = u.purchase_item_id where pi.purchase_id = p;
  if total <> 97.77 then raise exception 'Soma dos custos % <> 97,77', total; end if;
  raise notice 'OK soma exata 97,77';
end $$;

\echo '== 3. por_valor_pago exige soma igual ao valor das cartas'
do $$
declare p uuid; c uuid;
begin
  select id into c from public.cards where slug = 'carta-b';
  insert into public.purchases (goods_amount, allocation_method) values (50, 'por_valor_pago') returning id into p;
  insert into public.purchase_items (purchase_id, card_id, quantity, unit_price_paid) values (p, c, 1, 40);
  begin
    perform public.confirm_purchase(p);
    raise exception 'DEVERIA ter falhado';
  exception when others then
    if sqlerrm like 'DEVERIA%' then raise; end if;
    raise notice 'OK bloqueado: %', sqlerrm;
  end;
  delete from public.purchases where id = p; -- rascunho pode ser apagado
end $$;

\echo '== 4. Venda: lucro, rateio de desconto/taxas, baixa de estoque, caixa'
do $$
declare sale uuid; ua uuid; ub uuid; cust uuid; prof numeric; s public.sales;
begin
  insert into public.customers (name) values ('Cliente 1') returning id into cust;
  select u.id into ua from public.inventory_units u join public.cards c on c.id = u.card_id where c.slug = 'carta-a';
  select u.id into ub from public.inventory_units u join public.cards c on c.id = u.card_id
   where c.slug = 'carta-b' and u.unit_cost = 53.33;
  insert into public.sales (customer_id, discount, payment_fees, shipping_charged, shipping_cost)
    values (cust, 20, 9.50, 15, 22) returning id into sale;
  insert into public.sale_items (sale_id, inventory_unit_id, unit_price) values (sale, ua, 300), (sale, ub, 80);
  s := public.confirm_sale(sale);
  -- receita 380 - 20 = 360; +15 cobrado; -9,50 taxa; -22 frete => net 343,50; custo 266,67 => lucro 76,83
  select sum(profit) into prof from public.sale_items where sale_id = sale;
  if s.net_received <> 343.50 then raise exception 'net_received %', s.net_received; end if;
  if prof <> 76.83 then raise exception 'lucro % <> 76,83', prof; end if;
  if (select sum(allocated_discount) from public.sale_items where sale_id = sale) <> 20 then raise exception 'desconto rateado errado'; end if;
  if exists (select 1 from public.inventory_units where id in (ua, ub) and status <> 'vendido') then
    raise exception 'estoque não baixou';
  end if;
  if (select sum(case when direction='entrada' then amount else -amount end)
        from public.financial_transactions where sale_id = sale) <> 343.50 then
    raise exception 'caixa da venda errado';
  end if;
  raise notice 'OK venda: net 343,50 lucro 76,83';
end $$;

\echo '== 5. Mesma unidade não pode ser vendida duas vezes'
do $$
declare sale uuid; ua uuid;
begin
  select u.id into ua from public.inventory_units u join public.cards c on c.id = u.card_id where c.slug = 'carta-a';
  insert into public.sales default values returning id into sale;
  insert into public.sale_items (sale_id, inventory_unit_id, unit_price) values (sale, ua, 1);
  begin
    perform public.confirm_sale(sale);
    raise exception 'DEVERIA ter falhado';
  exception when others then
    if sqlerrm like 'DEVERIA%' then raise; end if;
    raise notice 'OK bloqueado: %', sqlerrm;
  end;
  perform public.cancel_sale(sale, 'teste');
end $$;

\echo '== 6. Documento confirmado é imutável; unidade não é apagada; custo imutável'
do $$
declare p uuid; u uuid;
begin
  select id into p from public.purchases where status = 'confirmada' limit 1;
  begin update public.purchases set goods_amount = 1 where id = p; raise exception 'DEVERIA';
  exception when others then if sqlerrm like 'DEVERIA%' then raise; end if; raise notice 'OK compra imutável'; end;
  begin delete from public.purchases where id = p; raise exception 'DEVERIA';
  exception when others then if sqlerrm like 'DEVERIA%' then raise; end if; raise notice 'OK compra não apaga'; end;
  update public.purchases set notes = 'obs nova' where id = p; -- observação pode
  select id into u from public.inventory_units where status = 'disponivel' limit 1;
  begin update public.inventory_units set unit_cost = 1 where id = u; raise exception 'DEVERIA';
  exception when others then if sqlerrm like 'DEVERIA%' then raise; end if; raise notice 'OK custo imutável'; end;
  begin update public.inventory_units set status = 'vendido' where id = u; raise exception 'DEVERIA';
  exception when others then if sqlerrm like 'DEVERIA%' then raise; end if; raise notice 'OK venda só via função'; end;
  begin delete from public.financial_transactions; raise exception 'DEVERIA';
  exception when others then if sqlerrm like 'DEVERIA%' then raise; end if; raise notice 'OK caixa não apaga'; end;
  begin insert into public.financial_transactions (direction, category, amount) values ('entrada','venda',10); raise exception 'DEVERIA';
  exception when others then if sqlerrm like 'DEVERIA%' then raise; end if; raise notice 'OK venda manual bloqueada'; end;
end $$;

\echo '== 7. Cancelar venda devolve estoque e estorna caixa'
do $$
declare sale uuid; cap_before numeric; cap_after numeric;
begin
  select id into sale from public.sales where status = 'confirmada' limit 1;
  cap_before := (public.admin_dashboard_metrics() ->> 'capital_disponivel')::numeric;
  perform public.cancel_sale(sale, 'cliente desistiu');
  cap_after := (public.admin_dashboard_metrics() ->> 'capital_disponivel')::numeric;
  if cap_before - cap_after <> 343.50 then raise exception 'estorno % ', cap_before - cap_after; end if;
  if exists (select 1 from public.sale_items si join public.inventory_units u on u.id = si.inventory_unit_id
              where si.sale_id = sale and u.status <> 'disponivel') then raise exception 'estoque não voltou'; end if;
  raise notice 'OK cancelamento de venda';
end $$;

\echo '== 8. Venda pendente + liquidação; aporte e estorno manual'
do $$
declare sale uuid; ua uuid; tx uuid; m jsonb;
begin
  insert into public.financial_transactions (direction, category, amount, description)
    values ('entrada', 'aporte_capital', 1000, 'Aporte inicial') returning id into tx;
  select u.id into ua from public.inventory_units u join public.cards c on c.id = u.card_id where c.slug = 'carta-a';
  insert into public.sales (payment_status, payment_fees) values ('pendente', 5) returning id into sale;
  insert into public.sale_items (sale_id, inventory_unit_id, unit_price) values (sale, ua, 290);
  perform public.confirm_sale(sale);
  m := public.admin_dashboard_metrics();
  if (m->>'a_receber')::numeric <> 290 then raise exception 'a_receber %', m->>'a_receber'; end if;
  perform public.settle_transaction((select id from public.financial_transactions where sale_id = sale and category = 'venda'));
  if exists (select 1 from public.financial_transactions where sale_id = sale and status = 'pendente') then
    raise exception 'taxa não liquidou junto';
  end if;
  if (select payment_status from public.sales where id = sale) <> 'recebido' then raise exception 'status venda'; end if;
  perform public.reverse_transaction(tx, 'lançado errado');
  begin perform public.reverse_transaction(tx); raise exception 'DEVERIA';
  exception when others then if sqlerrm like 'DEVERIA%' then raise; end if; raise notice 'OK estorno único'; end;
  raise notice 'OK métricas: %', public.admin_dashboard_metrics();
end $$;

\echo '== 9. Cancelar compra com unidade vendida é bloqueado; sem vendas, baixa e estorna'
do $$
declare p uuid; p2 uuid;
begin
  select pi.purchase_id into p from public.purchase_items pi join public.cards c on c.id = pi.card_id
   where c.slug = 'carta-a';
  begin perform public.cancel_purchase(p); raise exception 'DEVERIA';
  exception when others then if sqlerrm like 'DEVERIA%' then raise; end if; raise notice 'OK bloqueado: %', sqlerrm; end;
  select id into p2 from public.purchases where status = 'confirmada' and goods_amount = 100;
  perform public.cancel_purchase(p2, 'devolvido ao vendedor');
  if exists (select 1 from public.inventory_units u join public.purchase_items pi on pi.id = u.purchase_item_id
              where pi.purchase_id = p2 and u.status <> 'baixado') then raise exception 'unidades não baixadas'; end if;
  raise notice 'OK cancelamento de compra';
end $$;

\echo '== 9b. Venda de bulk: sem cadastro de carta, entra no caixa e no lucro; cancelamento estorna'
do $$
declare s public.sales; cap0 numeric; cap1 numeric; lucro0 numeric; lucro1 numeric;
begin
  cap0 := (public.admin_dashboard_metrics() ->> 'capital_disponivel')::numeric;
  lucro0 := (public.admin_dashboard_metrics() ->> 'lucro_vendas_mes')::numeric;
  s := public.register_bulk_sale(public.today_br(), '100 comuns e incomuns', 100, 50,
         p_payment_fees => 2, p_bulk_cost => 10);
  if s.status <> 'confirmada' or s.kind <> 'bulk' or s.net_received <> 48 then raise exception 'bulk %', s; end if;
  cap1 := (public.admin_dashboard_metrics() ->> 'capital_disponivel')::numeric;
  lucro1 := (public.admin_dashboard_metrics() ->> 'lucro_vendas_mes')::numeric;
  if cap1 - cap0 <> 48 then raise exception 'caixa bulk %', cap1 - cap0; end if;
  if lucro1 - lucro0 <> 38 then raise exception 'lucro bulk %', lucro1 - lucro0; end if;
  begin perform public.register_bulk_sale(public.today_br(), 'x', 0, 10); raise exception 'DEVERIA';
  exception when others then if sqlerrm like 'DEVERIA%' then raise; end if; raise notice 'OK quantidade obrigatória'; end;
  begin insert into public.sales (kind, bulk_description, bulk_quantity) values ('bulk', 'x', 1);
    perform public.confirm_sale((select id from public.sales where kind = 'bulk' and status = 'rascunho'));
    raise exception 'DEVERIA';
  exception when others then if sqlerrm like 'DEVERIA%' then raise; end if; raise notice 'OK bulk não passa pela confirm_sale'; end;
  perform public.cancel_sale(s.id, 'teste');
  if (public.admin_dashboard_metrics() ->> 'capital_disponivel')::numeric <> cap0 then raise exception 'estorno bulk'; end if;
  raise notice 'OK venda de bulk';
end $$;

\echo '== 10. Auditoria registrou'
do $$ begin
  if (select count(*) from public.audit_log) < 20 then raise exception 'audit_log vazio'; end if;
  raise notice 'OK audit_log: % registros', (select count(*) from public.audit_log);
end $$;

reset role;

\echo '== 11. Segurança: anon só vê views públicas, sem custo'
set role anon;
select set_config('request.jwt.claim.sub', '', false);
do $$
declare cols text;
begin
  begin perform 1 from public.cards limit 1; raise exception 'DEVERIA';
  exception when insufficient_privilege then raise notice 'OK anon sem acesso a cards'; end;
  begin perform 1 from public.inventory_units limit 1; raise exception 'DEVERIA';
  exception when insufficient_privilege then raise notice 'OK anon sem acesso a inventory_units'; end;
  begin perform public.confirm_sale(gen_random_uuid()); raise exception 'DEVERIA';
  exception when insufficient_privilege then raise notice 'OK anon não executa RPC'; end;
  begin perform 1 from public.admin_card_stock; raise exception 'DEVERIA';
  exception when insufficient_privilege then raise notice 'OK anon sem admin views'; end;
  if (select count(*) from public.public_catalog) <> 1 then
    raise exception 'catálogo deveria mostrar 1 carta (carta-b publicada com estoque; carta-c despublicada; carta-a vendida): %',
      (select string_agg(slug || ':' || public_status, ', ') from public.public_catalog);
  end if;
  select string_agg(column_name, ',') into cols from information_schema.columns
   where table_name = 'public_catalog' and column_name ~ '(cost|min_|supplier|profit)';
  if cols is not null then raise exception 'coluna sensível exposta: %', cols; end if;
  raise notice 'OK catálogo: %', (select string_agg(slug || ' qty=' || qty_available, ', ') from public.public_catalog);
  raise notice 'OK settings: %', (select store_name || ' / ' || whatsapp_number from public.public_store_settings);
end $$;
reset role;

\echo '== 12. Usuário logado que NÃO é admin não vê nada'
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
do $$ begin
  if (select count(*) from public.cards) <> 0 then raise exception 'não-admin vê cards'; end if;
  if (select count(*) from public.financial_transactions) <> 0 then raise exception 'não-admin vê caixa'; end if;
  begin perform public.admin_dashboard_metrics(); raise exception 'DEVERIA';
  exception when insufficient_privilege then raise notice 'OK não-admin bloqueado'; end;
  begin insert into public.suppliers (name) values ('x'); raise exception 'DEVERIA';
  exception when insufficient_privilege then raise notice 'OK não-admin não grava'; end;
end $$;
reset role;
\echo '== TODOS OS TESTES PASSARAM'
