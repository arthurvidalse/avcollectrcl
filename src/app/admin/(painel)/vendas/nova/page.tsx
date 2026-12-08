import Link from "next/link";
import { AdminHeader, NextStage } from "@/components/admin/ui";

export default function Page() {
  return (
    <>
      <AdminHeader title="Nova venda" action={<Link href="/admin/vendas" className="btn-outline text-sm">Voltar</Link>} />
      <NextStage title="Nova venda" items={["Cliente, escolha das unidades disponíveis, preços, desconto, taxas e frete", "Pré-visualização do lucro e botão Confirmar venda (confirm_sale, já pronta no banco)"]} />
    </>
  );
}
