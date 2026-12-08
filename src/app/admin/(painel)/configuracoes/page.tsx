import { AdminHeader, ErrorNote, field } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { saveSettings } from "../actions";

export default async function SettingsPage({ searchParams }: PageProps<"/admin/configuracoes">) {
  const sp = await searchParams;
  const db = await requireAdmin();
  const { data: s, error } = await db.from("store_settings").select("*").eq("id", true).single();
  const label = "tag-mono mb-1.5 block text-muted";
  return (
    <>
      <AdminHeader title="Configurações" desc="Nome, WhatsApp e textos que aparecem na loja." />
      <ErrorNote message={typeof sp.erro === "string" ? sp.erro : error?.message} />
      {sp.ok && <p className="mb-6 rounded-md border border-ok/50 bg-ok/10 p-3 text-sm text-ok">Configurações salvas.</p>}
      {s && (
        <form action={saveSettings} className="grid max-w-3xl gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <label><span className={label}>Nome da loja</span><input name="store_name" required defaultValue={s.store_name} className={field} /></label>
            <label><span className={label}>WhatsApp (com 55 + DDD)</span><input name="whatsapp_number" required defaultValue={s.whatsapp_number} className={field} /></label>
            <label><span className={label}>Instagram (URL)</span><input name="instagram_url" defaultValue={s.instagram_url ?? ""} className={field} /></label>
            <label><span className={label}>E-mail</span><input name="email" type="email" defaultValue={s.email ?? ""} className={field} /></label>
            <label><span className={label}>Taxa padrão de pagamento (%)</span><input name="default_payment_fee_percent" type="number" step="0.01" min="0" max="100" defaultValue={s.default_payment_fee_percent} className={field} /></label>
            <label className="flex items-center gap-3 pt-6"><input name="show_sold_items" type="checkbox" defaultChecked={s.show_sold_items} className="h-4 w-4 accent-[#F5B83D]" /><span className="text-sm">Mostrar cartas vendidas na loja</span></label>
          </div>
          <label><span className={label}>Sobre a loja</span><textarea name="about_text" rows={4} defaultValue={s.about_text ?? ""} className={field} /></label>
          <label><span className={label}>Política de pagamento</span><textarea name="payment_policy" rows={4} defaultValue={s.payment_policy ?? ""} className={field} /></label>
          <label><span className={label}>Política de envio</span><textarea name="shipping_policy" rows={4} defaultValue={s.shipping_policy ?? ""} className={field} /></label>
          <label><span className={label}>Política de vendas</span><textarea name="sales_policy" rows={4} defaultValue={s.sales_policy ?? ""} className={field} /></label>
          <div><button className="btn-stamp text-sm">Salvar</button></div>
        </form>
      )}
    </>
  );
}
