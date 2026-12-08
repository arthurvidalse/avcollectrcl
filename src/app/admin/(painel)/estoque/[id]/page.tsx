import Link from "next/link";
import { AdminHeader, NextStage } from "@/components/admin/ui";

export default function Page() {
  return (
    <>
      <AdminHeader title="Detalhe do anúncio" action={<Link href="/admin/estoque" className="btn-outline text-sm">Voltar</Link>} />
      <NextStage title="Detalhe do anúncio" items={["Edição do anúncio e das fotos", "Lista das unidades físicas com custo, origem e data", "Reservar/liberar unidade para um cliente"]} />
    </>
  );
}
