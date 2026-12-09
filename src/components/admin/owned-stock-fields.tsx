import { field } from "./ui";

const label = "tag-mono mb-1.5 block text-muted";

/** "Já tenho essa carta": entra no estoque sem compra e sem mexer no caixa. */
export function OwnedStockFields({ today, title = true }: { today: string; title?: boolean }) {
  return (
    <div className="rounded-lg border border-line bg-surface/40 p-4">
      {title && <p className="mb-1 font-display text-lg font-bold">Já tenho essa carta</p>}
      <p className="mb-4 text-xs text-muted">Para cartas do seu binder. Entram direto no estoque, sem registrar compra e sem sair dinheiro do caixa.</p>
      <div className="grid gap-4 sm:grid-cols-3">
        <label><span className={label}>Quantidade</span>
          <input name="stock_qty" type="number" min="0" max="500" step="1" placeholder="0" className={field} /></label>
        <label><span className={label}>Custo por unidade (R$)</span>
          <input name="stock_unit_cost" inputMode="decimal" placeholder="0,00" className={field} /></label>
        <label><span className={label}>Desde quando tenho</span>
          <input name="stock_date" type="date" defaultValue={today} className={field} /></label>
      </div>
      <p className="mt-3 text-xs text-muted">
        Custo = quanto você pagou na carta (ou uma estimativa honesta). Ele define o lucro quando ela vender. Com custo 0, o valor inteiro da venda conta como lucro.
      </p>
    </div>
  );
}
