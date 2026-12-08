import Link from "next/link";
import { AdminHeader, NextStage } from "@/components/admin/ui";

export default function Page() {
  return (
    <>
      <AdminHeader title="Nova compra" action={<Link href="/admin/compras" className="btn-outline text-sm">Voltar</Link>} />
      <NextStage title="Nova compra" items={["Cabeçalho (fornecedor, data, desconto, frete, outros custos, forma de pagamento)", "Itens, com criação de anúncio a partir do item", "Pré-visualização do rateio e botão Confirmar compra (função confirm_purchase, já pronta no banco)"]} />
    </>
  );
}
