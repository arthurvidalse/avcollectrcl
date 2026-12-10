import Link from "next/link";
import { AdminHeader, EmptyState, ErrorNote, Table, Td } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { formatBRL, formatDate } from "@/lib/format";

type Row = { id: string; sale_date: string; channel: string; gross_amount: string; discount: string; net_received: string; payment_status: string; status: string; kind?: string; bulk_description?: string | null; bulk_quantity?: number | null; bulk_cost?: string | number; customers: { name: string } | null; sale_items: { profit: string | null }[] };

const STATUS_TONE: Record<string, string> = { rascunho: "text-muted", confirmada: "text-ok", cancelada: "text-vermilion" };

export default async function SalesPage() {
  const db = await requireAdmin();
  const { data, error } = await db.from("sales").select("*, customers(name), sale_items(profit)").order("sale_date", { ascending: false });
  const rows = (data ?? []) as unknown as Row[];
  return (
    <>
      <AdminHeader title="Vendas" desc="Confirmar uma venda baixa o estoque, grava o custo de cada unidade e lança o caixa." action={<div className="flex gap-3"><Link href="/admin/vendas/bulk" className="btn-outline text-sm">Venda de bulk</Link><Link href="/admin/vendas/nova" className="btn-stamp text-sm">Nova venda</Link></div>} />
      <ErrorNote message={error?.message} />
      {rows.length === 0 ? (
        <EmptyState title="Nenhuma venda registrada" />
      ) : (
        <Table head={["Data", "Cliente", "Canal", "Receita", "Líquido recebido", "Lucro", "Pagamento", "Status"]}>
          {rows.map((s) => {
            const bulk = s.kind === "bulk";
            const profit = s.status !== "confirmada" ? null
              : bulk ? Number(s.net_received) - Number(s.bulk_cost ?? 0)
              : s.sale_items.reduce((a, i) => a + Number(i.profit ?? 0), 0);
            return (
              <tr key={s.id} className="hover:bg-surface/40">
                <Td><Link href={`/admin/vendas/${s.id}`} className="font-mono hover:text-amber">{formatDate(s.sale_date)}</Link></Td>
                <Td>
                  {s.customers?.name ?? "—"}
                  {bulk && <span className="mt-0.5 block text-[11px] text-amber">bulk · {s.bulk_quantity} cartas</span>}
                </Td>
                <Td className="text-xs">{s.channel}</Td>
                <Td className="font-mono">{formatBRL(Number(s.gross_amount) - Number(s.discount))}</Td>
                <Td className="font-mono">{formatBRL(s.net_received)}</Td>
                <Td className={`font-mono ${profit != null && profit < 0 ? "text-vermilion" : "text-ok"}`}>{profit == null ? "—" : formatBRL(profit)}</Td>
                <Td className="text-xs">{s.payment_status}</Td>
                <Td className={`text-xs font-semibold ${STATUS_TONE[s.status]}`}>{s.status}</Td>
              </tr>
            );
          })}
        </Table>
      )}
    </>
  );
}
