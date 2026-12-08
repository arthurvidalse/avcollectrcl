"use client";

import { useMemo, useState, useTransition } from "react";
import { formatBRL } from "@/lib/format";
import { allocate, fromCents, toCents } from "@/lib/money";
import { CONDITIONS, LANGUAGES, RARITIES } from "@/lib/types";
import type { CardOption } from "@/lib/admin/lookups";
import type { SetOption } from "./card-fields";
import { field } from "./ui";

type NewCard = { card_name: string; pokemon_name: string; set_id: string; card_number: string; variant: string; rarity: string; language: string; condition: string; sale_price: string };
type Item = { key: number; mode: "existing" | "new"; card_id: string; card: NewCard; quantity: string; unit_price_paid: string; reference_value_unit: string };

export type PurchasePayload = {
  kind: "compra" | "estoque_inicial";
  purchase_date: string;
  supplier_id: string;
  new_supplier_name: string;
  payment_method: string;
  payment_status: "pago" | "pendente";
  allocation_method: "por_valor_pago" | "por_valor_referencia" | "igualitario";
  goods_amount: string;
  discount: string;
  shipping_cost: string;
  other_costs: string;
  notes: string;
  items: { mode: "existing" | "new"; card_id: string; card: NewCard; quantity: number; unit_price_paid: string; reference_value_unit: string }[];
};

const emptyCard = (): NewCard => ({ card_name: "", pokemon_name: "", set_id: "", card_number: "", variant: "", rarity: "", language: "PT", condition: "NM", sale_price: "" });
let seq = 1;
const newItem = (): Item => ({ key: seq++, mode: "existing", card_id: "", card: emptyCard(), quantity: "1", unit_price_paid: "", reference_value_unit: "" });

const label = "tag-mono mb-1 block text-[10px] text-muted";

export function PurchaseForm({
  cards, sets, suppliers, today, action,
}: {
  cards: CardOption[]; sets: SetOption[]; suppliers: { id: string; name: string }[]; today: string;
  action: (p: PurchasePayload) => Promise<{ error?: string } | void>;
}) {
  const [h, setH] = useState({
    kind: "compra" as PurchasePayload["kind"], purchase_date: today, supplier_id: "", new_supplier_name: "",
    payment_method: "pix", payment_status: "pago" as PurchasePayload["payment_status"],
    allocation_method: "por_valor_pago" as PurchasePayload["allocation_method"],
    goods_amount: "", discount: "", shipping_cost: "", other_costs: "", notes: "",
  });
  const [items, setItems] = useState<Item[]>([newItem()]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const byPaid = h.allocation_method === "por_valor_pago";
  const setItem = (key: number, patch: Partial<Item>) => setItems((xs) => xs.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const setCard = (key: number, patch: Partial<NewCard>) => setItems((xs) => xs.map((x) => (x.key === key ? { ...x, card: { ...x.card, ...patch } } : x)));

  const preview = useMemo(() => {
    const goods = byPaid
      ? items.reduce((a, i) => a + toCents(i.unit_price_paid) * (parseInt(i.quantity) || 0), 0)
      : toCents(h.goods_amount);
    const total = goods - toCents(h.discount) + toCents(h.shipping_cost) + toCents(h.other_costs);
    const weights: number[] = [];
    const owner: number[] = [];
    items.forEach((i, idx) => {
      const q = parseInt(i.quantity) || 0;
      const w = byPaid ? toCents(i.unit_price_paid) : h.allocation_method === "por_valor_referencia" ? toCents(i.reference_value_unit) : 1;
      for (let k = 0; k < q; k++) { weights.push(w); owner.push(idx); }
    });
    const costs = allocate(total, weights);
    const perItem = items.map((_, idx) => costs.filter((_, u) => owner[u] === idx));
    return { goods, total, units: weights.length, perItem };
  }, [items, h, byPaid]);

  function itemLabel(i: Item) {
    if (i.mode === "existing") return cards.find((c) => c.id === i.card_id)?.label ?? "—";
    return i.card.card_name || "novo anúncio";
  }

  function submit() {
    setError(null);
    const payload: PurchasePayload = {
      ...h,
      goods_amount: byPaid ? String(fromCents(preview.goods)) : h.goods_amount,
      items: items.map((i) => ({ mode: i.mode, card_id: i.card_id, card: i.card, quantity: parseInt(i.quantity) || 0, unit_price_paid: i.unit_price_paid, reference_value_unit: i.reference_value_unit })),
    };
    start(async () => {
      const r = await action(payload);
      if (r && r.error) setError(r.error);
    });
  }

  return (
    <div className="space-y-8">
      <section className="grid gap-4 rounded-lg border border-line bg-surface/40 p-5 sm:grid-cols-2 lg:grid-cols-4">
        <label><span className={label}>Tipo</span>
          <select className={field} value={h.kind} onChange={(e) => setH({ ...h, kind: e.target.value as PurchasePayload["kind"] })}>
            <option value="compra">Compra (sai dinheiro do caixa)</option>
            <option value="estoque_inicial">Estoque inicial (cartas que já eram minhas)</option>
          </select></label>
        <label><span className={label}>Data</span>
          <input type="date" className={field} value={h.purchase_date} onChange={(e) => setH({ ...h, purchase_date: e.target.value })} /></label>
        <label><span className={label}>Fornecedor</span>
          <select className={field} value={h.supplier_id} onChange={(e) => setH({ ...h, supplier_id: e.target.value })}>
            <option value="">— nenhum / novo —</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select></label>
        {!h.supplier_id ? (
          <label><span className={label}>Novo fornecedor (opcional)</span>
            <input className={field} value={h.new_supplier_name} placeholder="Nome" onChange={(e) => setH({ ...h, new_supplier_name: e.target.value })} /></label>
        ) : <div />}
        <label><span className={label}>Forma de pagamento</span>
          <select className={field} value={h.payment_method} onChange={(e) => setH({ ...h, payment_method: e.target.value })}>
            {["pix", "dinheiro", "cartao", "transferencia", "troca", "outro"].map((m) => <option key={m}>{m}</option>)}
          </select></label>
        <label><span className={label}>Pagamento</span>
          <select className={field} value={h.payment_status} onChange={(e) => setH({ ...h, payment_status: e.target.value as "pago" | "pendente" })}>
            <option value="pago">Já paguei</option>
            <option value="pendente">Vou pagar depois</option>
          </select></label>
        <label className="sm:col-span-2"><span className={label}>Como dividir o custo entre as cartas</span>
          <select className={field} value={h.allocation_method} onChange={(e) => setH({ ...h, allocation_method: e.target.value as PurchasePayload["allocation_method"] })}>
            <option value="por_valor_pago">Por valor pago (sei quanto paguei em cada carta)</option>
            <option value="por_valor_referencia">Por valor de referência (lote fechado; uso o valor de mercado)</option>
            <option value="igualitario">Igualitário (todas as cópias com o mesmo custo)</option>
          </select></label>
      </section>

      <section>
        <h2 className="mb-3 font-display text-xl font-bold">Cartas da compra</h2>
        <div className="space-y-3">
          {items.map((i, idx) => (
            <div key={i.key} className="rounded-lg border border-line p-4">
              <div className="mb-3 flex items-center gap-4 text-sm">
                <span className="font-mono text-amber">{String(idx + 1).padStart(2, "0")}</span>
                <label className="flex items-center gap-1.5"><input type="radio" checked={i.mode === "existing"} onChange={() => setItem(i.key, { mode: "existing" })} /> Anúncio existente</label>
                <label className="flex items-center gap-1.5"><input type="radio" checked={i.mode === "new"} onChange={() => setItem(i.key, { mode: "new" })} /> Criar anúncio novo</label>
                {items.length > 1 && <button type="button" className="ml-auto text-xs text-vermilion" onClick={() => setItems((xs) => xs.filter((x) => x.key !== i.key))}>remover</button>}
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                {i.mode === "existing" ? (
                  <label className="sm:col-span-2 lg:col-span-3"><span className={label}>Anúncio</span>
                    <select className={field} value={i.card_id} onChange={(e) => setItem(i.key, { card_id: e.target.value })}>
                      <option value="">Escolha…</option>
                      {cards.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                    </select></label>
                ) : (
                  <>
                    <label className="lg:col-span-2"><span className={label}>Nome da carta *</span><input className={field} value={i.card.card_name} onChange={(e) => setCard(i.key, { card_name: e.target.value })} /></label>
                    <label><span className={label}>Pokémon</span><input className={field} value={i.card.pokemon_name} onChange={(e) => setCard(i.key, { pokemon_name: e.target.value })} /></label>
                    <label><span className={label}>Coleção</span>
                      <select className={field} value={i.card.set_id} onChange={(e) => setCard(i.key, { set_id: e.target.value })}>
                        <option value="">—</option>{sets.map((s) => <option key={s.id} value={s.id}>{s.code}</option>)}
                      </select></label>
                    <label><span className={label}>Número *</span><input className={field} value={i.card.card_number} placeholder="238/191" onChange={(e) => setCard(i.key, { card_number: e.target.value })} /></label>
                    <label><span className={label}>Variante</span><input className={field} value={i.card.variant} onChange={(e) => setCard(i.key, { variant: e.target.value })} /></label>
                    <label><span className={label}>Raridade *</span>
                      <select className={field} value={i.card.rarity} onChange={(e) => setCard(i.key, { rarity: e.target.value })}>
                        <option value="">—</option>{RARITIES.map((r) => <option key={r}>{r}</option>)}
                      </select></label>
                    <label><span className={label}>Idioma</span>
                      <select className={field} value={i.card.language} onChange={(e) => setCard(i.key, { language: e.target.value })}>{LANGUAGES.map((l) => <option key={l}>{l}</option>)}</select></label>
                    <label><span className={label}>Condição</span>
                      <select className={field} value={i.card.condition} onChange={(e) => setCard(i.key, { condition: e.target.value })}>{CONDITIONS.map((c) => <option key={c}>{c}</option>)}</select></label>
                    <label><span className={label}>Preço de venda *</span><input type="number" step="0.01" min="0" className={field} value={i.card.sale_price} onChange={(e) => setCard(i.key, { sale_price: e.target.value })} /></label>
                  </>
                )}
                <label><span className={label}>Quantidade</span><input type="number" min="1" step="1" className={field} value={i.quantity} onChange={(e) => setItem(i.key, { quantity: e.target.value })} /></label>
                {byPaid && <label><span className={label}>Paguei por unidade (R$)</span><input type="number" step="0.01" min="0" className={field} value={i.unit_price_paid} onChange={(e) => setItem(i.key, { unit_price_paid: e.target.value })} /></label>}
                {h.allocation_method === "por_valor_referencia" && <label><span className={label}>Valor de referência/un.</span><input type="number" step="0.01" min="0" className={field} value={i.reference_value_unit} onChange={(e) => setItem(i.key, { reference_value_unit: e.target.value })} /></label>}
              </div>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setItems((xs) => [...xs, newItem()])} className="btn-outline mt-3 text-sm">+ Adicionar carta</button>
      </section>

      <section className="grid gap-4 rounded-lg border border-line bg-surface/40 p-5 sm:grid-cols-2 lg:grid-cols-4">
        <label><span className={label}>Valor pago pelas cartas</span>
          {byPaid ? <p className="py-2 font-mono">{formatBRL(fromCents(preview.goods))} <span className="text-xs text-muted">(soma dos itens)</span></p>
            : <input type="number" step="0.01" min="0" className={field} value={h.goods_amount} onChange={(e) => setH({ ...h, goods_amount: e.target.value })} placeholder="Preço do lote" />}
        </label>
        <label><span className={label}>Desconto negociado</span><input type="number" step="0.01" min="0" className={field} value={h.discount} onChange={(e) => setH({ ...h, discount: e.target.value })} /></label>
        <label><span className={label}>Frete da compra</span><input type="number" step="0.01" min="0" className={field} value={h.shipping_cost} onChange={(e) => setH({ ...h, shipping_cost: e.target.value })} /></label>
        <label><span className={label}>Outros custos</span><input type="number" step="0.01" min="0" className={field} value={h.other_costs} onChange={(e) => setH({ ...h, other_costs: e.target.value })} /></label>
        <label className="sm:col-span-2 lg:col-span-4"><span className={label}>Observações</span><input className={field} value={h.notes} onChange={(e) => setH({ ...h, notes: e.target.value })} /></label>
      </section>

      <section className="rounded-lg border border-amber/40 bg-amber/5 p-5">
        <p className="tag-mono text-amber">prévia do rateio</p>
        <p className="mt-2 font-mono text-2xl font-bold">{formatBRL(fromCents(preview.total))} <span className="text-sm font-normal text-muted">total investido · {preview.units} unidade(s)</span></p>
        <ul className="mt-3 space-y-1 text-sm">
          {items.map((i, idx) => (
            <li key={i.key} className="flex flex-wrap gap-x-3">
              <span className="text-muted">{String(idx + 1).padStart(2, "0")}</span>
              <span>{itemLabel(i)}</span>
              <span className="font-mono text-amber">{preview.perItem[idx]?.map((c) => formatBRL(fromCents(c))).join(" + ") || "—"}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted">O custo final de cada unidade é calculado pelo banco na confirmação, com a mesma regra. Centavos de arredondamento vão para a unidade de maior valor.</p>
      </section>

      {error && <p className="rounded-md border border-vermilion/50 bg-vermilion/10 p-3 text-sm text-vermilion" role="alert">{error}</p>}
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" disabled={pending} onClick={submit} className="btn-stamp text-sm disabled:opacity-60">{pending ? "Salvando…" : "Salvar rascunho e revisar"}</button>
        <span className="text-xs text-muted">Nada entra no estoque nem no caixa até você confirmar na próxima tela.</span>
      </div>
    </div>
  );
}
