-- =====================================================================
-- AV Collectr · LIMPAR DADOS DE TESTE (uso único, antes de começar "pra valer")
-- ATENÇÃO: apaga de forma DEFINITIVA. Não existe desfazer.
-- Rode no Supabase → SQL Editor. Não faz parte das migrations.
-- =====================================================================

-- PARTE 1 · Movimentações: compras, vendas, unidades em estoque, caixa
-- e histórico de auditoria. Mantém anúncios, fotos, coleções, clientes,
-- fornecedores e configurações.
begin;
truncate table
  public.financial_transactions,
  public.sale_items,
  public.sales,
  public.inventory_units,
  public.purchase_items,
  public.purchases,
  public.audit_log
restart identity;
commit;

-- PARTE 2 (OPCIONAL) · Também apaga anúncios de teste, clientes e
-- fornecedores. Para usar, apague os dois traços (--) do início das
-- 3 linhas abaixo e rode de novo. As fotos ficam no Storage: apague a
-- pasta pelo menu Storage → card-photos.
-- begin;
-- truncate table public.card_photos, public.card_private, public.cards, public.customers, public.suppliers;
-- commit;
