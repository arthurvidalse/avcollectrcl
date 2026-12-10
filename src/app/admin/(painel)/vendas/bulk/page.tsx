import Link from "next/link";
import { ActionForm } from "@/components/admin/action-form";
import { AdminHeader, field } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { listCustomers } from "@/lib/admin/lookups";
import { todayBR } from "@/lib/admin/reports";
import { registerBulkSale } from "../actions";

const label = "tag-mono mb-1.5 block text-muted";
const hint = "mt-1 block text-[11px] text-muted";

export default async function BulkSalePage() {
  const db = await requireAdmin();
  const customers = await listCustomers(db);
  return (
    <>
      <AdminHeader title="Venda de bulk" desc="Para cartas vendidas em quantidade sem cadastro individual (comuns, incomuns, energias…)." action={<Link href="/admin/vendas" className="btn-outline text-sm">Voltar</Link>} />
      <ActionForm action={registerBulkSale} submitLabel="Registrar venda" pendingLabel="Registrando…" className="max-w-4xl space-y-6">
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="sm:col-span-2 lg:col-span-3"><span className={label}>O que foi vendido *</span>
            <input name="description" required placeholder="ex.: comuns e incomuns variadas de Escarlate e Violeta" className={field} /></label>
          <label><span className={label}>Quantidade de cartas *</span>
            <input name="quantity" type="number" min="1" step="1" required placeholder="100" className={field} /></label>
          <label><span className={label}>Valor da venda (R$) *</span>
            <input name="amount" inputMode="decimal" required placeholder="0,00" className={field} />
            <span className={hint}>Total cobrado pelas cartas</span></label>
          <label><span className={label}>Data</span>
            <input name="sale_date" type="date" defaultValue={todayBR()} required className={field} /></label>
          <label><span className={label}>Cliente</span>
            <select name="customer_id" defaultValue="" className={field}>
              <option value="">— não informado —</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></label>
          <label><span className={label}>Canal</span>
            <select name="channel" defaultValue="presencial" className={field}>
              {["presencial", "whatsapp", "instagram", "outro"].map((m) => <option key={m}>{m}</option>)}
            </select></label>
          <label><span className={label}>Forma de pagamento</span>
            <select name="payment_method" defaultValue="pix" className={field}>
              {["pix", "dinheiro", "cartao", "transferencia", "troca", "outro"].map((m) => <option key={m}>{m}</option>)}
            </select></label>
          <label><span className={label}>Recebimento</span>
            <select name="payment_status" defaultValue="recebido" className={field}>
              <option value="recebido">Já recebi</option>
              <option value="pendente">Vou receber depois</option>
            </select></label>
        </section>

        <section className="grid gap-4 rounded-lg border border-line bg-surface/40 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <p className="text-xs text-muted sm:col-span-2 lg:col-span-4">Custos da venda (deixe em branco o que não teve)</p>
          <label><span className={label}>Taxa de pagamento</span><input name="payment_fees" inputMode="decimal" placeholder="0,00" className={field} /></label>
          <label><span className={label}>Frete cobrado do cliente</span><input name="shipping_charged" inputMode="decimal" placeholder="0,00" className={field} /></label>
          <label><span className={label}>Frete pago por mim</span><input name="shipping_cost" inputMode="decimal" placeholder="0,00" className={field} /></label>
          <label><span className={label}>Outros custos</span><input name="other_costs" inputMode="decimal" placeholder="0,00" className={field} /></label>
          <label className="sm:col-span-2"><span className={label}>Custo estimado dessas cartas</span>
            <input name="bulk_cost" inputMode="decimal" placeholder="0,00" className={field} />
            <span className={hint}>Quanto essas cartas te custaram, se souber. Em branco = 0, e o valor inteiro conta como lucro.</span></label>
          <label className="sm:col-span-2"><span className={label}>Observações</span><input name="notes" className={field} /></label>
        </section>
        <p className="text-xs text-muted">Ao registrar, a venda já entra confirmada: o valor vai para o caixa e para o faturamento. Nenhuma carta do estoque é baixada. Se errar, cancele a venda (o caixa é estornado).</p>
      </ActionForm>
    </>
  );
}
