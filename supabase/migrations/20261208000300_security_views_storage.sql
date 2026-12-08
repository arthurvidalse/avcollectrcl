-- =====================================================================
-- AV Collectr — 0003 · Segurança, views, auditoria e storage
-- Público (anon) enxerga SOMENTE as views public_*. Todo o resto exige
-- usuário com papel admin (RLS + is_admin()).
-- =====================================================================

-- ---------- RLS: liga em tudo e libera só para admin ---------------
do $$
declare t text;
begin
  foreach t in array array[
    'user_roles','store_settings','sets','suppliers','customers','cards',
    'card_private','card_photos','purchases','purchase_items','inventory_units',
    'sales','sale_items','financial_transactions','audit_log'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;

  foreach t in array array[
    'store_settings','sets','suppliers','customers','cards',
    'card_private','card_photos','purchases','purchase_items','inventory_units',
    'sales','sale_items','financial_transactions'
  ] loop
    execute format(
      'create policy admin_all on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- user_roles e audit_log: admin só lê. Escrita de papéis é feita no
-- painel do Supabase (SQL Editor), nunca pelo app.
create policy admin_read on public.user_roles for select to authenticated using (public.is_admin());
create policy admin_read on public.audit_log  for select to authenticated using (public.is_admin());
revoke insert, update, delete on public.user_roles, public.audit_log from authenticated;

-- ---------- Auditoria ------------------------------------------------
create or replace function public.audit_trigger()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  rec_id text;
begin
  rec_id := coalesce(to_jsonb(new) ->> 'id', to_jsonb(old) ->> 'id', to_jsonb(new) ->> 'card_id', to_jsonb(old) ->> 'card_id');
  insert into public.audit_log (table_name, record_id, action, old_data, new_data, user_id)
  values (tg_table_name, rec_id, tg_op,
          case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
          case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end,
          auth.uid());
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array[
    'cards','card_private','purchases','purchase_items','inventory_units',
    'sales','sale_items','financial_transactions','user_roles','store_settings'
  ] loop
    execute format(
      'create trigger %I after insert or update or delete on public.%I for each row execute function public.audit_trigger()',
      t || '_audit', t);
  end loop;
end $$;

-- ---------- Views públicas ------------------------------------------
-- Executam com os privilégios do dono (security_invoker = false) para
-- expor APENAS as colunas listadas, sem abrir as tabelas.
create view public.public_store_settings with (security_invoker = false) as
select store_name, whatsapp_number, instagram_url, email, about_text,
       payment_policy, shipping_policy, sales_policy, show_sold_items
  from public.store_settings
 where id;

create view public.public_catalog with (security_invoker = false) as
with qty as (
  select card_id,
         count(*) filter (where status = 'disponivel') as qty_available,
         count(*) filter (where status = 'reservado')  as qty_reserved,
         count(*) filter (where status = 'vendido')    as qty_sold
    from public.inventory_units
   group by card_id
), photos as (
  select card_id, jsonb_agg(storage_path order by position, created_at) as photos
    from public.card_photos
   group by card_id
)
select c.id, c.slug, c.card_name, c.pokemon_name, c.variant,
       s.name as set_name, s.code as set_code, s.series as set_series,
       c.card_number, c.rarity, c.language, c.condition, c.sale_price,
       c.is_featured, c.public_description,
       coalesce(p.photos, '[]'::jsonb) as photos,
       coalesce(q.qty_available, 0)::int as qty_available,
       case
         when coalesce(q.qty_available, 0) > 0 then 'disponivel'
         when coalesce(q.qty_reserved, 0) > 0  then 'reservado'
         else 'vendido'
       end as public_status,
       c.created_at
  from public.cards c
  left join public.sets s on s.id = c.set_id
  left join qty q on q.card_id = c.id
  left join photos p on p.card_id = c.id
 where c.is_published
   and (
     coalesce(q.qty_available, 0) + coalesce(q.qty_reserved, 0) > 0
     or (coalesce(q.qty_sold, 0) > 0
         and coalesce((select show_sold_items from public.store_settings where id), false))
   );

create view public.public_sets with (security_invoker = false) as
select s.id, s.name, s.code, s.series, s.release_date,
       count(pc.id)::int as card_count
  from public.sets s
  join public.public_catalog pc on pc.set_code = s.code
 where pc.public_status <> 'vendido'
 group by s.id;

grant select on public.public_store_settings, public.public_catalog, public.public_sets to anon, authenticated;

-- ---------- Views administrativas (respeitam RLS) -------------------
create view public.admin_card_stock with (security_invoker = true) as
select c.id as card_id,
       count(u.*) filter (where u.status = 'disponivel')::int as qty_available,
       count(u.*) filter (where u.status = 'reservado')::int  as qty_reserved,
       count(u.*) filter (where u.status = 'vendido')::int    as qty_sold,
       coalesce(sum(u.unit_cost) filter (where u.status in ('disponivel','reservado')), 0)::numeric(12,2) as stock_cost,
       round(avg(u.unit_cost) filter (where u.status in ('disponivel','reservado')), 2) as avg_unit_cost
  from public.cards c
  left join public.inventory_units u on u.card_id = c.id
 group by c.id;

revoke all on public.admin_card_stock from anon;
grant select on public.admin_card_stock to authenticated;

-- Indicadores do dashboard (só admin). Estimado ≠ realizado:
-- cada número tem nome explícito.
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
         where s.status = 'confirmada' and s.sale_date >= m_start and s.sale_date < m_end), 0),
    'vendas_mes', (select count(*) from public.sales s
         where s.status = 'confirmada' and s.sale_date >= m_start and s.sale_date < m_end),
    'compras_mes', coalesce((
        select sum(total_invested) from public.purchases p
         where p.status = 'confirmada' and p.kind = 'compra' and p.purchase_date >= m_start and p.purchase_date < m_end), 0)
  ) into result;
  return result;
end $$;

-- ---------- Permissões de funções -----------------------------------
revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.is_admin(),
  public.confirm_purchase(uuid), public.cancel_purchase(uuid, text),
  public.confirm_sale(uuid), public.cancel_sale(uuid, text),
  public.reverse_transaction(uuid, text), public.settle_transaction(uuid, date),
  public.admin_dashboard_metrics(),
  public.allocate_amount(numeric, numeric[])
to authenticated;
-- Funções usadas por triggers/defaults precisam ser executáveis por quem
-- grava (o RLS é que barra quem não é admin).
grant execute on function
  public.today_br(), public.set_updated_at(), public.guard_document(),
  public.guard_document_items(), public.guard_inventory_units(),
  public.guard_financial_transactions(), public.guard_audit_log(),
  public._guard_open(), public.assert_admin()
to authenticated;
-- is_admin() é avaliada nas políticas de RLS, inclusive para anon.
grant execute on function public.is_admin() to anon;

-- ---------- Storage: fotos das cartas -------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('card-photos', 'card-photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "card-photos admin select" on storage.objects for select to authenticated
  using (bucket_id = 'card-photos' and public.is_admin());
create policy "card-photos admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'card-photos' and public.is_admin());
create policy "card-photos admin update" on storage.objects for update to authenticated
  using (bucket_id = 'card-photos' and public.is_admin())
  with check (bucket_id = 'card-photos' and public.is_admin());
create policy "card-photos admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'card-photos' and public.is_admin());
