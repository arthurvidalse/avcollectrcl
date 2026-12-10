import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/action-form";
import { AdminHeader, Table, Td, field } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { formatBRL, formatDate } from "@/lib/format";
import { allocate, formatPct, fromCents, margin, toCents } from "@/lib/money";
import { cancelSale, confirmSale, deleteDraftSale } from "../actions";

type Item = {
  id: string; unit_price: string; cost_snapshot: string | null; allocated_discount: string | null; allocated_fees_and_costs: string | null; profit: string | null;
  inventory_units: { id: string; unit_cost: string; status: string; cards: { id: string; card_name: string; card_number: string; variant: string; condition: string; language: string; sets: { code: string } | null } | null } | null;
};
const STATUS_TONE: Record<string, string> = { rascunho: "text-amber", confirmada: "text-ok", cancelada: "text-vermilion" };

export default async function SalePage({ params }: PageProps<"/admin/vendas/[id]">) {
  const { id } = await params;
  const db = await requireAdmin();
  const [{ data: s }, { data: itemsData }] = await Promise.all([
    db.from("sales").select("*, customers(name, whatsapp)").eq("id", id).maybeSingle(),
    db.from("sale_items")
      .select("id, unit_price, cost_snapshot, allocated_discount, allocated_fees_and_costs, profit, inventory_units(id, unit_cost, status, cards(id, card_name, card_number, variant, condition, language, sets(code)))")
      .eq("sale_id", id).order("created_at").order("id"),
  ]);
  if (!s) notFound();
  const items = (itemsData ?? []) as unknown as Item[];
  const bulk = s.kind === "bulk";
  const draft = s.status === "rascunho";

  const prices = items.map((i) => toCents(i.unit_price));
  const disc = draft ? allocate(toCents(s.discount), prices) : items.map((i) => toCents(i.allocated_discount));
  const extra = draft
    ? allocate(toCents(s.payment_fees) + toCents(s.shipping_cost) + toCents(s.other_costs) - toCents(s.shipping_charged), prices)
    : items.map((i) => toCents(i.allocated_fees_and_costs));
  const costs = items.map((i) => toCents(draft ? i.inventory_units?.unit_cost : i.cost_snapshot));
  const profits = draft ? prices.map((p, k) => p - disc[k] - costs[k] - extra[k]) : items.map((i) => toCents(i.profit));
  const revenue = prices.reduce((a, b) => a + b, 0) - toCents(s.discount);
  const totalProfit = bulk ? toCents(s.net_received) - toCents(s.bulk_cost) : profits.reduce((a, b) => a + b, 0);
  const bulkRevenue = toCents(s.gross_amount) - toCents(s.discount);
  const unavailable = draft ? items.filter((i) => !["disponivel", "reservado"].includes(i.inventory_units?.status ?? "")) : [];
  const label = (i: Item) => { const c = i.inventory_units?.cards; return c ? [c.card_name + (c.variant ? ` (${c.variant})` : ""), c.sets?.code, c.card_number, c.condition, c.language].filter(Boolean).join(" · ") : "—"; };

  return (
    <>
      <AdminHeader title={`${bulk ? "Venda de bulk" : "Venda"} de ${formatDate(s.sale_date)}`} desc={`${s.customers?.name ?? "Cliente não informado"} · ${s.channel} · ${s.payment_method} · ${s.payment_status}`} action={<Link href="/admin/vendas" className="btn-outline text-sm">Voltar</Link>} />
      <p className={`tag-mono mb-6 ${STATUS_TONE[s.status]}`}>status: {s.status}{s.cancel_reason ? ` · motivo: ${s.cancel_reason}` : ""}</p>

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          bulk ? ["Receita", formatBRL(fromCents(bulkRevenue)), ""] : ["Receita (preços − desconto)", formatBRL(fromCents(revenue)), ""],
          ["Líquido que fica com a loja", formatBRL(draft ? fromCents(revenue + toCents(s.shipping_charged) - toCents(s.payment_fees) - toCents(s.shipping_cost) - toCents(s.other_costs)) : s.net_received), ""],
          [draft ? "Lucro previsto" : "Lucro realizado", formatBRL(fromCents(totalProfit)), totalProfit < 0 ? "text-vermilion" : "text-ok"],
          ["Margem", formatPct(margin(totalProfit, bulk ? bulkRevenue : revenue)), ""],
        ].map(([k, v, tone]) => (
          <div key={k} className="rounded-lg border border-line bg-surface/50 p-4"><p className="tag-mono text-[10px] text-muted">{k}</p><p className={`mt-1 font-mono text-lg font-bold ${tone}`}>{v}</p></div>
        ))}
      </div>

      {bulk ? (
        <div className="rounded-lg border border-line bg-surface/40 p-5">
          <p className="tag-mono text-amber">bulk · sem cadastro de carta</p>
          <p className="mt-2 font-display text-xl font-bold">{s.bulk_description}</p>
          <p className="mt-2 text-sm text-muted">
            {s.bulk_quantity} cartas · média de {formatBRL(fromCents(Math.round(bulkRevenue / Math.max(1, Number(s.bulk_quantity)))))} por carta · custo estimado {formatBRL(s.bulk_cost)}
          </p>
        </div>
      ) : (
      <Table head={["Carta", "Preço", "Custo", "Desconto", "Taxas/frete", "Lucro"]}>
        {items.map((i, k) => (
          <tr key={i.id}>
            <Td>{i.inventory_units?.cards ? <Link href={`/admin/estoque/${i.inventory_units.cards.id}`} className="hover:text-amber">{label(i)}</Link> : "—"}</Td>
            <Td className="font-mono">{formatBRL(i.unit_price)}</Td>
            <Td className="font-mono text-muted">{formatBRL(fromCents(costs[k]))}</Td>
            <Td className="font-mono text-muted">{formatBRL(fromCents(disc[k]))}</Td>
            <Td className="font-mono text-muted">{formatBRL(fromCents(extra[k]))}</Td>
            <Td className={`font-mono font-bold ${profits[k] < 0 ? "text-vermilion" : "text-ok"}`}>{formatBRL(fromCents(profits[k]))}</Td>
          </tr>
        ))}
      </Table>
      )}
      <p className="mt-2 text-xs text-muted">Desconto {formatBRL(s.discount)} · taxas {formatBRL(s.payment_fees)} · frete cobrado {formatBRL(s.shipping_charged)} · frete pago {formatBRL(s.shipping_cost)} · outros {formatBRL(s.other_costs)}</p>
      {s.notes && <p className="mt-2 text-sm text-muted">Obs.: {s.notes}</p>}

      {unavailable.length > 0 && (
        <p className="mt-6 rounded-md border border-vermilion/50 bg-vermilion/10 p-3 text-sm text-vermilion">{unavailable.length} unidade(s) deste rascunho já não estão disponíveis. Exclua o rascunho e lance de novo.</p>
      )}

      {draft && (
        <div className="mt-8 flex flex-wrap items-start gap-6 rounded-lg border border-amber/40 bg-amber/5 p-5">
          <p className="max-w-md text-sm text-muted">Ao confirmar: as unidades saem do estoque, o custo de cada uma fica gravado na venda e os lançamentos de caixa são criados ({s.payment_status === "recebido" ? "realizados" : "pendentes"}).</p>
          <ActionForm action={confirmSale} submitLabel="Confirmar venda" pendingLabel="Confirmando…" className="[&>div]:mt-0"><input type="hidden" name="id" value={id} /></ActionForm>
          <ActionForm action={deleteDraftSale} submitLabel="Excluir rascunho" pendingLabel="Excluindo…" confirmText="Excluir este rascunho?" className="[&>div]:mt-0 [&_button]:bg-surface [&_button]:text-fg"><input type="hidden" name="id" value={id} /></ActionForm>
        </div>
      )}

      {s.status === "confirmada" && (
        <details className="mt-10 rounded-lg border border-line p-5">
          <summary className="cursor-pointer text-sm font-semibold text-vermilion">Cancelar esta venda</summary>
          <p className="mt-3 max-w-xl text-sm text-muted">{bulk ? "Os lançamentos de caixa são estornados." : "As unidades voltam para o estoque e os lançamentos de caixa são estornados."} Nada é apagado.</p>
          <ActionForm action={cancelSale} submitLabel="Cancelar venda" pendingLabel="Cancelando…" confirmText="Cancelar esta venda? As unidades voltam ao estoque." className="mt-4 max-w-md">
            <input type="hidden" name="id" value={id} />
            <input name="reason" placeholder="Motivo (ex.: cliente desistiu)" className={field} />
          </ActionForm>
        </details>
      )}
    </>
  );
}
