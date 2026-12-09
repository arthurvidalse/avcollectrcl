import "server-only";
import { formatBRL } from "@/lib/format";
import { formatPct } from "@/lib/money";
import { formatIsoBR, monthLabel, type Group, type Report } from "./reports";

// Uma definição por tabela, usada tanto na tela quanto no CSV.

type Kind = "text" | "brl" | "pct" | "int";
type Cell = string | number | null;
export type Col = { h: string; kind: Kind };
export type ReportTable = { key: string; title: string; desc: string; cols: Col[]; rows: Cell[][] };

const pctOf = (a: number, b: number) => (b > 0 ? a / b : null);

const groupCols = (first: string): Col[] => [
  { h: first, kind: "text" }, { h: "Unidades vendidas", kind: "int" }, { h: "Faturamento", kind: "brl" },
  { h: "Custo", kind: "brl" }, { h: "Lucro líquido", kind: "brl" }, { h: "Margem", kind: "pct" }, { h: "ROI", kind: "pct" },
];
const groupRow = (g: Group): Cell[] => [g.label, g.units, g.revenue, g.cost, g.profit, pctOf(g.profit, g.revenue), pctOf(g.profit, g.cost)];

export function reportTables(r: Report): ReportTable[] {
  return [
    {
      key: "mensal", title: "Desempenho mensal e evolução do capital",
      desc: "Capital = saldo de caixa realizado no fim do mês (entradas − saídas, incluindo aportes e retiradas).",
      cols: [
        { h: "Mês", kind: "text" }, { h: "Faturamento", kind: "brl" }, { h: "Lucro líquido", kind: "brl" }, { h: "Margem", kind: "pct" },
        { h: "Compras", kind: "brl" }, { h: "Vendas", kind: "int" }, { h: "Cartas vendidas", kind: "int" }, { h: "Capital no fim do mês", kind: "brl" },
      ],
      rows: r.months.map((m) => [monthLabel(m.month), m.revenue, m.profit, pctOf(m.profit, m.revenue), m.purchases, m.sales, m.units, m.capital]),
    },
    {
      key: "mais-vendidas", title: "Cartas mais vendidas", desc: "Ordenadas por unidades vendidas no período.",
      cols: groupCols("Carta"), rows: [...r.byCard].sort((a, b) => b.units - a.units || b.profit - a.profit).map(groupRow),
    },
    {
      key: "mais-lucrativas", title: "Cartas mais lucrativas", desc: "Ordenadas pelo lucro líquido realizado no período.",
      cols: groupCols("Carta"), rows: r.byCard.map(groupRow),
    },
    {
      key: "parado", title: "Estoque parado", desc: "Unidades disponíveis ou reservadas hoje, da mais antiga para a mais nova. Preço de venda é ESTIMADO.",
      cols: [
        { h: "Carta", kind: "text" }, { h: "Unidades", kind: "int" }, { h: "Dias em estoque", kind: "int" }, { h: "Desde", kind: "text" },
        { h: "Custo parado", kind: "brl" }, { h: "Preço de venda (un.)", kind: "brl" },
      ],
      rows: r.stale.map((s) => [s.label, s.units, s.days, formatIsoBR(s.oldest), s.cost, s.priceEach]),
    },
    { key: "raridade", title: "Margem por raridade", desc: "Vendas confirmadas no período.", cols: groupCols("Raridade"), rows: r.byRarity.map(groupRow) },
    { key: "colecao", title: "Margem por coleção", desc: "Vendas confirmadas no período.", cols: groupCols("Coleção"), rows: r.bySet.map(groupRow) },
    { key: "fornecedor", title: "Rentabilidade por fornecedor", desc: "De quem veio cada carta vendida no período.", cols: groupCols("Fornecedor"), rows: r.bySupplier.map(groupRow) },
    {
      key: "compras", title: "Compras com melhores resultados",
      desc: "Lucro realizado no período pelas cartas de cada compra. \"Ainda em estoque\" mostra o que falta vender dessa compra.",
      cols: [
        { h: "Compra", kind: "text" }, { h: "Total investido", kind: "brl" }, { h: "Vendidas", kind: "int" }, { h: "Ainda em estoque", kind: "int" },
        { h: "Faturamento", kind: "brl" }, { h: "Custo vendido", kind: "brl" }, { h: "Lucro líquido", kind: "brl" }, { h: "ROI das vendidas", kind: "pct" },
      ],
      rows: r.byPurchase.map((g) => [g.label, g.invested, g.units, g.unitsInStock, g.revenue, g.cost, g.profit, pctOf(g.profit, g.cost)]),
    },
  ];
}

export function displayCell(v: Cell, kind: Kind) {
  if (v == null) return "—";
  if (kind === "brl") return formatBRL(Number(v) / 100);
  if (kind === "pct") return formatPct(Number(v));
  return String(v);
}

/** CSV para Excel em português: separador ";", vírgula decimal, BOM UTF-8. */
export function toCSV(t: ReportTable) {
  const esc = (s: string) => (/[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const cell = (v: Cell, kind: Kind) => {
    if (v == null) return "";
    if (kind === "brl") return (Number(v) / 100).toFixed(2).replace(".", ",");
    if (kind === "pct") return (Number(v) * 100).toFixed(2).replace(".", ",");
    return esc(String(v));
  };
  const head = t.cols.map((c) => esc(c.kind === "pct" ? `${c.h} (%)` : c.kind === "brl" ? `${c.h} (R$)` : c.h)).join(";");
  return "﻿" + [head, ...t.rows.map((r) => r.map((v, i) => cell(v, t.cols[i].kind)).join(";"))].join("\r\n") + "\r\n";
}
