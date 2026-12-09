import Link from "next/link";
import { BarChart } from "@/components/admin/charts";
import { SERIES } from "@/components/admin/chart-colors";
import { PeriodFilter } from "@/components/admin/period-filter";
import { AdminHeader, ErrorNote } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { buildReport, monthLabel, parsePeriod } from "@/lib/admin/reports";
import { formatBRL } from "@/lib/format";
import { formatPct } from "@/lib/money";

const c2brl = (c: number) => formatBRL(c / 100);

function Ranking({ title, rows, empty }: { title: string; rows: { key: string; label: string; value: string; hint: string }[]; empty: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface/40 p-5">
      <p className="font-display text-lg font-bold">{title}</p>
      {rows.length === 0 ? <p className="mt-3 text-sm text-muted">{empty}</p> : (
        <ol className="mt-3 divide-y divide-line/60">
          {rows.map((r, i) => (
            <li key={r.key} className="flex items-baseline justify-between gap-3 py-2 text-sm">
              <span className="min-w-0 truncate"><span className="mr-2 font-mono text-muted">{i + 1}.</span>{r.label}</span>
              <span className="shrink-0 text-right"><span className="font-mono font-bold">{r.value}</span><span className="block text-[11px] text-muted">{r.hint}</span></span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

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

export default async function DashboardPage({ searchParams }: PageProps<"/admin">) {
  const db = await requireAdmin();
  const period = parsePeriod(await searchParams);
  const [{ data, error }, report] = await Promise.all([db.rpc("admin_dashboard_metrics"), buildReport(db, period)]);
  const t = report.totals;
  const cats = report.months.map((m) => monthLabel(m.month));
  const m = (data ?? {}) as Metrics;
  const n = (k: string) => Number(m[k] ?? 0);
  return (
    <>
      <AdminHeader title="Dashboard" desc="Valores realizados e estimados aparecem separados." />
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

      <div className="mt-12 mb-4 flex flex-wrap items-end justify-between gap-3 border-t border-line pt-8">
        <h2 className="font-display text-2xl font-extrabold">Evolução</h2>
        <Link href={`/admin/relatorios?periodo=${period.key}${period.key === "custom" ? `&de=${period.from}&ate=${period.to}` : ""}`} className="text-sm text-amber hover:underline">Relatórios completos →</Link>
      </div>
      <PeriodFilter period={period} path="/admin" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Faturamento no período" value={c2brl(t.revenue)} hint={`${t.sales} vendas · ${t.units} cartas`} />
        <Stat label="Lucro líquido no período" value={c2brl(t.profit)} hint="Realizado, vendas confirmadas" tone={t.profit < 0 ? "text-vermilion" : "text-ok"} />
        <Stat label="Ticket médio" value={t.avgTicket == null ? "—" : c2brl(t.avgTicket)} hint="Faturamento ÷ nº de vendas" />
        <Stat label="Margem média" value={formatPct(t.avgMargin)} hint="Lucro líquido ÷ faturamento" />
      </div>
      <div className="mt-6">
        <BarChart title="Faturamento, lucro e compras por mês" desc="Compras = total investido em compras confirmadas (sem estoque inicial)." categories={cats}
          series={[
            { name: "Faturamento", color: SERIES.faturamento, values: report.months.map((m) => m.revenue) },
            { name: "Lucro líquido", color: SERIES.lucro, values: report.months.map((m) => m.profit) },
            { name: "Compras", color: SERIES.compras, values: report.months.map((m) => m.purchases) },
          ]} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <BarChart title="Vendas por mês" desc="Número de vendas confirmadas." categories={cats} unit="int"
          series={[{ name: "Vendas", color: SERIES.faturamento, values: report.months.map((m) => m.sales) }]} />
        <div className="space-y-6">
          <Ranking title="Cartas mais lucrativas" empty="Nenhuma venda confirmada no período."
            rows={report.byCard.slice(0, 5).map((g) => ({ key: g.key, label: g.label, value: c2brl(g.profit), hint: `${g.units} un. · margem ${formatPct(g.revenue > 0 ? g.profit / g.revenue : null)}` }))} />
          <Ranking title="Mais tempo em estoque" empty="Nenhuma carta em estoque."
            rows={report.stale.slice(0, 5).map((r) => ({ key: r.key, label: r.label, value: `${r.days} dias`, hint: `${r.units} un. · ${c2brl(r.cost)} parados` }))} />
        </div>
      </div>
    </>
  );
}
