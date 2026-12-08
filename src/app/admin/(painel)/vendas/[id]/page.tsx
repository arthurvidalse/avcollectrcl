import Link from "next/link";
import { AdminHeader, NextStage } from "@/components/admin/ui";

export default function Page() {
  return (
    <>
      <AdminHeader title="Detalhe da venda" action={<Link href="/admin/vendas" className="btn-outline text-sm">Voltar</Link>} />
      <NextStage title="Detalhe da venda" items={["Itens com custo, rateios e lucro por unidade", "Cancelar venda (cancel_sale, já pronta no banco)"]} />
    </>
  );
}
