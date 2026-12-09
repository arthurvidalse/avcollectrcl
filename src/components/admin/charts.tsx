"use client";

import { useState } from "react";
import { formatBRL } from "@/lib/format";

export type Unit = "brl" | "int";
/** Valores "brl" chegam em centavos. */
const fmt = (unit: Unit) => (v: number) => (unit === "brl" ? formatBRL(v / 100) : String(v));
const axisVal = (unit: Unit) => (v: number) => (unit === "brl" ? v / 100 : v);

export type Series = { name: string; color: string; values: number[] };

const W = 720, H = 260, PAD = { l: 64, r: 28, t: 12, b: 28 };

function niceTicks(min: number, max: number, count = 4, minStep = 0) {
  if (min === max) max = min + 1;
  const raw = Math.max((max - min) / count, minStep);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((s) => s * mag).find((s) => s >= raw) ?? raw;
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return ticks;
}

function compact(v: number) {
  const a = Math.abs(v);
  if (a >= 1_000_000) return `${(v / 1_000_000).toFixed(1).replace(".", ",")} mi`;
  if (a >= 1_000) return `${(v / 1_000).toFixed(a >= 10_000 ? 0 : 1).replace(".", ",")} mil`;
  return String(Math.round(v));
}

/** Barra com a ponta de dado arredondada (4px) e base reta no eixo zero. */
function barPath(x: number, w: number, y0: number, y1: number) {
  const up = y1 < y0, h = Math.abs(y1 - y0);
  if (h < 0.5) return "";
  const r = Math.min(4, w / 2, h);
  if (up) return `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + r}V${y0}Z`;
  return `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 - r}V${y0}Z`;
}

function Legend({ series }: { series: Series[] }) {
  if (series.length < 2) return null;
  return (
    <ul className="flex flex-wrap gap-4 text-xs text-muted">
      {series.map((s) => (
        <li key={s.name} className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />{s.name}</li>
      ))}
    </ul>
  );
}

function DataTable({ categories, series, format }: { categories: string[]; series: Series[]; format: (v: number) => string }) {
  return (
    <div className="overflow-x-auto rounded-md border border-line">
      <table className="w-full text-left text-xs">
        <thead className="bg-surface text-muted"><tr><th className="px-3 py-2 font-normal">Mês</th>{series.map((s) => <th key={s.name} className="px-3 py-2 text-right font-normal">{s.name}</th>)}</tr></thead>
        <tbody className="divide-y divide-line">
          {categories.map((c, i) => (
            <tr key={c}><td className="px-3 py-1.5">{c}</td>{series.map((s) => <td key={s.name} className="px-3 py-1.5 text-right font-mono">{format(s.values[i])}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Frame({ title, desc, series, categories, format, children }: {
  title: string; desc?: string; series: Series[]; categories: string[]; format: (v: number) => string; children: React.ReactNode;
}) {
  const [table, setTable] = useState(false);
  return (
    <figure className="rounded-lg border border-line bg-surface/40 p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <figcaption>
          <p className="font-display text-lg font-bold">{title}</p>
          {desc && <p className="text-xs text-muted">{desc}</p>}
        </figcaption>
        <button type="button" onClick={() => setTable(!table)} className="tag-mono rounded border border-line px-2 py-1 text-[10px] text-muted hover:text-fg">
          {table ? "ver gráfico" : "ver tabela"}
        </button>
      </div>
      <Legend series={series} />
      <div className="mt-3">{table ? <DataTable categories={categories} series={series} format={format} /> : children}</div>
    </figure>
  );
}

function useScale(series: Series[], unit: Unit) {
  const all = series.flatMap((s) => s.values);
  const ticks = niceTicks(Math.min(0, ...all), Math.max(0, ...all), 4, unit === "int" ? 1 : 0);
  const lo = ticks[0], hi = ticks[ticks.length - 1];
  const y = (v: number) => PAD.t + (H - PAD.t - PAD.b) * (1 - (v - lo) / (hi - lo || 1));
  return { ticks, y };
}

function Axes({ ticks, y, categories, xAt, label }: { ticks: number[]; y: (v: number) => number; categories: string[]; xAt: (i: number) => number; label: (v: number) => number }) {
  const every = Math.ceil(categories.length / 12);
  return (
    <g className="text-[11px]" fill="currentColor">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#5b6178" : "#262b40"} strokeWidth={1} />
          <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end" className="fill-[#9aa0b8] font-mono">{compact(label(t))}</text>
        </g>
      ))}
      {categories.map((c, i) => (i % every === 0 ? <text key={c} x={xAt(i)} y={H - 8} textAnchor="middle" className="fill-[#9aa0b8]">{c}</text> : null))}
    </g>
  );
}

function Tooltip({ leftPct, title, rows }: { leftPct: number; title: string; rows: { name: string; color: string; value: string }[] }) {
  return (
    <div className="pointer-events-none absolute top-2 z-10 min-w-40 -translate-x-1/2 rounded-md border border-line bg-ink px-3 py-2 text-xs shadow-lg"
      style={{ left: `${Math.min(85, Math.max(15, leftPct))}%` }} role="status">
      <p className="mb-1 font-semibold">{title}</p>
      {rows.map((r) => (
        <p key={r.name} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-muted"><span className="inline-block h-2 w-2 rounded-sm" style={{ background: r.color }} />{r.name}</span>
          <span className="font-mono">{r.value}</span>
        </p>
      ))}
    </div>
  );
}

export function BarChart({ title, desc, categories, series, unit = "brl" }: {
  title: string; desc?: string; categories: string[]; series: Series[]; unit?: Unit;
}) {
  const format = fmt(unit);
  const [hover, setHover] = useState<number | null>(null);
  const { ticks, y } = useScale(series, unit);
  const band = (W - PAD.l - PAD.r) / Math.max(1, categories.length);
  const gap = 2;
  const inner = Math.min(band * 0.7, series.length * 22);
  const bw = (inner - gap * (series.length - 1)) / series.length;
  const xAt = (i: number) => PAD.l + band * i + band / 2;
  return (
    <Frame title={title} desc={desc} series={series} categories={categories} format={format}>
      <div className="relative" onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={title}>
          <Axes ticks={ticks} y={y} categories={categories} xAt={xAt} label={axisVal(unit)} />
          {categories.map((c, i) => (
            <g key={c}>
              {hover === i && <rect x={PAD.l + band * i} y={PAD.t} width={band} height={H - PAD.t - PAD.b} fill="#ffffff" opacity={0.04} />}
              {series.map((s, j) => (
                <path key={s.name} d={barPath(xAt(i) - inner / 2 + j * (bw + gap), bw, y(0), y(s.values[i]))} fill={s.color} />
              ))}
              <rect x={PAD.l + band * i} y={0} width={band} height={H} fill="transparent" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0} aria-label={`${c}: ${series.map((s) => `${s.name} ${format(s.values[i])}`).join(", ")}`} />
            </g>
          ))}
        </svg>
        {hover != null && (
          <Tooltip leftPct={(xAt(hover) / W) * 100} title={categories[hover]} rows={series.map((s) => ({ name: s.name, color: s.color, value: format(s.values[hover]) }))} />
        )}
      </div>
    </Frame>
  );
}

export function LineChart({ title, desc, categories, series, unit = "brl" }: {
  title: string; desc?: string; categories: string[]; series: Series[]; unit?: Unit;
}) {
  const format = fmt(unit);
  const [hover, setHover] = useState<number | null>(null);
  const { ticks, y } = useScale(series, unit);
  const n = categories.length;
  const xAt = (i: number) => (n === 1 ? (PAD.l + W - PAD.r) / 2 : PAD.l + ((W - PAD.l - PAD.r) * i) / (n - 1));
  const step = n > 1 ? (W - PAD.l - PAD.r) / (n - 1) : W;
  return (
    <Frame title={title} desc={desc} series={series} categories={categories} format={format}>
      <div className="relative" onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={title}>
          <Axes ticks={ticks} y={y} categories={categories} xAt={xAt} label={axisVal(unit)} />
          {hover != null && <line x1={xAt(hover)} x2={xAt(hover)} y1={PAD.t} y2={H - PAD.b} stroke="#5b6178" strokeDasharray="3 3" />}
          {series.map((s) => (
            <g key={s.name}>
              <polyline fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" points={s.values.map((v, i) => `${xAt(i)},${y(v)}`).join(" ")} />
              {s.values.map((v, i) => (
                <circle key={i} cx={xAt(i)} cy={y(v)} r={hover === i ? 5 : n <= 12 ? 4 : 0} fill={s.color} stroke="#0F1220" strokeWidth={2} />
              ))}
            </g>
          ))}
          {categories.map((c, i) => (
            <rect key={c} x={xAt(i) - step / 2} y={0} width={step} height={H} fill="transparent" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0} aria-label={`${c}: ${series.map((s) => `${s.name} ${format(s.values[i])}`).join(", ")}`} />
          ))}
        </svg>
        {hover != null && (
          <Tooltip leftPct={(xAt(hover) / W) * 100} title={categories[hover]} rows={series.map((s) => ({ name: s.name, color: s.color, value: format(s.values[hover]) }))} />
        )}
      </div>
    </Frame>
  );
}
