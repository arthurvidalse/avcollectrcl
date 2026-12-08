import type { Metadata } from "next";
import { Suspense } from "react";
import { WhatsAppIcon } from "@/components/store/icons";
import { PageHead } from "@/components/store/page-head";
import { getStoreSettings } from "@/lib/data/catalog";
import { whatsappLink } from "@/lib/format";
import { DEFAULT_SETTINGS } from "@/lib/types";

export const metadata: Metadata = { title: "Venda sua coleção" };

const MESSAGE = "Olá! Tenho cartas Pokémon para vender. Posso mandar as fotos?";

function SellButton({ number }: { number: string }) {
  return (
    <a href={whatsappLink(number, MESSAGE)} target="_blank" rel="noopener noreferrer" className="btn-stamp">
      <WhatsAppIcon className="h-[18px] w-[18px]" /> Mandar fotos no WhatsApp
    </a>
  );
}

async function DynamicButton() {
  const s = await getStoreSettings();
  return <SellButton number={s.whatsapp_number} />;
}

export default function SellPage() {
  const steps = [
    ["Fotografe", "Frente das cartas, com boa luz. Para lotes grandes, uma foto geral e outra das cartas mais fortes."],
    ["Mande no WhatsApp", "Diga a quantidade aproximada, idioma e se são avulsas, coleção ou lote de repetidas."],
    ["Receba a proposta", "Avaliamos com base no mercado brasileiro e na condição real. Fechou? Combinamos pagamento e entrega."],
  ];
  return (
    <>
      <PageHead kicker="compramos cartas" title="Tem cartas paradas? A gente compra.">
        Avulsas, coleções inteiras, binders e lotes de repetidas. Proposta clara, pagamento combinado e sem enrolação.
      </PageHead>
      <div className="mx-auto max-w-5xl px-5 py-14 lg:px-8">
        <ol className="grid gap-5 md:grid-cols-3">
          {steps.map(([t, d], i) => (
            <li key={t} className="rounded-lg border border-line bg-surface/50 p-6">
              <span className="font-mono text-4xl font-bold text-amber">{String(i + 1).padStart(2, "0")}</span>
              <h2 className="mt-4 font-display text-xl font-bold">{t}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{d}</p>
            </li>
          ))}
        </ol>
        <div className="mt-10">
          <Suspense fallback={<SellButton number={DEFAULT_SETTINGS.whatsapp_number} />}>
            <DynamicButton />
          </Suspense>
        </div>
      </div>
    </>
  );
}
