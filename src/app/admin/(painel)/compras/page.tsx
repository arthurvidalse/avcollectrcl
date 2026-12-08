import Link from "next/link";
import { AdminHeader, EmptyState, ErrorNote, Table, Td } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { formatBRL, formatDate } from "@/lib/format";

type Row = { id: string; purchase_date: string; kind: string; total_invested: string; allocation_method: string; payment_status: string; status: string; suppliers: { name: string } | null };

const STATUS_TONE: Record<string, string> = { rascunho: "text-muted", confirmada: "text-ok", cancelada: "text-vermilion" };

export default async function PurchasesPage() {
  const db = await requireAdmin();
  const { data, error } = await db.from("purchases").select("id, purchase_date, kind, total_invested, allocation_method, payment_status, status, suppliers(name)").order("purchase_date", { ascending: false });
  const rows = (data ?? []) as unknown as Row[];
  return (
    <>
      <AdminHeader title="Compras" desc="Toda entrada de estoque passa por aqui. Confirmar uma compra cria as unidades com custo rateado." action={<Link href="/admin/compras/nova" className="btn-stamp text-sm">Nova compra</Link>} />
      <ErrorNote message={error?.message} />
      {rows.length === 0 ? (
        <EmptyState title="Nenhuma compra registrada" />
      ) : (
        <Table head={["Data", "Fornecedor", "Tipo", "Total investido", "Rateio", "Pagamento", "Status"]}>
          {rows.map((p) => (
            <tr key={p.id} className="hover:bg-surface/40">
              <Td><Link href={`/admin/compras/${p.id}`} className="font-mono hover:text-amber">{formatDate(p.purchase_date)}</Link></Td>
              <Td>{p.suppliers?.name ?? "—"}</Td>
              <Td className="text-xs">{p.kind === "estoque_inicial" ? "Estoque inicial" : "Compra"}</Td>
              <Td className="font-mono">{formatBRL(p.total_invested)}</Td>
              <Td className="text-xs text-muted">{p.allocation_method.replaceAll("_", " ")}</Td>
              <Td className="text-xs">{p.payment_status}</Td>
              <Td className={`text-xs font-semibold ${STATUS_TONE[p.status]}`}>{p.status}</Td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
