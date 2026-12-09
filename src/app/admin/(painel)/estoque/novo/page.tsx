import Link from "next/link";
import { ActionForm } from "@/components/admin/action-form";
import { CardFields } from "@/components/admin/card-fields";
import { AdminHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { listSets } from "@/lib/admin/lookups";
import { todayBR } from "@/lib/admin/reports";
import { OwnedStockFields } from "@/components/admin/owned-stock-fields";
import { createCard } from "../actions";

export default async function NewCardPage() {
  const db = await requireAdmin();
  const sets = await listSets(db);
  return (
    <>
      <AdminHeader title="Novo anúncio" desc="O anúncio é a carta à venda. Se a carta já é sua, informe a quantidade abaixo; se for comprar, as unidades entram pela compra." action={<Link href="/admin/estoque" className="btn-outline text-sm">Voltar</Link>} />
      {sets.length === 0 && (
        <p className="mb-6 text-sm text-muted">Dica: cadastre as coleções em <Link href="/admin/cadastros?aba=colecoes" className="text-amber underline">Cadastros → Coleções</Link> para aparecerem aqui.</p>
      )}
      <ActionForm action={createCard} submitLabel="Criar anúncio" className="max-w-5xl">
        <CardFields sets={sets} />
        <div className="mt-6"><OwnedStockFields today={todayBR()} /></div>
      </ActionForm>
      <p className="mt-4 text-xs text-muted">As fotos são adicionadas logo depois de criar o anúncio.</p>
    </>
  );
}
