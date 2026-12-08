import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHead, PolicyText } from "@/components/store/page-head";
import { getStoreSettings } from "@/lib/data/catalog";

export const metadata: Metadata = { title: "Sobre" };

async function About() {
  const s = await getStoreSettings();
  return (
    <PolicyText
      text={s.about_text}
      fallback={`A ${s.store_name} é uma loja independente de cartas avulsas de Pokémon TCG. Cada carta é fotografada e avaliada individualmente, e todo atendimento é feito por uma pessoa de verdade, direto no WhatsApp.`}
    />
  );
}

export default function AboutPage() {
  return (
    <>
      <PageHead kicker="sobre a loja" title="Quem cuida do fichário" />
      <div className="mx-auto max-w-3xl px-5 py-14 text-lg lg:px-8">
        <Suspense fallback={null}><About /></Suspense>
      </div>
    </>
  );
}
