import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/action-form";
import { CardFields } from "@/components/admin/card-fields";
import { PhotoManager } from "@/components/admin/photo-manager";
import { AdminHeader, Table, Td, field } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { listCustomers, listSets } from "@/lib/admin/lookups";
import { formatBRL, formatDate } from "@/lib/format";
import { addOwnedStockToCard, releaseUnit, reserveUnit, updateCard } from "../actions";
import { OwnedStockFields } from "@/components/admin/owned-stock-fields";
import { todayBR } from "@/lib/admin/reports";

type Unit = {
  id: string; acquired_at: string; unit_cost: string; status: string; reserved_until: string | null; notes: string | null;
  suppliers: { name: string } | null; customers: { name: string } | null;
  purchase_items: { purchase_id: string; purchases: { kind: string } | null } | null;
};

const STATUS: Record<string, string> = { disponivel: "text-ok", reservado: "text-amber", vendido: "text-sold", baixado: "text-vermilion" };

export default async function CardAdminPage({ params, searchParams }: PageProps<"/admin/estoque/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const db = await requireAdmin();
  const [{ data: card }, { data: priv }, { data: photos }, { data: units }, sets, customers] = await Promise.all([
    db.from("cards").select("*").eq("id", id).maybeSingle(),
    db.from("card_private").select("*").eq("card_id", id).maybeSingle(),
    db.from("card_photos").select("id, storage_path, position").eq("card_id", id).order("position").order("created_at"),
    db.from("inventory_units")
      .select("id, acquired_at, unit_cost, status, reserved_until, notes, suppliers(name), customers:reserved_for_customer_id(name), purchase_items(purchase_id, purchases(kind))")
      .eq("card_id", id).order("acquired_at", { ascending: false }),
    listSets(db),
    listCustomers(db),
  ]);
  if (!card) notFound();
  const list = (units ?? []) as unknown as Unit[];
  const available = list.filter((u) => u.status === "disponivel").length;

  return (
    <>
      <AdminHeader
        title={card.card_name}
        desc={`${card.card_number}${card.variant ? ` · ${card.variant}` : ""} · ${card.condition} · ${card.language} · ${available} disponível(is)`}
        action={
          <div className="flex gap-3">
            {card.is_published && <Link href={`/carta/${card.slug}`} target="_blank" className="btn-outline text-sm">Ver na loja ↗</Link>}
            <Link href="/admin/estoque" className="btn-outline text-sm">Voltar</Link>
          </div>
        }
      />
      {sp.novo && (
        <p className="mb-6 rounded-md border border-ok/50 bg-ok/10 p-3 text-sm text-ok">
          {sp.estoque ? `Anúncio criado com ${sp.estoque} ${sp.estoque === "1" ? "unidade" : "unidades"} no estoque. Agora adicione as fotos.` : "Anúncio criado. Agora adicione as fotos e coloque unidades no estoque (abaixo, se a carta já é sua, ou registrando uma compra)."}
        </p>
      )}
      {!sp.novo && sp.estoque && <p className="mb-6 rounded-md border border-ok/50 bg-ok/10 p-3 text-sm text-ok">{sp.estoque} {sp.estoque === "1" ? "unidade adicionada" : "unidades adicionadas"} ao estoque.</p>}
      {sp.salvo && <p className="mb-6 rounded-md border border-ok/50 bg-ok/10 p-3 text-sm text-ok">Alterações salvas.</p>}
      {card.is_published && available === 0 && (
        <p className="mb-6 rounded-md border border-amber/40 bg-amber/10 p-3 text-sm text-amber">Publicado, mas sem unidade disponível: a loja não mostra como à venda até entrar estoque.</p>
      )}

      <section className="mb-10">
        <h2 className="mb-4 font-display text-xl font-bold">Fotos</h2>
        <PhotoManager cardId={id} photos={photos ?? []} />
      </section>

      <section className="mb-10">
        <h2 className="mb-4 font-display text-xl font-bold">Unidades físicas</h2>
        {list.length === 0 ? (
          <p className="text-sm text-muted">Nenhuma unidade ainda. Use o quadro abaixo se a carta já é sua, ou <Link href="/admin/compras/nova" className="text-amber underline">registre uma compra</Link>.</p>
        ) : (
          <Table head={["Entrada", "Origem", "Custo", "Status", "Ação"]}>
            {list.map((u) => (
              <tr key={u.id}>
                <Td className="font-mono">{formatDate(u.acquired_at)}</Td>
                <Td>
                  {u.purchase_items ? <Link href={`/admin/compras/${u.purchase_items.purchase_id}`} className="hover:text-amber">{u.suppliers?.name ?? (u.purchase_items.purchases?.kind === "estoque_inicial" ? "meu binder" : "compra")}</Link> : "—"}
                </Td>
                <Td className="font-mono">{formatBRL(u.unit_cost)}</Td>
                <Td className={`text-xs font-semibold ${STATUS[u.status]}`}>
                  {u.status}{u.status === "reservado" && u.customers ? ` · ${u.customers.name}${u.reserved_until ? ` até ${formatDate(u.reserved_until)}` : ""}` : ""}
                </Td>
                <Td>
                  {u.status === "disponivel" && customers.length > 0 && (
                    <ActionForm action={reserveUnit} submitLabel="Reservar" pendingLabel="…" className="flex flex-wrap items-end gap-2 [&>div]:mt-0">
                      <input type="hidden" name="unit_id" value={u.id} />
                      <input type="hidden" name="card_id" value={id} />
                      <select name="customer_id" className={`${field} w-40`} defaultValue="">
                        <option value="" disabled>Cliente…</option>
                        {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                      <input type="date" name="reserved_until" className={`${field} w-36`} />
                    </ActionForm>
                  )}
                  {u.status === "disponivel" && customers.length === 0 && <span className="text-xs text-muted">cadastre clientes para reservar</span>}
                  {u.status === "reservado" && (
                    <ActionForm action={releaseUnit} submitLabel="Liberar" pendingLabel="…" className="[&>div]:mt-0">
                      <input type="hidden" name="unit_id" value={u.id} />
                      <input type="hidden" name="card_id" value={id} />
                    </ActionForm>
                  )}
                </Td>
              </tr>
            ))}
          </Table>
        )}
        <p className="mt-2 text-xs text-muted">O custo de cada unidade é definido quando ela entra no estoque e não pode ser alterado (para mudar, cancele o estoque inicial em Compras).</p>
        <details className="mt-5">
          <summary className="cursor-pointer text-sm font-semibold text-amber">+ Adicionar unidades que já tenho</summary>
          <ActionForm action={addOwnedStockToCard} submitLabel="Adicionar ao estoque" pendingLabel="Adicionando…" className="mt-3 max-w-3xl">
            <input type="hidden" name="card_id" value={id} />
            <OwnedStockFields today={todayBR()} title={false} />
          </ActionForm>
        </details>
      </section>

      <section>
        <h2 className="mb-4 font-display text-xl font-bold">Dados do anúncio</h2>
        <ActionForm action={updateCard} className="max-w-5xl">
          <input type="hidden" name="id" value={id} />
          <CardFields sets={sets} d={{ ...card, min_acceptable_price: priv?.min_acceptable_price ?? null, internal_notes: priv?.internal_notes ?? null }} />
        </ActionForm>
      </section>
    </>
  );
}
