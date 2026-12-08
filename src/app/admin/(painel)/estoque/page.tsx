import Link from "next/link";
import { ConditionBadge } from "@/components/store/badges";
import { AdminHeader, EmptyState, ErrorNote, Table, Td } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { formatBRL } from "@/lib/format";
import type { Condition } from "@/lib/types";

type Row = {
  id: string; slug: string; card_name: string; card_number: string; variant: string; language: string;
  condition: Condition; sale_price: string; is_published: boolean; is_featured: boolean;
  sets: { code: string } | null;
};
type Stock = { card_id: string; qty_available: number; qty_reserved: number; qty_sold: number; avg_unit_cost: string | null };

export default async function StockPage() {
  const db = await requireAdmin();
  const [{ data: cards, error }, { data: stock }] = await Promise.all([
    db.from("cards").select("id, slug, card_name, card_number, variant, language, condition, sale_price, is_published, is_featured, sets(code)").order("created_at", { ascending: false }),
    db.from("admin_card_stock").select("*"),
  ]);
  const byCard = new Map(((stock ?? []) as Stock[]).map((s) => [s.card_id, s]));
  const rows = (cards ?? []) as unknown as Row[];
  return (
    <>
      <AdminHeader title="Estoque" desc="Anúncios e suas unidades físicas." action={<Link href="/admin/estoque/novo" className="btn-stamp text-sm">Novo anúncio</Link>} />
      <ErrorNote message={error?.message} />
      {rows.length === 0 ? (
        <EmptyState title="Nenhum anúncio ainda">Cadastre a primeira carta e registre a compra para ela ganhar unidades em estoque.</EmptyState>
      ) : (
        <Table head={["Carta", "Coleção/nº", "Cond.", "Idioma", "Preço", "Custo médio", "Disp.", "Res.", "Vend.", "Status"]}>
          {rows.map((c) => {
            const s = byCard.get(c.id);
            return (
              <tr key={c.id} className="hover:bg-surface/40">
                <Td><Link href={`/admin/estoque/${c.id}`} className="font-semibold hover:text-amber">{c.card_name}{c.variant ? ` · ${c.variant}` : ""}</Link></Td>
                <Td className="font-mono text-xs text-muted">{c.sets?.code ?? "—"} · {c.card_number}</Td>
                <Td><ConditionBadge condition={c.condition} /></Td>
                <Td className="font-mono text-xs">{c.language}</Td>
                <Td className="font-mono">{formatBRL(c.sale_price)}</Td>
                <Td className="font-mono text-muted">{s?.avg_unit_cost ? formatBRL(s.avg_unit_cost) : "—"}</Td>
                <Td className="font-mono">{s?.qty_available ?? 0}</Td>
                <Td className="font-mono">{s?.qty_reserved ?? 0}</Td>
                <Td className="font-mono text-muted">{s?.qty_sold ?? 0}</Td>
                <Td className="text-xs">{c.is_published ? <span className="text-ok">Publicado</span> : <span className="text-muted">Rascunho</span>}{c.is_featured ? <span className="ml-2 text-amber">★ destaque</span> : null}</Td>
              </tr>
            );
          })}
        </Table>
      )}
    </>
  );
}
