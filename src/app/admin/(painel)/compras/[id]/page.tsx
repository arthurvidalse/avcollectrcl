import Link from "next/link";
import { AdminHeader, NextStage } from "@/components/admin/ui";

export default function Page() {
  return (
    <>
      <AdminHeader title="Detalhe da compra" action={<Link href="/admin/compras" className="btn-outline text-sm">Voltar</Link>} />
      <NextStage title="Detalhe da compra" items={["Itens, unidades geradas e custos rateados", "Cancelar compra (cancel_purchase, já pronta no banco)"]} />
    </>
  );
}
