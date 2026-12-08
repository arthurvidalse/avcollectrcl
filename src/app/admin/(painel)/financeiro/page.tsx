import { AdminHeader, EmptyState, ErrorNote, Table, Td, field } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { formatBRL, formatDate } from "@/lib/format";
import { createManualTransaction, reverseTransaction, settleTransaction } from "../actions";

type Tx = {
  id: string; transaction_date: string; direction: "entrada" | "saida"; category: string; amount: string;
  status: "realizado" | "pendente"; description: string | null; purchase_id: string | null; sale_id: string | null;
  reverses_id: string | null;
};

const CATEGORY: Record<string, string> = {
  venda: "Venda", compra_estoque: "Compra de estoque", despesa_operacional: "Despesa operacional", taxa: "Taxa",
  frete: "Frete", aporte_capital: "Aporte de capital", retirada: "Retirada", estorno: "Estorno", ajuste: "Ajuste",
};

function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

export default async function FinancePage({ searchParams }: PageProps<"/admin/financeiro">) {
  const sp = await searchParams;
  const db = await requireAdmin();
  const { data, error } = await db.from("financial_transactions").select("*").order("transaction_date", { ascending: false }).order("created_at", { ascending: false }).limit(300);
  const txs = (data ?? []) as Tx[];
  const reversed = new Set(txs.map((t) => t.reverses_id).filter(Boolean));
  const sum = (pred: (t: Tx) => boolean) => txs.filter(pred).reduce((a, t) => a + Number(t.amount), 0);
  const inReal = sum((t) => t.status === "realizado" && t.direction === "entrada");
  const outReal = sum((t) => t.status === "realizado" && t.direction === "saida");

  return (
    <>
      <AdminHeader title="Financeiro" desc="Livro caixa. Nada é apagado: correções viram estornos. Compra de estoque é saída de caixa, não prejuízo." />
      <ErrorNote message={typeof sp.erro === "string" ? sp.erro : error?.message} />
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-line bg-surface/50 p-5"><p className="tag-mono text-muted">Entradas realizadas</p><p className="mt-2 font-mono text-xl font-bold text-ok">{formatBRL(inReal)}</p></div>
        <div className="rounded-lg border border-line bg-surface/50 p-5"><p className="tag-mono text-muted">Saídas realizadas</p><p className="mt-2 font-mono text-xl font-bold text-vermilion">{formatBRL(outReal)}</p></div>
        <div className="rounded-lg border border-line bg-surface/50 p-5"><p className="tag-mono text-muted">Capital disponível</p><p className="mt-2 font-mono text-xl font-bold">{formatBRL(inReal - outReal)}</p></div>
      </div>
      <p className="mb-8 text-xs text-muted">Totais calculados sobre os últimos 300 lançamentos exibidos. O dashboard usa todos.</p>

      <form action={createManualTransaction} className="mb-10 grid gap-3 rounded-lg border border-line bg-surface/40 p-5 md:grid-cols-6">
        <p className="font-display text-lg font-bold md:col-span-6">Novo lançamento manual</p>
        <select name="kind" className={`${field} md:col-span-2`} defaultValue="aporte_capital">
          <option value="aporte_capital">Aporte de capital (entrada)</option>
          <option value="retirada">Retirada (saída)</option>
          <option value="despesa_operacional">Despesa operacional (saída)</option>
        </select>
        <input name="amount" type="number" step="0.01" min="0.01" required placeholder="Valor (R$)" className={field} />
        <input name="transaction_date" type="date" required defaultValue={today()} className={field} />
        <select name="status" className={field} defaultValue="realizado">
          <option value="realizado">Realizado</option>
          <option value="pendente">Pendente</option>
        </select>
        <input name="description" required placeholder="Descrição" className={`${field} md:col-span-5`} />
        <button className="btn-stamp justify-center text-sm">Lançar</button>
      </form>

      {txs.length === 0 ? (
        <EmptyState title="Nenhum lançamento">Comece registrando o aporte de capital inicial do negócio.</EmptyState>
      ) : (
        <Table head={["Data", "Categoria", "Descrição", "Valor", "Status", ""]}>
          {txs.map((t) => {
            const manual = !t.purchase_id && !t.sale_id && t.category !== "estorno";
            return (
              <tr key={t.id} className={reversed.has(t.id) ? "opacity-50" : ""}>
                <Td className="font-mono">{formatDate(t.transaction_date)}</Td>
                <Td className="text-xs">{CATEGORY[t.category] ?? t.category}</Td>
                <Td className="max-w-xs truncate text-muted">{t.description ?? "—"}{reversed.has(t.id) ? " (estornado)" : ""}</Td>
                <Td className={`font-mono ${t.direction === "entrada" ? "text-ok" : "text-vermilion"}`}>{t.direction === "entrada" ? "+" : "−"} {formatBRL(t.amount)}</Td>
                <Td className={`text-xs ${t.status === "pendente" ? "text-amber" : "text-muted"}`}>{t.status}</Td>
                <Td className="text-right">
                  <div className="flex justify-end gap-3 text-xs">
                    {t.status === "pendente" && t.category !== "estorno" && t.category !== "taxa" && (
                      <form action={settleTransaction}><input type="hidden" name="id" value={t.id} /><button className="text-ok hover:underline">Liquidar</button></form>
                    )}
                    {manual && !reversed.has(t.id) && (
                      <form action={reverseTransaction}><input type="hidden" name="id" value={t.id} /><button className="text-vermilion hover:underline">Estornar</button></form>
                    )}
                  </div>
                </Td>
              </tr>
            );
          })}
        </Table>
      )}
    </>
  );
}
