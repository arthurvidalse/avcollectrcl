import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/action-form";
import { AdminHeader, Table, Td, field } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { formatBRL, formatDate } from "@/lib/format";
import { allocate, fromCents, toCents } from "@/lib/money";
import { cancelPurchase, confirmPurchase, deleteDraftPurchase } from "../actions";

type Item = {
  id: string; quantity: number; unit_price_paid: string | null; reference_value_unit: string | null; allocated_unit_cost: string | null;
  cards: { id: string; card_name: string; card_number: string; variant: string; condition: string; language: string; sets: { code: string } | null } | null;
  inventory_units: { id: string; unit_cost: string; status: string }[];
};

const METHOD: Record<string, string> = { por_valor_pago: "por valor pago", por_valor_referencia: "por valor de referência", igualitario: "igualitário" };
const STATUS_TONE: Record<string, string> = { rascunho: "text-amber", confirmada: "text-ok", cancelada: "text-vermilion" };

export default async function PurchasePage({ params }: PageProps<"/admin/compras/[id]">) {
  const { id } = await params;
  const db = await requireAdmin();
  const [{ data: p }, { data: itemsData }] = await Promise.all([
    db.from("purchases").select("*, suppliers(name)").eq("id", id).maybeSingle(),
    db.from("purchase_items")
      .select("id, quantity, unit_price_paid, reference_value_unit, allocated_unit_cost, cards(id, card_name, card_number, variant, condition, language, sets(code)), inventory_units(id, unit_cost, status)")
      .eq("purchase_id", id).order("created_at").order("id"),
  ]);
  if (!p) notFound();
  const items = (itemsData ?? []) as unknown as Item[];
  const draft = p.status === "rascunho";

  // Prévia do rateio (mesma regra do banco)
  const weights: number[] = [];
  const owner: number[] = [];
  items.forEach((it, idx) => {
    const w = p.allocation_method === "por_valor_pago" ? toCents(it.unit_price_paid) : p.allocation_method === "por_valor_referencia" ? toCents(it.reference_value_unit) : 1;
    for (let k = 0; k < it.quantity; k++) { weights.push(w); owner.push(idx); }
  });
  const preview = allocate(toCents(p.total_invested), weights);
  const sumPaid = items.reduce((a, it) => a + toCents(it.unit_price_paid) * it.quantity, 0);
  const mismatch = draft && p.allocation_method === "por_valor_pago" && sumPaid !== toCents(p.goods_amount);

  const label = (it: Item) => it.cards ? [it.cards.card_name + (it.cards.variant ? ` (${it.cards.variant})` : ""), it.cards.sets?.code, it.cards.card_number, it.cards.condition, it.cards.language].filter(Boolean).join(" · ") : "—";

  return (
    <>
      <AdminHeader
        title={`${p.kind === "estoque_inicial" ? "Estoque inicial" : "Compra"} de ${formatDate(p.purchase_date)}`}
        desc={`${p.suppliers?.name ?? "Sem fornecedor"} · rateio ${METHOD[p.allocation_method]} · ${p.payment_method}`}
        action={<Link href="/admin/compras" className="btn-outline text-sm">Voltar</Link>}
      />
      <p className={`tag-mono mb-6 ${STATUS_TONE[p.status]}`}>status: {p.status}{p.cancel_reason ? ` · motivo: ${p.cancel_reason}` : ""}</p>

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          ["Cartas", p.goods_amount], ["Desconto", p.discount], ["Frete", p.shipping_cost], ["Outros", p.other_costs], ["Total investido", p.total_invested],
        ].map(([k, v]) => (
          <div key={k} className="rounded-lg border border-line bg-surface/50 p-4">
            <p className="tag-mono text-[10px] text-muted">{k}</p>
            <p className={`mt-1 font-mono text-lg font-bold ${k === "Total investido" ? "text-amber" : ""}`}>{formatBRL(v)}</p>
          </div>
        ))}
      </div>

      <Table head={["Carta", "Qtd", "Pago/un.", "Referência/un.", draft ? "Custo previsto por unidade" : "Custo de cada unidade"]}>
        {items.map((it, idx) => (
          <tr key={it.id}>
            <Td>{it.cards ? <Link href={`/admin/estoque/${it.cards.id}`} className="hover:text-amber">{label(it)}</Link> : "—"}</Td>
            <Td className="font-mono">{it.quantity}</Td>
            <Td className="font-mono">{it.unit_price_paid ? formatBRL(it.unit_price_paid) : "—"}</Td>
            <Td className="font-mono">{it.reference_value_unit ? formatBRL(it.reference_value_unit) : "—"}</Td>
            <Td className="font-mono text-amber">
              {draft
                ? preview.filter((_, u) => owner[u] === idx).map((c) => formatBRL(fromCents(c))).join(" + ")
                : it.inventory_units.map((u) => `${formatBRL(u.unit_cost)}${u.status !== "disponivel" ? ` (${u.status})` : ""}`).join(" + ")}
            </Td>
          </tr>
        ))}
      </Table>
      {p.notes && <p className="mt-4 text-sm text-muted">Obs.: {p.notes}</p>}

      {mismatch && (
        <p className="mt-6 rounded-md border border-vermilion/50 bg-vermilion/10 p-3 text-sm text-vermilion">
          A soma do que foi pago por item ({formatBRL(fromCents(sumPaid))}) é diferente do valor das cartas ({formatBRL(p.goods_amount)}). Exclua o rascunho e lance de novo.
        </p>
      )}

      {draft && (
        <div className="mt-8 flex flex-wrap items-start gap-6 rounded-lg border border-amber/40 bg-amber/5 p-5">
          <div className="max-w-md text-sm text-muted">
            Ao confirmar: as unidades entram no estoque com o custo acima, que <b className="text-fg">não poderá ser alterado</b>
            {p.kind === "compra" ? <>, e uma saída de <b className="text-fg">{formatBRL(p.total_invested)}</b> é lançada no caixa ({p.payment_status === "pago" ? "realizada" : "pendente"}).</> : ". Estoque inicial não lança saída no caixa."}
          </div>
          <ActionForm action={confirmPurchase} submitLabel="Confirmar compra" pendingLabel="Confirmando…" className="[&>div]:mt-0">
            <input type="hidden" name="id" value={id} />
          </ActionForm>
          <ActionForm action={deleteDraftPurchase} submitLabel="Excluir rascunho" pendingLabel="Excluindo…" confirmText="Excluir este rascunho?" className="[&>div]:mt-0 [&_button]:bg-surface [&_button]:text-fg">
            <input type="hidden" name="id" value={id} />
          </ActionForm>
        </div>
      )}

      {p.status === "confirmada" && (
        <details className="mt-10 rounded-lg border border-line p-5">
          <summary className="cursor-pointer text-sm font-semibold text-vermilion">Cancelar esta compra</summary>
          <p className="mt-3 max-w-xl text-sm text-muted">Só é possível se nenhuma unidade foi vendida. As unidades são baixadas e o lançamento de caixa é estornado. Nada é apagado.</p>
          <ActionForm action={cancelPurchase} submitLabel="Cancelar compra" pendingLabel="Cancelando…" confirmText="Cancelar esta compra? As unidades serão baixadas." className="mt-4 max-w-md">
            <input type="hidden" name="id" value={id} />
            <input name="reason" placeholder="Motivo (ex.: devolvi ao vendedor)" className={field} />
          </ActionForm>
        </details>
      )}
    </>
  );
}
