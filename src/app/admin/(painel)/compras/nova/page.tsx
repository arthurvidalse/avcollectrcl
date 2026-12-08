import Link from "next/link";
import { PurchaseForm } from "@/components/admin/purchase-form";
import { AdminHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { listCardOptions, listSets, listSuppliers } from "@/lib/admin/lookups";
import { createPurchase } from "../actions";

export default async function NewPurchasePage() {
  const db = await requireAdmin();
  const [cards, sets, suppliers] = await Promise.all([listCardOptions(db), listSets(db), listSuppliers(db)]);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  return (
    <>
      <AdminHeader title="Nova compra" desc="Registre o que entrou. O custo total (cartas − desconto + frete + outros) é dividido entre as cópias." action={<Link href="/admin/compras" className="btn-outline text-sm">Voltar</Link>} />
      <PurchaseForm cards={cards} sets={sets} suppliers={suppliers} today={today} action={createPurchase} />
    </>
  );
}
