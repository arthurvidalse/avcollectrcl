import "server-only";
import type { requireAdmin } from "./auth";
import { toCents } from "@/lib/money";

type Db = Awaited<ReturnType<typeof requireAdmin>>;

// ---------------------------------------------------------------- período

export type Period = { key: string; from: string; to: string; label: string };
export const PERIOD_OPTIONS = [
  { key: "3", label: "3 meses" },
  { key: "6", label: "6 meses" },
  { key: "12", label: "12 meses" },
  { key: "tudo", label: "Tudo" },
] as const;

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Data de hoje no fuso da loja (mesmo critério de today_br() no banco). */
export function todayBR() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

function monthStartMinus(today: string, months: number) {
  const [y, m] = today.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 - months, 1));
  return d.toISOString().slice(0, 10);
}

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Lê ?periodo=3|6|12|tudo|custom&de=AAAA-MM-DD&ate=AAAA-MM-DD. Padrão: 6 meses. */
export function parsePeriod(sp: SP): Period {
  const today = todayBR();
  const key = one(sp.periodo) ?? "6";
  if (key === "custom") {
    const de = one(sp.de), ate = one(sp.ate);
    if (de && ate && ISO.test(de) && ISO.test(ate) && de <= ate) return { key, from: de, to: ate, label: `${br(de)} a ${br(ate)}` };
  }
  if (key === "tudo") return { key, from: "2000-01-01", to: today, label: "todo o período" };
  const n = key === "3" ? 3 : key === "12" ? 12 : 6;
  return { key: String(n), from: monthStartMinus(today, n - 1), to: today, label: `últimos ${n} meses` };
}

export function periodQuery(p: Period) {
  return p.key === "custom" ? `periodo=custom&de=${p.from}&ate=${p.to}` : `periodo=${p.key}`;
}

const br = (iso: string) => iso.split("-").reverse().join("/");

function monthsBetween(from: string, to: string) {
  const out: string[] = [];
  let [y, m] = from.slice(0, 7).split("-").map(Number);
  const end = to.slice(0, 7);
  for (let i = 0; i < 600; i++) {
    const k = `${y}-${String(m).padStart(2, "0")}`;
    out.push(k);
    if (k >= end) break;
    m++;
    if (m > 12) { m = 1; y++; }
  }
  return out;
}

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const monthLabel = (k: string) => `${MONTHS[Number(k.slice(5, 7)) - 1]}/${k.slice(2, 4)}`;

// ---------------------------------------------------------------- leitura

/** PostgREST devolve no máximo ~1000 linhas por chamada: pagina até o fim. */
async function fetchAll<T>(make: () => { range: (a: number, b: number) => PromiseLike<{ data: unknown; error: { message: string } | null }> }) {
  const size = 1000;
  const rows: T[] = [];
  for (let i = 0; ; i += size) {
    const { data, error } = await make().range(i, i + size - 1);
    if (error) throw new Error(error.message);
    const page = (data ?? []) as T[];
    rows.push(...page);
    if (page.length < size) return rows;
  }
}

type CardRef = {
  id: string; card_name: string; card_number: string; variant: string; language: string; condition: string;
  rarity: string; sale_price: string | number; sets: { code: string; name: string } | null;
};
type SoldRow = {
  unit_price: string | number; cost_snapshot: string | number | null; allocated_discount: string | number | null; profit: string | number | null;
  sales: { id: string; sale_date: string };
  inventory_units: {
    acquired_at: string; supplier_id: string | null; suppliers: { name: string } | null;
    purchase_items: { purchases: { id: string; purchase_date: string; kind: string; total_invested: string | number; suppliers: { name: string } | null } | null } | null;
    cards: CardRef;
  };
};
type StockRow = {
  acquired_at: string; unit_cost: string | number; status: string;
  purchase_items: { purchase_id: string } | null;
  cards: CardRef;
};
type BulkRow = { id: string; sale_date: string; gross_amount: string | number; discount: string | number; net_received: string | number; bulk_cost: string | number; bulk_quantity: number };
type PurchaseRow = { id: string; purchase_date: string; total_invested: string | number };
type TxRow = { transaction_date: string; settled_at: string | null; direction: "entrada" | "saida"; amount: string | number };

export const cardLabel = (c: CardRef) =>
  [c.card_name + (c.variant ? ` (${c.variant})` : ""), c.sets?.code, c.card_number, c.condition, c.language].filter(Boolean).join(" · ");

// ---------------------------------------------------------------- agregados

export type Group = { key: string; label: string; units: number; revenue: number; cost: number; profit: number }; // centavos
export type MonthRow = { month: string; revenue: number; profit: number; purchases: number; sales: number; units: number; capital: number };
export type StaleRow = { key: string; label: string; units: number; cost: number; priceEach: number; oldest: string; days: number };
export type PurchaseGroup = Group & { date: string; supplier: string; invested: number; unitsInStock: number };

export type Report = {
  period: Period;
  totals: { revenue: number; profit: number; cost: number; units: number; sales: number; purchases: number; avgTicket: number | null; avgMargin: number | null };
  months: MonthRow[];
  byCard: Group[];
  byRarity: Group[];
  bySet: Group[];
  bySupplier: Group[];
  byPurchase: PurchaseGroup[];
  stale: StaleRow[];
};

function bump(map: Map<string, Group>, key: string, label: string, revenue: number, cost: number, profit: number) {
  const g = map.get(key) ?? { key, label, units: 0, revenue: 0, cost: 0, profit: 0 };
  g.units++; g.revenue += revenue; g.cost += cost; g.profit += profit;
  map.set(key, g);
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

export async function buildReport(db: Db, period: Period): Promise<Report> {
  const card = "cards(id, card_name, card_number, variant, language, condition, rarity, sale_price, sets(code, name))";
  const [sold, stock, purchases, txs, bulk] = await Promise.all([
    fetchAll<SoldRow>(() =>
      db.from("sale_items")
        .select(`unit_price, cost_snapshot, allocated_discount, profit, sales!inner(id, sale_date, status),
          inventory_units!inner(acquired_at, supplier_id, suppliers(name),
            purchase_items(purchases(id, purchase_date, kind, total_invested, suppliers(name))), ${card})`)
        .eq("sales.status", "confirmada").gte("sales.sale_date", period.from).lte("sales.sale_date", period.to)
        .order("id")),
    fetchAll<StockRow>(() =>
      db.from("inventory_units").select(`acquired_at, unit_cost, status, purchase_items(purchase_id), ${card}`)
        .in("status", ["disponivel", "reservado"]).order("id")),
    fetchAll<PurchaseRow>(() =>
      db.from("purchases").select("id, purchase_date, total_invested")
        .eq("status", "confirmada").eq("kind", "compra").gte("purchase_date", period.from).lte("purchase_date", period.to).order("id")),
    fetchAll<TxRow>(() =>
      db.from("financial_transactions").select("transaction_date, settled_at, direction, amount").eq("status", "realizado").order("id")),
    // Vendas de bulk (sem cadastro de carta). Se a migration ainda não rodou, a coluna não existe: ignora.
    fetchAll<BulkRow>(() =>
      db.from("sales").select("id, sale_date, gross_amount, discount, net_received, bulk_cost, bulk_quantity")
        .eq("kind", "bulk").eq("status", "confirmada").gte("sale_date", period.from).lte("sale_date", period.to).order("id"))
      .catch(() => [] as BulkRow[]),
  ]);

  const today = todayBR();
  const firstActivity = [...sold.map((s) => s.sales.sale_date), ...bulk.map((b) => b.sale_date), ...purchases.map((p) => p.purchase_date)].sort()[0];
  const monthsFrom = period.key === "tudo" ? (firstActivity ?? today) : period.from;
  const months = new Map<string, MonthRow>(
    monthsBetween(monthsFrom, period.to).map((k) => [k, { month: k, revenue: 0, profit: 0, purchases: 0, sales: 0, units: 0, capital: 0 }]),
  );

  const byCard = new Map<string, Group>(), byRarity = new Map<string, Group>(), bySet = new Map<string, Group>();
  const bySupplier = new Map<string, Group>(), byPurchase = new Map<string, PurchaseGroup>();
  const salesSeen = new Set<string>();
  const salesByMonth = new Map<string, Set<string>>();
  let revenue = 0, profit = 0, cost = 0;

  for (const r of sold) {
    const rev = toCents(String(r.unit_price)) - toCents(String(r.allocated_discount ?? 0));
    const c = toCents(String(r.cost_snapshot ?? 0));
    const p = toCents(String(r.profit ?? 0));
    revenue += rev; cost += c; profit += p;
    salesSeen.add(r.sales.id);
    const mk = r.sales.sale_date.slice(0, 7);
    const m = months.get(mk);
    if (m) {
      m.revenue += rev; m.profit += p; m.units++;
      const set = salesByMonth.get(mk) ?? new Set();
      set.add(r.sales.id); salesByMonth.set(mk, set);
    }
    const u = r.inventory_units, cd = u.cards;
    bump(byCard, cd.id, cardLabel(cd), rev, c, p);
    bump(byRarity, cd.rarity, cd.rarity, rev, c, p);
    bump(bySet, cd.sets?.code ?? "-", cd.sets ? `${cd.sets.name} (${cd.sets.code})` : "Sem coleção", rev, c, p);
    const pur = u.purchase_items?.purchases;
    const supName = u.suppliers?.name ?? (pur?.kind === "estoque_inicial" ? "Estoque inicial" : "Sem fornecedor");
    bump(bySupplier, u.supplier_id ?? `none-${supName}`, supName, rev, c, p);
    if (pur) {
      const g = byPurchase.get(pur.id) ?? {
        key: pur.id, label: "", units: 0, revenue: 0, cost: 0, profit: 0, date: pur.purchase_date,
        supplier: pur.suppliers?.name ?? (pur.kind === "estoque_inicial" ? "Estoque inicial" : "Sem fornecedor"),
        invested: toCents(String(pur.total_invested)), unitsInStock: 0,
      };
      g.units++; g.revenue += rev; g.cost += c; g.profit += p;
      byPurchase.set(pur.id, g);
    }
  }
  // Bulk: conta como venda, com custo estimado informado na hora (padrão 0).
  let bulkUnits = 0;
  for (const b of bulk) {
    const rev = toCents(String(b.gross_amount)) - toCents(String(b.discount));
    const c = toCents(String(b.bulk_cost));
    const p = toCents(String(b.net_received)) - c;
    revenue += rev; cost += c; profit += p; bulkUnits += b.bulk_quantity;
    salesSeen.add(b.id);
    const mk = b.sale_date.slice(0, 7);
    const m = months.get(mk);
    if (m) {
      m.revenue += rev; m.profit += p; m.units += b.bulk_quantity;
      const set = salesByMonth.get(mk) ?? new Set();
      set.add(b.id); salesByMonth.set(mk, set);
    }
    for (const map of [byCard, byRarity, bySet, bySupplier]) {
      const label = map === byCard ? "Bulk (cartas sem cadastro)" : "Bulk";
      const g = map.get("bulk") ?? { key: "bulk", label, units: 0, revenue: 0, cost: 0, profit: 0 };
      g.units += b.bulk_quantity; g.revenue += rev; g.cost += c; g.profit += p;
      map.set("bulk", g);
    }
  }
  for (const [k, s] of salesByMonth) months.get(k)!.sales = s.size;

  let purchasesTotal = 0;
  for (const p of purchases) {
    const v = toCents(String(p.total_invested));
    purchasesTotal += v;
    const m = months.get(p.purchase_date.slice(0, 7));
    if (m) m.purchases += v;
  }

  // Capital no fim de cada mês = saldo acumulado dos lançamentos realizados.
  const flows = txs.map((t) => ({ d: t.settled_at ?? t.transaction_date, v: (t.direction === "entrada" ? 1 : -1) * toCents(String(t.amount)) }))
    .sort((a, b) => (a.d < b.d ? -1 : 1));
  let i = 0, bal = 0;
  for (const m of months.values()) {
    while (i < flows.length && flows[i].d.slice(0, 7) <= m.month) bal += flows[i++].v;
    m.capital = bal;
  }

  // Estoque parado: unidades disponíveis/reservadas agrupadas por anúncio.
  const stale = new Map<string, StaleRow>();
  for (const s of stock) {
    const k = s.cards.id;
    const row = stale.get(k) ?? { key: k, label: cardLabel(s.cards), units: 0, cost: 0, priceEach: toCents(String(s.cards.sale_price)), oldest: s.acquired_at, days: 0 };
    row.units++; row.cost += toCents(String(s.unit_cost));
    if (s.acquired_at < row.oldest) row.oldest = s.acquired_at;
    stale.set(k, row);
    const pid = s.purchase_items?.purchase_id;
    if (pid && byPurchase.has(pid)) byPurchase.get(pid)!.unitsInStock++;
  }
  for (const r of stale.values()) r.days = daysBetween(r.oldest, today);

  const sortProfit = (m: Map<string, Group>) => [...m.values()].sort((a, b) => b.profit - a.profit);
  return {
    period,
    totals: {
      revenue, profit, cost, units: sold.length + bulkUnits, sales: salesSeen.size, purchases: purchasesTotal,
      avgTicket: salesSeen.size ? Math.round(revenue / salesSeen.size) : null,
      avgMargin: revenue > 0 ? profit / revenue : null,
    },
    months: [...months.values()],
    byCard: sortProfit(byCard),
    byRarity: sortProfit(byRarity),
    bySet: sortProfit(bySet),
    bySupplier: sortProfit(bySupplier),
    byPurchase: [...byPurchase.values()].map((g) => ({ ...g, label: `${br(g.date)} · ${g.supplier}` })).sort((a, b) => b.profit - a.profit),
    stale: [...stale.values()].sort((a, b) => b.days - a.days || b.cost - a.cost),
  };
}

export { br as formatIsoBR };
