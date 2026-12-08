import { AdminHeader, ErrorNote } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { formatBRL } from "@/lib/format";

type Metrics = Record<string, number | string>;

function Stat({ label, value, hint, tone = "" }: { label: string; value: string; hint?: string; tone?: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface/50 p-5">
      <p className="tag-mono text-[10.5px] text-muted">{label}</p>
      <p className={`mt-2 font-mono text-2xl font-bold ${tone}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export default async function DashboardPage() {
  const db = await requireAdmin();
  const { data, error } = await db.rpc("admin_dashboard_metrics");
  const m = (data ?? {}) as Metrics;
  const n = (k: string) => Number(m[k] ?? 0);
  return (
    <>
      <AdminHeader title="Dashboard" desc="Valores realizados e estimados aparecem separados. Gráficos chegam na próxima etapa." />
      <ErrorNote message={error?.message} />
      <h2 className="tag-mono mb-3 text-muted">Caixa (realizado)</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Stat label="Capital disponível" value={formatBRL(n("capital_disponivel"))} hint="Entradas realizadas − saídas realizadas" tone={n("capital_disponivel") < 0 ? "text-vermilion" : "text-ok"} />
        <Stat label="A receber" value={formatBRL(n("a_receber"))} hint="Lançamentos pendentes" />
        <Stat label="A pagar" value={formatBRL(n("a_pagar"))} hint="Lançamentos pendentes" />
      </div>
      <h2 className="tag-mono mb-3 mt-8 text-muted">Estoque</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Investido em estoque (custo)" value={formatBRL(n("estoque_custo"))} hint="Unidades disponíveis + reservadas" />
        <Stat label="Estoque a preço de venda" value={formatBRL(n("estoque_preco_venda_estimado"))} hint="ESTIMADO, não é receita" tone="text-amber" />
        <Stat label="Unidades disponíveis" value={String(n("unidades_disponiveis"))} />
        <Stat label="Unidades reservadas" value={String(n("unidades_reservadas"))} />
      </div>
      <h2 className="tag-mono mb-3 mt-8 text-muted">Este mês</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Faturamento do mês" value={formatBRL(n("faturamento_mes"))} hint="Preços − descontos, vendas confirmadas" />
        <Stat label="Lucro das vendas do mês" value={formatBRL(n("lucro_vendas_mes"))} hint="Após custo, taxas e fretes" tone="text-ok" />
        <Stat label="Vendas confirmadas" value={String(n("vendas_mes"))} />
        <Stat label="Compras do mês" value={formatBRL(n("compras_mes"))} hint="Total investido em compras confirmadas" />
      </div>
    </>
  );
}
