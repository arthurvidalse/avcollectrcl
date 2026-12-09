import { test } from "node:test";
import assert from "node:assert/strict";
import { simulateSale, minPrice, maxPurchase, feeOf } from "../pricing.ts";

test("simulação de venda (exemplo real)", () => {
  // custo 50, preço 100, taxa 5%, frete 10, outros 2
  const r = simulateSale({ costCents: 5000, priceCents: 10000, feePct: 5, shippingCents: 1000, otherCents: 200 });
  assert.equal(r.feeCents, 500);
  assert.equal(r.totalCostCents, 6700);
  assert.equal(r.grossProfitCents, 5000);
  assert.equal(r.netProfitCents, 3300);
  assert.equal(r.margin, 0.33);
  assert.equal(r.roi, 0.66);
  assert.equal(r.markup, 2);
});

test("preço mínimo empata (lucro >= 0) e é o menor possível", () => {
  const o = { costCents: 5000, feePct: 4.99, shippingCents: 1000, otherCents: 0 };
  const p = minPrice(o)!;
  const net = (x: number) => x - feeOf(x, o.feePct) - 6000;
  assert.ok(net(p) >= 0);
  assert.ok(net(p - 1) < 0);
});

test("preço para margem alvo", () => {
  const o = { costCents: 5000, feePct: 5, shippingCents: 1000, otherCents: 0, targetMargin: 0.3 };
  const p = minPrice(o)!; // 6000 / 0,65 = 9230,77; com a taxa arredondada em centavos, 92,32
  assert.equal(p, 9232);
  const r = simulateSale({ costCents: 5000, priceCents: p, feePct: 5, shippingCents: 1000, otherCents: 0 });
  assert.ok(r.margin! >= 0.3);
  assert.equal(minPrice({ ...o, targetMargin: 0.96 }), null);
});

test("preço máximo de compra (inverso)", () => {
  const base = { resaleCents: 10000, feePct: 5, shippingCents: 1000, otherCents: 0 };
  assert.equal(maxPurchase({ ...base, mode: "valor", target: 2000 }), 6500);
  assert.equal(maxPurchase({ ...base, mode: "margem", target: 0.25 }), 6000);
  // ROI 50%: 8500 / 1,5 = 5666,67 → 5666
  assert.equal(maxPurchase({ ...base, mode: "roi", target: 0.5 }), 5666);
  const r = simulateSale({ costCents: 5666, priceCents: 10000, feePct: 5, shippingCents: 1000, otherCents: 0 });
  assert.ok(r.roi! >= 0.5);
});
