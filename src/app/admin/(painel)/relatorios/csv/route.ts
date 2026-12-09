import { requireAdmin } from "@/lib/admin/auth";
import { reportTables, toCSV } from "@/lib/admin/report-tables";
import { buildReport, parsePeriod } from "@/lib/admin/reports";

export async function GET(req: Request) {
  const db = await requireAdmin();
  const url = new URL(req.url);
  const period = parsePeriod(Object.fromEntries(url.searchParams));
  const table = reportTables(await buildReport(db, period)).find((t) => t.key === url.searchParams.get("tipo"));
  if (!table) return new Response("Relatório não encontrado", { status: 404 });
  const name = `avcollectr-${table.key}-${period.from}_${period.to}.csv`;
  return new Response(toCSV(table), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
