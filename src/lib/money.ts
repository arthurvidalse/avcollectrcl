// Dinheiro em centavos inteiros, espelhando a função SQL allocate_amount.

export function toCents(v: number | string | null | undefined): number {
  const n = typeof v === "string" ? Number(v.replace(",", ".")) : v ?? 0;
  if (!Number.isFinite(n)) return 0;
  return roundHalfAway(n * 100);
}

export const fromCents = (c: number) => c / 100;

/** Arredondamento "meio para longe do zero", igual ao round() do Postgres em numeric. */
function roundHalfAway(x: number) {
  const r = Math.round(Math.abs(x) + 1e-9);
  return x < 0 ? -r : r;
}

/**
 * Distribui totalCents proporcionalmente aos pesos. A diferença de
 * arredondamento vai para o item de maior peso (o primeiro em empate),
 * então a soma é sempre exata. Pesos todos zero => divisão igual.
 */
export function allocate(totalCents: number, weights: number[]): number[] {
  const n = weights.length;
  if (n === 0) return [];
  let w = weights.map((x) => (Number.isFinite(x) && x > 0 ? x : 0));
  let sum = w.reduce((a, b) => a + b, 0);
  if (sum === 0) {
    w = w.map(() => 1);
    sum = n;
  }
  let maxI = 0;
  const out = w.map((wi, i) => {
    if (wi > w[maxI]) maxI = i;
    return roundHalfAway((totalCents * wi) / sum);
  });
  const acc = out.reduce((a, b) => a + b, 0);
  out[maxI] += totalCents - acc;
  return out;
}

/** Margem = lucro / receita; ROI = lucro / custo. Retorna null quando não faz sentido. */
export function margin(profitCents: number, revenueCents: number) {
  return revenueCents > 0 ? profitCents / revenueCents : null;
}
export function roi(profitCents: number, costCents: number) {
  return costCents > 0 ? profitCents / costCents : null;
}

export function formatPct(x: number | null) {
  return x == null ? "—" : `${(x * 100).toFixed(1).replace(".", ",")}%`;
}
