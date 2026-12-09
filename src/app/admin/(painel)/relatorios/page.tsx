import { LineChart } from "@/components/admin/charts";
import { SERIES } from "@/components/admin/chart-colors";
import { PeriodFilter } from "@/components/admin/period-filter";
import { AdminHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { displayCell, reportTables, type ReportTable } from "@/lib/admin/report-tables";
import { buildReport, monthLabel, parsePeriod, periodQuery } from "@/lib/admin/reports";
import { formatBRL } from "@/lib/format";
import { formatPct } from "@/lib/money";

const LIMIT = 15;

function Section({ t, qs }: { t: ReportTable; qs: string }) {
  const rows = t.rows.slice(0, LIMIT);
  return (
    <section id={t.key} className="scroll-mt-6">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold">{t.title}</h2>
          <p className="text-xs text-muted">{t.desc}</p>
        </div>
        <a href={`/admin/relatorios/csv?tipo=${t.key}&${qs}`} className="btn-outline text-xs" download>Exportar CSV</a>
      </div>
      {t.rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-sm text-muted">Sem dados no período.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface text-muted">
              <tr>{t.cols.map((c) => <th key={c.h} className={`tag-mono whitespace-nowrap px-4 py-3 font-normal ${c.kind === "text" ? "" : "text-right"}`}>{c.h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r, i) => (
                <tr key={i} className="hover:bg-surface/40">
                  {r.map((v, j) => {
                    const kind = t.cols[j].kind;
                    const neg = (kind === "brl" || kind === "pct") && typeof v === "number" && v < 0;
                    return <td key={j} className={`whitespace-nowrap px-4 py-2.5 ${kind === "text" ? "max-w-xs truncate" : "text-right font-mono"} ${neg ? "text-vermilion" : ""}`}>{displayCell(v, kind)}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {t.rows.length > LIMIT && <p className="border-t border-line px-4 py-2 text-xs text-muted">Mostrando {LIMIT} de {t.rows.length}. O CSV traz todas as linhas.</p>}
        </div>
      )}
    </section>
  );
}

export default async function ReportsPage({ searchParams }: PageProps<"/admin/relatorios">) {
  const db = await requireAdmin();
  const period = parsePeriod(await searchParams);
  const report = await buildReport(db, period);
  const tables = reportTables(report);
  const t = report.totals;
  const qs = periodQuery(period);
  return (
    <>
      <AdminHeader title="Relatórios" desc={`Números realizados (vendas e compras confirmadas) em ${period.label}. Estoque parado é a foto de hoje.`} />
      <PeriodFilter period={period} path="/admin/relatorios" />
      <div className="mb-8 grid gap-3 text-sm sm:grid-cols-3 xl:grid-cols-6">
        {[
          ["Faturamento", formatBRL(t.revenue / 100)],
          ["Custo das vendidas", formatBRL(t.cost / 100)],
          ["Lucro líquido", formatBRL(t.profit / 100)],
          ["Margem média", formatPct(t.avgMargin)],
          ["Ticket médio", t.avgTicket == null ? "—" : formatBRL(t.avgTicket / 100)],
          ["Investido em compras", formatBRL(t.purchases / 100)],
        ].map(([k, v]) => (
          <div key={k} className="rounded-lg border border-line bg-surface/40 p-4">
            <p className="tag-mono text-[10px] text-muted">{k}</p>
            <p className="mt-1 font-mono text-lg font-bold">{v}</p>
          </div>
        ))}
      </div>
      <nav className="mb-8 flex flex-wrap gap-2 text-xs">
        {tables.map((tb) => <a key={tb.key} href={`#${tb.key}`} className="rounded border border-line px-2 py-1 text-muted hover:text-fg">{tb.title}</a>)}
      </nav>
      <div className="mb-10">
        <LineChart title="Evolução do capital" desc="Saldo de caixa realizado no fim de cada mês." categories={report.months.map((m) => monthLabel(m.month))}
          series={[{ name: "Capital", color: SERIES.faturamento, values: report.months.map((m) => m.capital) }]} />
      </div>
      <div className="space-y-12">
        {tables.map((tb) => <Section key={tb.key} t={tb} qs={qs} />)}
      </div>
    </>
  );
}
