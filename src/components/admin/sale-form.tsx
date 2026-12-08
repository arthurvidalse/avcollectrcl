"use client";

import { useMemo, useState, useTransition } from "react";
import { formatBRL } from "@/lib/format";
import { allocate, formatPct, fromCents, margin, toCents } from "@/lib/money";
import { field } from "./ui";

export type UnitOption = {
  id: string; unit_cost: string; status: "disponivel" | "reservado"; reserved_for: string | null; reserved_name: string | null;
  label: string; sale_price: string; min_price: string | null; acquired_at: string;
};

export type SalePayload = {
  sale_date: string; customer_id: string; new_customer_name: string; new_customer_whatsapp: string;
  channel: string; payment_method: string; payment_status: "recebido" | "pendente";
  discount: string; payment_fees: string; shipping_charged: string; shipping_cost: string; other_costs: string; notes: string;
  items: { inventory_unit_id: string; unit_price: string }[];
};

const label = "tag-mono mb-1 block text-[10px] text-muted";

export function SaleForm({
  units, customers, today, feePercent, action,
}: {
  units: UnitOption[]; customers: { id: string; name: string }[]; today: string; feePercent: number;
  action: (p: SalePayload) => Promise<{ error?: string } | void>;
}) {
  const [h, setH] = useState({
    sale_date: today, customer_id: "", new_customer_name: "", new_customer_whatsapp: "", channel: "whatsapp",
    payment_method: "pix", payment_status: "recebido" as SalePayload["payment_status"],
    discount: "", payment_fees: "", shipping_charged: "", shipping_cost: "", other_costs: "", notes: "",
  });
  const [cart, setCart] = useState<{ id: string; price: string }[]>([]);
  const [q, setQ] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const byId = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);
  const inCart = new Set(cart.map((c) => c.id));
  const term = q.trim().toLowerCase();
  const options = units.filter((u) => !inCart.has(u.id) && (!term || u.label.toLowerCase().includes(term))).slice(0, 30);

  const calc = useMemo(() => {
    const prices = cart.map((c) => toCents(c.price));
    const costs = cart.map((c) => toCents(byId.get(c.id)?.unit_cost));
    const gross = prices.reduce((a, b) => a + b, 0);
    const disc = allocate(toCents(h.discount), prices);
    const extraTotal = toCents(h.payment_fees) + toCents(h.shipping_cost) + toCents(h.other_costs) - toCents(h.shipping_charged);
    const extra = allocate(extraTotal, prices);
    const profit = prices.map((p, i) => p - disc[i] - costs[i] - extra[i]);
    const revenue = gross - toCents(h.discount);
    const net = revenue + toCents(h.shipping_charged) - toCents(h.payment_fees) - toCents(h.shipping_cost) - toCents(h.other_costs);
    const totalProfit = profit.reduce((a, b) => a + b, 0);
    return { prices, costs, disc, extra, profit, gross, revenue, net, totalProfit, cost: costs.reduce((a, b) => a + b, 0) };
  }, [cart, h, byId]);

  const customerId = h.customer_id;
  function suggestFee() {
    const base = calc.revenue + toCents(h.shipping_charged);
    setH({ ...h, payment_fees: String(fromCents(Math.round((base * feePercent) / 100))) });
  }

  function submit() {
    setError(null);
    start(async () => {
      const r = await action({ ...h, items: cart.map((c) => ({ inventory_unit_id: c.id, unit_price: c.price })) });
      if (r && r.error) setError(r.error);
    });
  }

  return (
    <div className="space-y-8">
      <section className="grid gap-4 rounded-lg border border-line bg-surface/40 p-5 sm:grid-cols-2 lg:grid-cols-4">
        <label><span className={label}>Data</span><input type="date" className={field} value={h.sale_date} onChange={(e) => setH({ ...h, sale_date: e.target.value })} /></label>
        <label><span className={label}>Cliente</span>
          <select className={field} value={h.customer_id} onChange={(e) => setH({ ...h, customer_id: e.target.value })}>
            <option value="">— novo / não informado —</option>
            {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select></label>
        {!h.customer_id ? (
          <>
            <label><span className={label}>Nome do novo cliente</span><input className={field} value={h.new_customer_name} onChange={(e) => setH({ ...h, new_customer_name: e.target.value })} /></label>
            <label><span className={label}>WhatsApp</span><input className={field} value={h.new_customer_whatsapp} onChange={(e) => setH({ ...h, new_customer_whatsapp: e.target.value })} /></label>
          </>
        ) : <><div /><div /></>}
        <label><span className={label}>Canal</span>
          <select className={field} value={h.channel} onChange={(e) => setH({ ...h, channel: e.target.value })}>
            {["whatsapp", "presencial", "instagram", "outro"].map((m) => <option key={m}>{m}</option>)}
          </select></label>
        <label><span className={label}>Forma de pagamento</span>
          <select className={field} value={h.payment_method} onChange={(e) => setH({ ...h, payment_method: e.target.value })}>
            {["pix", "dinheiro", "cartao", "transferencia", "troca", "outro"].map((m) => <option key={m}>{m}</option>)}
          </select></label>
        <label><span className={label}>Recebimento</span>
          <select className={field} value={h.payment_status} onChange={(e) => setH({ ...h, payment_status: e.target.value as SalePayload["payment_status"] })}>
            <option value="recebido">Já recebi</option>
            <option value="pendente">Vou receber depois</option>
          </select></label>
      </section>

      <section>
        <h2 className="mb-3 font-display text-xl font-bold">Cartas vendidas</h2>
        <input className={`${field} max-w-md`} placeholder="Buscar unidade por nome, coleção ou número…" value={q} onChange={(e) => setQ(e.target.value)} />
        {units.length === 0 ? (
          <p className="mt-3 text-sm text-muted">Não há unidades disponíveis. Registre e confirme uma compra primeiro.</p>
        ) : (
          <div className="mt-3 max-h-64 overflow-y-auto rounded-lg border border-line">
            {options.map((u) => {
              const blocked = u.status === "reservado" && u.reserved_for !== customerId;
              return (
                <button key={u.id} type="button" disabled={blocked}
                  onClick={() => setCart((c) => [...c, { id: u.id, price: u.sale_price }])}
                  className="flex w-full items-center justify-between gap-4 border-b border-line/60 px-4 py-2.5 text-left text-sm hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50">
                  <span>{u.label}{u.status === "reservado" && <span className="ml-2 text-xs text-amber">reservada p/ {u.reserved_name}</span>}</span>
                  <span className="shrink-0 font-mono text-xs text-muted">custo {formatBRL(u.unit_cost)} · preço {formatBRL(u.sale_price)}</span>
                </button>
              );
            })}
            {options.length === 0 && <p className="px-4 py-3 text-sm text-muted">Nenhuma unidade encontrada.</p>}
          </div>
        )}

        {cart.length > 0 && (
          <div className="mt-5 overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-sm">
              <thead className="bg-surface text-muted"><tr>{["Carta", "Preço", "Custo", "Desc. rateado", "Taxas/frete rateados", "Lucro", ""].map((x) => <th key={x} className="tag-mono px-3 py-2 text-left font-normal">{x}</th>)}</tr></thead>
              <tbody className="divide-y divide-line">
                {cart.map((c, i) => {
                  const u = byId.get(c.id)!;
                  const belowMin = u.min_price != null && toCents(c.price) < toCents(u.min_price);
                  return (
                    <tr key={c.id}>
                      <td className="px-3 py-2">{u.label}</td>
                      <td className="px-3 py-2">
                        <input type="number" step="0.01" min="0" className={`${field} w-28`} value={c.price} onChange={(e) => setCart((xs) => xs.map((x) => (x.id === c.id ? { ...x, price: e.target.value } : x)))} />
                        {belowMin && <p className="mt-1 text-[11px] text-vermilion">abaixo do mínimo ({formatBRL(u.min_price)})</p>}
                      </td>
                      <td className="px-3 py-2 font-mono text-muted">{formatBRL(fromCents(calc.costs[i]))}</td>
                      <td className="px-3 py-2 font-mono text-muted">{formatBRL(fromCents(calc.disc[i]))}</td>
                      <td className="px-3 py-2 font-mono text-muted">{formatBRL(fromCents(calc.extra[i]))}</td>
                      <td className={`px-3 py-2 font-mono font-bold ${calc.profit[i] < 0 ? "text-vermilion" : "text-ok"}`}>{formatBRL(fromCents(calc.profit[i]))}</td>
                      <td className="px-3 py-2"><button type="button" className="text-xs text-vermilion" onClick={() => setCart((xs) => xs.filter((x) => x.id !== c.id))}>remover</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="grid gap-4 rounded-lg border border-line bg-surface/40 p-5 sm:grid-cols-2 lg:grid-cols-5">
        <label><span className={label}>Desconto concedido</span><input type="number" step="0.01" min="0" className={field} value={h.discount} onChange={(e) => setH({ ...h, discount: e.target.value })} /></label>
        <label><span className={label}>Taxas de pagamento</span>
          <div className="flex gap-2"><input type="number" step="0.01" min="0" className={field} value={h.payment_fees} onChange={(e) => setH({ ...h, payment_fees: e.target.value })} />
            {feePercent > 0 && <button type="button" onClick={suggestFee} className="shrink-0 rounded-md border border-line px-2 text-[11px] text-muted hover:text-fg">{String(feePercent).replace(".", ",")}%</button>}</div></label>
        <label><span className={label}>Frete cobrado do cliente</span><input type="number" step="0.01" min="0" className={field} value={h.shipping_charged} onChange={(e) => setH({ ...h, shipping_charged: e.target.value })} /></label>
        <label><span className={label}>Frete pago pela loja</span><input type="number" step="0.01" min="0" className={field} value={h.shipping_cost} onChange={(e) => setH({ ...h, shipping_cost: e.target.value })} /></label>
        <label><span className={label}>Outros custos (embalagem…)</span><input type="number" step="0.01" min="0" className={field} value={h.other_costs} onChange={(e) => setH({ ...h, other_costs: e.target.value })} /></label>
        <label className="sm:col-span-2 lg:col-span-5"><span className={label}>Observações</span><input className={field} value={h.notes} onChange={(e) => setH({ ...h, notes: e.target.value })} /></label>
      </section>

      <section className="grid gap-4 rounded-lg border border-amber/40 bg-amber/5 p-5 sm:grid-cols-2 lg:grid-cols-5">
        <p className="tag-mono text-amber sm:col-span-2 lg:col-span-5">prévia da venda</p>
        {[
          ["Receita (preços − desconto)", formatBRL(fromCents(calc.revenue)), ""],
          ["Líquido que fica com a loja", formatBRL(fromCents(calc.net)), ""],
          ["Custo das unidades", formatBRL(fromCents(calc.cost)), "text-muted"],
          ["Lucro líquido", formatBRL(fromCents(calc.totalProfit)), calc.totalProfit < 0 ? "text-vermilion" : "text-ok"],
          ["Margem (lucro ÷ receita)", formatPct(margin(calc.totalProfit, calc.revenue)), ""],
        ].map(([k, v, tone]) => (
          <div key={k}><p className="text-[11px] text-muted">{k}</p><p className={`font-mono text-lg font-bold ${tone}`}>{v}</p></div>
        ))}
      </section>

      {error && <p className="rounded-md border border-vermilion/50 bg-vermilion/10 p-3 text-sm text-vermilion" role="alert">{error}</p>}
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" disabled={pending || cart.length === 0} onClick={submit} className="btn-stamp text-sm disabled:opacity-60">{pending ? "Salvando…" : "Salvar rascunho e revisar"}</button>
        <span className="text-xs text-muted">O estoque só baixa quando você confirmar na próxima tela.</span>
      </div>
    </div>
  );
}
