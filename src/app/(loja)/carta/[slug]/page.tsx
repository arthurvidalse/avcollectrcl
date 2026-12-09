import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ConditionBadge, StatusBadge } from "@/components/store/badges";
import { CardGallery } from "@/components/store/card-gallery";
import { ArrowIcon, WhatsAppIcon } from "@/components/store/icons";
import { getCardBySlug, getStoreSettings } from "@/lib/data/catalog";
import { formatBRL, whatsappLink } from "@/lib/format";
import { photoUrl } from "@/lib/supabase/env";
import { CONDITION_INFO, LANGUAGE_LABEL } from "@/lib/types";

async function CardDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [card, settings] = await Promise.all([getCardBySlug(slug), getStoreSettings()]);
  if (!card) notFound();

  const message = [
    "Olá! Quero essa carta:",
    `${card.card_name}${card.variant ? ` (${card.variant})` : ""}`,
    `Coleção: ${card.set_name ?? "—"}${card.set_code ? ` (${card.set_code})` : ""}`,
    `Número: ${card.card_number}`,
    `Condição: ${card.condition} · Idioma: ${card.language}`,
    `Preço: ${formatBRL(card.sale_price)}`,
  ].join("\n");

  const rows: [string, string][] = [
    ["Pokémon", card.pokemon_name ?? "—"],
    ["Coleção", card.set_name ? `${card.set_name}${card.set_code ? ` · ${card.set_code}` : ""}` : "—"],
    ["Número", card.card_number],
    ["Raridade", card.rarity],
    ["Idioma", LANGUAGE_LABEL[card.language]],
    ["Condição", `${card.condition} · ${CONDITION_INFO[card.condition].label}`],
  ];
  if (card.variant) rows.splice(3, 0, ["Variante", card.variant]);

  return (
    <div className="mx-auto grid max-w-7xl gap-12 px-5 py-12 lg:grid-cols-2 lg:px-8 lg:py-16">
      <CardGallery urls={card.photos.map(photoUrl)} alt={`${card.card_name} ${card.card_number}`} />
      <div>
        <Link href="/catalogo" className="tag-mono inline-flex items-center gap-2 text-muted hover:text-amber">
          <ArrowIcon className="h-3.5 w-3.5 rotate-180" /> catálogo
        </Link>
        <p className="tag-mono mt-6 text-muted">{[card.set_code, card.card_number, card.condition, card.language].filter(Boolean).join(" · ")}</p>
        <h1 className="mt-2 font-display text-4xl font-extrabold leading-tight sm:text-5xl">{card.card_name}</h1>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <span className="font-mono text-3xl font-bold text-vermilion">{formatBRL(card.sale_price)}</span>
          <StatusBadge status={card.public_status} />
          {card.public_status === "disponivel" && (
            <span className="tag-mono text-muted">{card.qty_available} {card.qty_available === 1 ? "unidade" : "unidades"}</span>
          )}
        </div>
        {card.public_status === "disponivel" ? (
          <a href={whatsappLink(settings.whatsapp_number, message)} target="_blank" rel="noopener noreferrer" className="btn-stamp mt-8">
            <WhatsAppIcon className="h-[18px] w-[18px] text-paper-ink" /> Quero essa carta
          </a>
        ) : (
          <a href={whatsappLink(settings.whatsapp_number, `Olá! Vi a carta ${card.card_name} (${card.card_number}) no site. Vai ter outra?`)} target="_blank" rel="noopener noreferrer" className="btn-outline mt-8">
            <WhatsAppIcon className="h-[18px] w-[18px] text-[#25D366]" /> Avise-me se chegar outra
          </a>
        )}
        <dl className="mt-10 divide-y divide-line border-y border-line">
          {rows.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[120px_1fr] gap-4 py-3.5">
              <dt className="tag-mono pt-0.5 text-muted">{k}</dt>
              <dd className="font-medium">{k === "Condição" ? <span className="inline-flex items-center gap-2"><ConditionBadge condition={card.condition} />{CONDITION_INFO[card.condition].label}</span> : v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm text-muted">{CONDITION_INFO[card.condition].desc}</p>
        {card.public_description && <p className="mt-8 whitespace-pre-line leading-relaxed">{card.public_description}</p>}
      </div>
    </div>
  );
}

export async function generateMetadata({ params }: PageProps<"/carta/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const card = await getCardBySlug(slug);
  if (!card) return { title: "Carta não encontrada" };
  const name = card.card_name + (card.variant ? ` (${card.variant})` : "");
  const status = card.public_status === "disponivel" ? "Disponível" : card.public_status === "reservado" ? "Reservada" : "Vendida";
  const title = `${name} · ${formatBRL(card.sale_price)}`;
  const description = [
    [card.set_name, card.card_number].filter(Boolean).join(" · "),
    `${card.condition} (${CONDITION_INFO[card.condition].label}) · ${LANGUAGE_LABEL[card.language]}`,
    `${status}. Foto real da carta.`,
  ].join(" — ");
  return {
    title,
    description,
    alternates: { canonical: `/carta/${card.slug}` },
    openGraph: { title, description, url: `/carta/${card.slug}`, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default function CardPage({ params }: PageProps<"/carta/[slug]">) {
  return (
    <Suspense fallback={<div className="mx-auto h-[70vh] max-w-7xl px-5 py-16 lg:px-8"><p className="tag-mono text-muted">Carregando carta…</p></div>}>
      <CardDetail params={params} />
    </Suspense>
  );
}
