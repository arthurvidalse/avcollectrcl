// Fórmulas da calculadora de precificação. Tudo em centavos inteiros.
// Nada aqui é salvo: são simulações (valores ESTIMADOS).
//
// Convenções (iguais às do registro de venda):
//   taxa       = preço × taxa%            (maquininha, Pix com taxa, marketplace)
//   lucro bruto   = preço − custo de aquisição
//   lucro líquido = preço − custo − taxa − frete pago pela loja − outros custos
//   margem = lucro líquido ÷ preço     ROI = lucro líquido ÷ custo     markup = preço ÷ custo

export type SaleSim = {
  costCents: number;
  priceCents: number;
  feePct: number; // 0–100
  shippingCents: number;
  otherCents: number;
};

export type SaleSimResult = {
  feeCents: number;
  totalCostCents: number; // custo + taxa + frete + outros
  grossProfitCents: number;
  netProfitCents: number;
  margin: number | null;
  roi: number | null;
  markup: number | null;
};

const roundHalfAway = (x: number) => {
  const r = Math.round(Math.abs(x) + 1e-9);
  return x < 0 ? -r : r;
};

export function feeOf(priceCents: number, feePct: number) {
  return roundHalfAway((priceCents * feePct) / 100);
}

export function simulateSale(s: SaleSim): SaleSimResult {
  const feeCents = feeOf(s.priceCents, s.feePct);
  const totalCostCents = s.costCents + feeCents + s.shippingCents + s.otherCents;
  const netProfitCents = s.priceCents - totalCostCents;
  return {
    feeCents,
    totalCostCents,
    grossProfitCents: s.priceCents - s.costCents,
    netProfitCents,
    margin: s.priceCents > 0 ? netProfitCents / s.priceCents : null,
    roi: s.costCents > 0 ? netProfitCents / s.costCents : null,
    markup: s.costCents > 0 ? s.priceCents / s.costCents : null,
  };
}

/**
 * Menor preço (em centavos) cujo lucro líquido seja >= alvo, onde o alvo é
 * um valor fixo (profitCents) e/ou uma fração do preço (targetMargin).
 *   preço × (1 − taxa − margem) − custos fixos >= lucro
 * Retorna null quando impossível (taxa + margem >= 100%).
 * Ajusta o resultado em centavos para respeitar o arredondamento da taxa.
 */
export function minPrice(opts: {
  costCents: number; feePct: number; shippingCents: number; otherCents: number;
  profitCents?: number; targetMargin?: number;
}): number | null {
  const f = opts.feePct / 100;
  const m = opts.targetMargin ?? 0;
  const k = 1 - f - m;
  if (k <= 0) return null;
  const fixed = opts.costCents + opts.shippingCents + opts.otherCents + (opts.profitCents ?? 0);
  let p = Math.max(0, Math.ceil(fixed / k - 1e-9));
  const ok = (price: number) => {
    const net = price - feeOf(price, opts.feePct) - opts.costCents - opts.shippingCents - opts.otherCents;
    return net - (opts.profitCents ?? 0) >= m * price - 1e-9;
  };
  while (p > 0 && ok(p - 1)) p--;
  while (!ok(p)) p++;
  return p;
}

/**
 * Cálculo inverso: preço MÁXIMO a pagar pela carta, dado o preço de revenda
 * esperado e o lucro desejado (R$, margem sobre a venda ou ROI sobre o custo).
 * Arredonda para baixo (conservador). Pode ser negativo => não vale a compra.
 */
export function maxPurchase(opts: {
  resaleCents: number; feePct: number; shippingCents: number; otherCents: number;
  mode: "valor" | "margem" | "roi"; target: number; // valor em centavos, ou fração (0,25 = 25%)
}): number {
  const net = opts.resaleCents - feeOf(opts.resaleCents, opts.feePct) - opts.shippingCents - opts.otherCents;
  let c: number;
  if (opts.mode === "valor") c = net - opts.target;
  else if (opts.mode === "margem") c = net - opts.target * opts.resaleCents;
  else c = net / (1 + opts.target);
  return Math.floor(c + 1e-9);
}
