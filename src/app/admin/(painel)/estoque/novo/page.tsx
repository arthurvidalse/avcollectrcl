import Link from "next/link";
import { AdminHeader, NextStage } from "@/components/admin/ui";

export default function Page() {
  return (
    <>
      <AdminHeader title="Novo anúncio" action={<Link href="/admin/estoque" className="btn-outline text-sm">Voltar</Link>} />
      <NextStage title="Novo anúncio" items={["Formulário do anúncio com upload de várias fotos (compressão até ~1600px)", "Preço mínimo e observações internas (ficam em card_private, nunca públicos)", "Publicar, despublicar e destacar"]} />
    </>
  );
}
