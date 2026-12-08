-- =====================================================================
-- AV Collectr — 0001 · Schema base
-- Tipos, tabelas, restrições e índices.
-- Regras: dinheiro sempre numeric(12,2); nada de float.
-- =====================================================================

-- ---------- Tipos ----------------------------------------------------
create type public.app_role as enum ('admin');

create type public.card_rarity as enum (
  'Common', 'Uncommon', 'Rare', 'Double Rare', 'Ultra Rare',
  'Illustration Rare', 'Special Illustration Rare', 'Hyper Rare',
  'ACE SPEC', 'Promo', 'Outra'
);
create type public.card_language   as enum ('PT', 'EN', 'JP', 'Outro');
create type public.card_condition  as enum ('NM', 'LP', 'MP', 'HP', 'DMG');
create type public.payment_method  as enum ('pix', 'dinheiro', 'cartao', 'transferencia', 'troca', 'outro');
create type public.allocation_method as enum ('por_valor_pago', 'por_valor_referencia', 'igualitario');
create type public.purchase_kind   as enum ('compra', 'estoque_inicial');
create type public.purchase_payment_status as enum ('pago', 'pendente');
create type public.sale_payment_status     as enum ('recebido', 'pendente');
create type public.document_status as enum ('rascunho', 'confirmada', 'cancelada');
create type public.unit_status     as enum ('disponivel', 'reservado', 'vendido', 'baixado');
create type public.sale_channel    as enum ('whatsapp', 'presencial', 'instagram', 'outro');
create type public.tx_direction    as enum ('entrada', 'saida');
create type public.tx_category     as enum (
  'venda', 'compra_estoque', 'despesa_operacional', 'taxa', 'frete',
  'aporte_capital', 'retirada', 'estorno', 'ajuste'
);
create type public.tx_status as enum ('realizado', 'pendente');

-- Data de hoje no fuso da loja.
create or replace function public.today_br()
returns date language sql stable
as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

-- ---------- Acesso ---------------------------------------------------
create table public.user_roles (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  role       public.app_role not null default 'admin',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Configuração (linha única) -------------------------------
create table public.store_settings (
  id          boolean primary key default true check (id),
  store_name  text not null default 'AV Collectr',
  whatsapp_number text not null default '',          -- só dígitos, com DDI: 5584999693459
  instagram_url   text,
  email           text,
  about_text      text,
  payment_policy  text,
  shipping_policy text,
  sales_policy    text,
  show_sold_items boolean not null default false,
  default_payment_fee_percent numeric(5,2) not null default 0
    check (default_payment_fee_percent >= 0 and default_payment_fee_percent <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint whatsapp_digits check (whatsapp_number ~ '^[0-9]*$')
);

-- ---------- Cadastros ------------------------------------------------
create table public.sets (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  code         text not null,                -- ex.: SV08
  series       text,
  release_date date,
  total_cards  integer check (total_cards is null or total_cards > 0),
  logo_photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sets_code_unique unique (code)
);

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name    text not null,
  contact text,
  city    text,
  notes   text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  name     text not null,
  whatsapp text,
  email    text,
  city     text,
  notes    text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Anúncios -------------------------------------------------
-- cards = ANÚNCIO (carta + variante + idioma + condição, com preço).
-- A quantidade disponível é a contagem de inventory_units disponíveis.
create table public.cards (
  id uuid primary key default gen_random_uuid(),
  slug         text not null,
  card_name    text not null,                -- ex.: Pikachu ex
  pokemon_name text,
  set_id       uuid references public.sets (id) on delete restrict,
  card_number  text not null,                -- ex.: 238/191
  variant      text not null default '',     -- ex.: Reverse Holo (vazio = padrão)
  rarity       public.card_rarity not null,
  language     public.card_language not null default 'PT',
  condition    public.card_condition not null default 'NM',
  sale_price   numeric(12,2) not null check (sale_price >= 0),
  is_published boolean not null default false,
  is_featured  boolean not null default false,
  public_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cards_slug_unique unique (slug),
  constraint cards_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint cards_listing_unique unique nulls not distinct
    (set_id, card_number, variant, language, condition)
);
create index cards_set_idx       on public.cards (set_id);
create index cards_pokemon_idx   on public.cards (lower(pokemon_name));
create index cards_published_idx on public.cards (is_published, is_featured);

-- Dados privados do anúncio: nunca expostos ao público.
create table public.card_private (
  card_id uuid primary key references public.cards (id) on delete cascade,
  min_acceptable_price numeric(12,2) check (min_acceptable_price is null or min_acceptable_price >= 0),
  internal_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.card_photos (
  id uuid primary key default gen_random_uuid(),
  card_id      uuid not null references public.cards (id) on delete cascade,
  storage_path text not null,
  position     integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint card_photos_path_unique unique (storage_path)
);
create index card_photos_card_idx on public.card_photos (card_id, position);

-- ---------- Compras --------------------------------------------------
create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  kind           public.purchase_kind not null default 'compra',
  purchase_date  date not null default public.today_br(),
  supplier_id    uuid references public.suppliers (id) on delete restrict,
  payment_method public.payment_method not null default 'pix',
  goods_amount   numeric(12,2) not null default 0 check (goods_amount >= 0),
  discount       numeric(12,2) not null default 0 check (discount >= 0),
  shipping_cost  numeric(12,2) not null default 0 check (shipping_cost >= 0),
  other_costs    numeric(12,2) not null default 0 check (other_costs >= 0),
  total_invested numeric(12,2) generated always as
    (goods_amount - discount + shipping_cost + other_costs) stored,
  allocation_method public.allocation_method not null default 'por_valor_pago',
  payment_status public.purchase_payment_status not null default 'pago',
  status         public.document_status not null default 'rascunho',
  confirmed_at   timestamptz,
  cancelled_at   timestamptz,
  cancel_reason  text,
  notes          text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint purchases_discount_le_goods check (discount <= goods_amount)
);
create index purchases_supplier_idx on public.purchases (supplier_id);
create index purchases_date_idx     on public.purchases (purchase_date);
create index purchases_status_idx   on public.purchases (status);

create table public.purchase_items (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases (id) on delete cascade,
  card_id     uuid not null references public.cards (id) on delete restrict,
  quantity    integer not null check (quantity > 0),
  unit_price_paid      numeric(12,2) check (unit_price_paid is null or unit_price_paid >= 0),
  reference_value_unit numeric(12,2) check (reference_value_unit is null or reference_value_unit >= 0),
  -- Custo médio rateado por unidade (informativo). O custo real de cada
  -- cópia fica em inventory_units.unit_cost.
  allocated_unit_cost  numeric(12,2),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index purchase_items_purchase_idx on public.purchase_items (purchase_id);
create index purchase_items_card_idx     on public.purchase_items (card_id);

-- ---------- Unidades físicas ----------------------------------------
create table public.inventory_units (
  id uuid primary key default gen_random_uuid(),
  card_id          uuid not null references public.cards (id) on delete restrict,
  purchase_item_id uuid not null references public.purchase_items (id) on delete restrict,
  acquired_at      date not null,
  supplier_id      uuid references public.suppliers (id) on delete restrict,
  unit_cost        numeric(12,2) not null check (unit_cost >= 0),
  status           public.unit_status not null default 'disponivel',
  reserved_for_customer_id uuid references public.customers (id) on delete restrict,
  reserved_until   date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint units_reservation_consistent check (
    status = 'reservado' or (reserved_for_customer_id is null and reserved_until is null)
  )
);
create index inventory_units_card_idx     on public.inventory_units (card_id, status);
create index inventory_units_item_idx     on public.inventory_units (purchase_item_id);
create index inventory_units_supplier_idx on public.inventory_units (supplier_id);
create index inventory_units_customer_idx on public.inventory_units (reserved_for_customer_id);

-- ---------- Vendas ---------------------------------------------------
create table public.sales (
  id uuid primary key default gen_random_uuid(),
  sale_date      date not null default public.today_br(),
  customer_id    uuid references public.customers (id) on delete restrict,
  channel        public.sale_channel not null default 'whatsapp',
  payment_method public.payment_method not null default 'pix',
  gross_amount   numeric(12,2) not null default 0 check (gross_amount >= 0), -- soma dos preços (recalculada na confirmação)
  discount       numeric(12,2) not null default 0 check (discount >= 0),
  payment_fees   numeric(12,2) not null default 0 check (payment_fees >= 0),
  shipping_charged numeric(12,2) not null default 0 check (shipping_charged >= 0), -- cobrado do cliente
  shipping_cost  numeric(12,2) not null default 0 check (shipping_cost >= 0),      -- pago pela loja
  other_costs    numeric(12,2) not null default 0 check (other_costs >= 0),
  -- O que efetivamente fica com a loja depois de taxas e custos da venda.
  net_received   numeric(12,2) generated always as
    (gross_amount - discount + shipping_charged - payment_fees - shipping_cost - other_costs) stored,
  payment_status public.sale_payment_status not null default 'recebido',
  status         public.document_status not null default 'rascunho',
  confirmed_at   timestamptz,
  cancelled_at   timestamptz,
  cancel_reason  text,
  notes          text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index sales_customer_idx on public.sales (customer_id);
create index sales_date_idx     on public.sales (sale_date);
create index sales_status_idx   on public.sales (status);

create table public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id           uuid not null references public.sales (id) on delete cascade,
  inventory_unit_id uuid not null references public.inventory_units (id) on delete restrict,
  unit_price        numeric(12,2) not null check (unit_price >= 0),
  -- Preenchidos na confirmação:
  cost_snapshot            numeric(12,2),
  allocated_discount       numeric(12,2),
  allocated_fees_and_costs numeric(12,2),  -- taxas + frete pago + outros − frete cobrado (pode ser negativo)
  profit                   numeric(12,2),
  is_confirmed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sale_items_unit_once_per_sale unique (sale_id, inventory_unit_id)
);
create index sale_items_sale_idx on public.sale_items (sale_id);
-- Uma unidade só pode estar em UMA venda confirmada.
create unique index sale_items_unit_sold_once
  on public.sale_items (inventory_unit_id) where is_confirmed;

-- ---------- Livro caixa ---------------------------------------------
create table public.financial_transactions (
  id uuid primary key default gen_random_uuid(),
  transaction_date date not null default public.today_br(),
  direction   public.tx_direction not null,
  category    public.tx_category not null,
  amount      numeric(12,2) not null check (amount > 0),
  status      public.tx_status not null default 'realizado',
  due_date    date,
  settled_at  date,
  purchase_id uuid references public.purchases (id) on delete restrict,
  sale_id     uuid references public.sales (id) on delete restrict,
  reverses_id uuid references public.financial_transactions (id) on delete restrict,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index fin_tx_date_idx     on public.financial_transactions (transaction_date);
create index fin_tx_purchase_idx on public.financial_transactions (purchase_id);
create index fin_tx_sale_idx     on public.financial_transactions (sale_id);
create index fin_tx_reverses_idx on public.financial_transactions (reverses_id);
create index fin_tx_status_idx   on public.financial_transactions (status, direction);
-- Um lançamento só pode ser estornado uma vez.
create unique index fin_tx_reversed_once
  on public.financial_transactions (reverses_id) where reverses_id is not null;

-- ---------- Auditoria ------------------------------------------------
create table public.audit_log (
  id bigint generated always as identity primary key,
  table_name text not null,
  record_id  text,
  action     text not null,
  old_data   jsonb,
  new_data   jsonb,
  user_id    uuid,
  created_at timestamptz not null default now()
);
create index audit_log_record_idx on public.audit_log (table_name, record_id);
create index audit_log_created_idx on public.audit_log (created_at);

-- ---------- updated_at automático -----------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql
as $$ begin new.updated_at := now(); return new; end $$;

do $$
declare t text;
begin
  foreach t in array array[
    'user_roles','store_settings','sets','suppliers','customers','cards',
    'card_private','card_photos','purchases','purchase_items','inventory_units',
    'sales','sale_items','financial_transactions'
  ] loop
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.set_updated_at()',
      t || '_updated_at', t);
  end loop;
end $$;

-- Configuração inicial (não é dado de exemplo: é a configuração da loja).
insert into public.store_settings (store_name, whatsapp_number)
values ('AV Collectr', '5584999693459');
