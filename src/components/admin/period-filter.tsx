import Link from "next/link";
import { PERIOD_OPTIONS, type Period } from "@/lib/admin/reports";

/** Filtro de período em uma linha, via URL (?periodo=…), sem JavaScript. */
export function PeriodFilter({ period, path, extra }: { period: Period; path: string; extra?: React.ReactNode }) {
  const pill = (active: boolean) =>
    `rounded-md border px-3 py-1.5 text-xs ${active ? "border-amber bg-amber/10 text-amber" : "border-line text-muted hover:text-fg"}`;
  return (
    <div className="mb-6 flex flex-wrap items-center gap-2">
      <span className="tag-mono mr-1 text-[10px] text-muted">período</span>
      {PERIOD_OPTIONS.map((o) => (
        <Link key={o.key} href={`${path}?periodo=${o.key}`} className={pill(period.key === o.key)} scroll={false}>{o.label}</Link>
      ))}
      <form method="get" action={path} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="periodo" value="custom" />
        <input type="date" name="de" required defaultValue={period.from > "2000-01-01" ? period.from : ""} aria-label="De" className="rounded-md border border-line bg-ink px-2 py-1 text-xs text-fg" />
        <span className="text-xs text-muted">até</span>
        <input type="date" name="ate" required defaultValue={period.to} aria-label="Até" className="rounded-md border border-line bg-ink px-2 py-1 text-xs text-fg" />
        <button className={pill(period.key === "custom")}>aplicar</button>
      </form>
      {extra && <div className="ml-auto">{extra}</div>}
    </div>
  );
}
