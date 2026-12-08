import Link from "next/link";
import { AdminHeader, EmptyState, ErrorNote, Table, Td } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { formatBRL, formatDate } from "@/lib/format";

type Row = { id: string; sale_date: string; channel: string; gross_amount: string; discount: string; net_received: string; payment_status: string; status: string; customers: { name: string } | null; sale_items: { profit: string | null }[] };

const STATUS_TONE: Record<string, string> = { rascunho: "text-muted", confirmada: "text-ok", cancelada: "text-vermilion" };

export default async function SalesPage() {
  const db = await requireAdmin();
  const { data, error } = await db.from("sales").select("id, sale_date, channel, gross_amount, discount, net_received, payment_status, status, customers(name), sale_items(profit)").order("sale_date", { ascending: false });
  const rows = (data ?? []) as unknown as Row[];
  return (
    <>
      <AdminHeader title="Vendas" desc="Confirmar uma venda baixa o estoque, grava o custo de cada unidade e lança o caixa." action={<Link href="/admin/vendas/nova" className="btn-stamp text-sm">Nova venda</Link>} />
      <ErrorNote message={error?.message} />
      {rows.length === 0 ? (
        <EmptyState title="Nenhuma venda registrada" />
      ) : (
        <Table head={["Data", "Cliente", "Canal", "Receita", "Líquido recebido", "Lucro", "Pagamento", "Status"]}>
          {rows.map((s) => {
            const profit = s.status === "confirmada" ? s.sale_items.reduce((a, i) => a + Number(i.profit ?? 0), 0) : null;
            return (
              <tr key={s.id} className="hover:bg-surface/40">
                <Td><Link href={`/admin/vendas/${s.id}`} className="font-mono hover:text-amber">{formatDate(s.sale_date)}</Link></Td>
                <Td>{s.customers?.name ?? "—"}</Td>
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
