import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHead, PolicyText } from "@/components/store/page-head";
import { getStoreSettings } from "@/lib/data/catalog";

export const metadata: Metadata = { title: "Como comprar" };

const PENDING = "Esta política ainda está sendo definida. Fale com a gente no WhatsApp para combinar os detalhes.";

async function Policies() {
  const s = await getStoreSettings();
  const blocks = [
    { id: "pagamento", title: "Pagamento", text: s.payment_policy },
    { id: "envio", title: "Envio", text: s.shipping_policy },
    { id: "vendas", title: "Política de vendas", text: s.sales_policy },
  ];
  return (
    <div className="space-y-12">
      {blocks.map((b, i) => (
        <section key={b.id} id={b.id} className="scroll-mt-24 grid gap-4 border-t border-line pt-8 md:grid-cols-[220px_1fr]">
          <h2 className="font-display text-2xl font-bold"><span className="mr-3 font-mono text-sm text-amber">{String(i + 1).padStart(2, "0")}</span>{b.title}</h2>
          <PolicyText text={b.text} fallback={PENDING} />
        </section>
      ))}
    </div>
  );
}

export default function HowToBuyPage() {
  return (
    <>
      <PageHead kicker="como comprar" title="Pagamento, envio e políticas">
        A compra é feita direto pelo WhatsApp: escolha a carta no site, chame a gente e combinamos o resto.
      </PageHead>
      <div className="mx-auto max-w-5xl px-5 py-14 lg:px-8">
        <Suspense fallback={null}><Policies /></Suspense>
      </div>
    </>
  );
}
