"use client";

import { useState } from "react";
import { formatBRL } from "@/lib/format";
import { formatPct, fromCents, toCents } from "@/lib/money";
import { maxPurchase, minPrice, simulateSale } from "@/lib/pricing";
import { field } from "./ui";

const label = "tag-mono mb-1 block text-[10px] text-muted";
const pct = (v: string) => {
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};

function Money({ name, value, onChange, hint }: { name: string; value: string; onChange: (v: string) => void; hint?: string }) {
  return (
    <label className="block">
      <span className={label}>{name}</span>
      <input inputMode="decimal" placeholder="0,00" value={value} onChange={(e) => onChange(e.target.value)} className={field} />
      {hint && <span className="mt-1 block text-[11px] text-muted">{hint}</span>}
    </label>
  );
}

function Out({ k, v, tone = "", hint }: { k: string; v: string; tone?: string; hint?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line/60 py-2 last:border-0">
      <span className="text-sm text-muted">{k}{hint && <span className="block text-[11px]">{hint}</span>}</span>
      <span className={`font-mono font-bold ${tone}`}>{v}</span>
    </div>
  );
}

const brl = (c: number | null) => (c == null ? "impossível" : formatBRL(fromCents(c)));
const toneOf = (c: number) => (c < 0 ? "text-vermilion" : c > 0 ? "text-ok" : "");

export function PricingCalculator({ defaultFee }: { defaultFee: number }) {
  const [s, setS] = useState({ cost: "", price: "", fee: String(defaultFee).replace(".", ","), ship: "", other: "", margin: "30" });
  const [inv, setInv] = useState({ resale: "", fee: String(defaultFee).replace(".", ","), ship: "", other: "", mode: "margem" as "valor" | "margem" | "roi", target: "30" });
  const set = (k: keyof typeof s) => (v: string) => setS({ ...s, [k]: v });
  const setI = (k: keyof typeof inv) => (v: string) => setInv({ ...inv, [k]: v });

  const base = { costCents: toCents(s.cost), feePct: pct(s.fee), shippingCents: toCents(s.ship), otherCents: toCents(s.other) };
  const r = simulateSale({ ...base, priceCents: toCents(s.price) });
  const breakEven = minPrice(base);
  const forMargin = minPrice({ ...base, targetMargin: pct(s.margin) / 100 });
  const hasPrice = toCents(s.price) > 0;

  const target = inv.mode === "valor" ? toCents(inv.target) : pct(inv.target) / 100;
  const maxCost = maxPurchase({ resaleCents: toCents(inv.resale), feePct: pct(inv.fee), shippingCents: toCents(inv.ship), otherCents: toCents(inv.other), mode: inv.mode, target });
  const hasResale = toCents(inv.resale) > 0;

  return (
    <div className="space-y-10">
      <p className="rounded-md border border-amber/40 bg-amber/5 p-3 text-sm text-amber">
        Simulação: nada aqui é salvo e todos os resultados são <strong>estimados</strong>. Lucro realizado só existe depois de uma venda confirmada.
      </p>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-line bg-surface/40 p-5">
          <h2 className="font-display text-xl font-bold">Simular uma venda</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Money name="Custo de aquisição (R$)" value={s.cost} onChange={set("cost")} hint="Quanto a carta custou, já com frete da compra" />
            <Money name="Preço de venda (R$)" value={s.price} onChange={set("price")} />
            <label className="block">
              <span className={label}>Taxa de pagamento (%)</span>
              <input inputMode="decimal" value={s.fee} onChange={(e) => set("fee")(e.target.value)} className={field} />
              <span className="mt-1 block text-[11px] text-muted">Padrão das configurações: {String(defaultFee).replace(".", ",")}%</span>
            </label>
            <Money name="Frete pago pela loja (R$)" value={s.ship} onChange={set("ship")} />
            <Money name="Outros custos (R$)" value={s.other} onChange={set("other")} hint="Embalagem, toploader, sleeve…" />
          </div>
        </div>
        <div className="rounded-lg border border-line bg-surface/40 p-5">
          <p className="tag-mono text-amber">resultado estimado</p>
          <div className="mt-2">
            <Out k="Taxa de pagamento" v={brl(r.feeCents)} />
            <Out k="Custo total" v={brl(r.totalCostCents)} hint="Custo + taxa + frete + outros" />
            <Out k="Lucro bruto" v={brl(r.grossProfitCents)} hint="Preço − custo de aquisição" tone={hasPrice ? toneOf(r.grossProfitCents) : ""} />
            <Out k="Lucro líquido" v={brl(r.netProfitCents)} hint="Depois de taxa, frete e outros" tone={hasPrice ? toneOf(r.netProfitCents) : ""} />
            <Out k="Margem" v={formatPct(r.margin)} hint="Lucro líquido ÷ preço de venda" />
            <Out k="ROI" v={formatPct(r.roi)} hint="Lucro líquido ÷ custo de aquisição" />
            <Out k="Markup" v={r.markup == null ? "—" : `${r.markup.toFixed(2).replace(".", ",")}×`} hint="Preço de venda ÷ custo" />
          </div>
          <div className="mt-5 rounded-md border border-line bg-ink/60 p-4">
            <Out k="Preço mínimo (lucro zero)" v={brl(breakEven)} hint="Abaixo disso a venda dá prejuízo" />
            <div className="flex items-center justify-between gap-3 py-2">
              <span className="flex items-center gap-2 text-sm text-muted">
                Preço para margem de
                <input inputMode="decimal" value={s.margin} onChange={(e) => set("margin")(e.target.value)} className="w-16 rounded-md border border-line bg-ink px-2 py-1 text-center text-sm text-fg focus:border-amber focus:outline-none" aria-label="Margem desejada (%)" />%
              </span>
              <span className="font-mono font-bold text-amber">{brl(forMargin)}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-line bg-surface/40 p-5">
          <h2 className="font-display text-xl font-bold">Quanto posso pagar?</h2>
          <p className="mt-1 text-sm text-muted">Informe por quanto você acha que revende e quanto quer ganhar.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Money name="Preço de revenda esperado (R$)" value={inv.resale} onChange={setI("resale")} hint="Use referência real (ex.: LigaPokemon), não chute" />
            <label className="block">
              <span className={label}>Taxa de pagamento (%)</span>
              <input inputMode="decimal" value={inv.fee} onChange={(e) => setI("fee")(e.target.value)} className={field} />
            </label>
            <Money name="Frete pago pela loja (R$)" value={inv.ship} onChange={setI("ship")} />
            <Money name="Outros custos (R$)" value={inv.other} onChange={setI("other")} />
            <label className="block">
              <span className={label}>Quero ganhar</span>
              <select value={inv.mode} onChange={(e) => setInv({ ...inv, mode: e.target.value as typeof inv.mode, target: e.target.value === "valor" ? "" : "30" })} className={field}>
                <option value="margem">margem sobre a venda (%)</option>
                <option value="roi">retorno sobre o que paguei, ROI (%)</option>
                <option value="valor">valor fixo (R$)</option>
              </select>
            </label>
            <label className="block">
              <span className={label}>{inv.mode === "valor" ? "Lucro desejado (R$)" : "Percentual (%)"}</span>
              <input inputMode="decimal" value={inv.target} onChange={(e) => setI("target")(e.target.value)} className={field} />
            </label>
          </div>
        </div>
        <div className="rounded-lg border border-line bg-surface/40 p-5">
          <p className="tag-mono text-amber">resultado estimado</p>
          <p className="mt-4 text-sm text-muted">Preço máximo a pagar pela carta</p>
          <p className={`mt-1 font-mono text-4xl font-bold ${hasResale && maxCost <= 0 ? "text-vermilion" : "text-amber"}`}>
            {hasResale ? (maxCost <= 0 ? "não compensa" : brl(maxCost)) : "—"}
          </p>
          {hasResale && maxCost > 0 && (
            <p className="mt-3 text-sm text-muted">
              Pagando até {brl(maxCost)}, a revenda por {brl(toCents(inv.resale))} deixa o lucro que você pediu. Negocie abaixo disso para ter folga: o preço anunciado nem sempre é o preço de venda.
            </p>
          )}
          {hasResale && maxCost <= 0 && (
            <p className="mt-3 text-sm text-muted">Com essa revenda, taxa e custos, não sobra espaço para o lucro desejado.</p>
          )}
        </div>
      </section>
    </div>
  );
}
