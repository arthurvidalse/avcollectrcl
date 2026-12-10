import Link from "next/link";
import { Suspense } from "react";
import { BulkLookup } from "@/components/store/bulk-lookup";
import { Bolt, LogoHero } from "@/components/store/logo-hero";
import { ConditionBadge } from "@/components/store/badges";
import { CardTile, EmptyCard } from "@/components/store/card-tile";
import { ArrowIcon, Spark, WhatsAppIcon } from "@/components/store/icons";
import { getStoreSettings, listCatalog, listPublicSets } from "@/lib/data/catalog";
import { whatsappLink } from "@/lib/format";
import { CONDITIONS, CONDITION_INFO, DEFAULT_SETTINGS, type CatalogCard } from "@/lib/types";

/* ----------------------------------------------------------------------
   Home — "fichário de colecionador à noite"
   Tudo que depende do banco entra por <Suspense>; o fallback é o próprio
   estado vazio, então a página nunca mostra carta inventada.
   ---------------------------------------------------------------------- */

const RARITY_TABS = [
  { rarity: "Special Illustration Rare", abbr: "SIR" },
  { rarity: "Illustration Rare", abbr: "IR" },
  { rarity: "Hyper Rare", abbr: "HR" },
  { rarity: "Ultra Rare", abbr: "UR" },
  { rarity: "Double Rare", abbr: "RR" },
  { rarity: "ACE SPEC", abbr: "ACE" },
  { rarity: "Promo", abbr: "PR" },
  { rarity: "Rare", abbr: "R" },
];

const TRUST = ["Fotos reais de cada carta", "Condição avaliada carta a carta", "Envio protegido", "Atendimento direto"];

const FAQ = [
  {
    q: "Quais formas de pagamento vocês aceitam?",
    a: "Combinamos tudo pelo WhatsApp. Pix é o caminho mais rápido; outras formas podem ser combinadas no atendimento. Os detalhes atualizados ficam em Como comprar.",
  },
  {
    q: "Como as cartas são enviadas?",
    a: "Cada carta vai protegida em sleeve e toploader, dentro de embalagem rígida. Prazo e valor do frete são informados antes do pagamento.",
  },
  {
    q: "As cartas são originais?",
    a: "Sim. Só vendemos cartas originais, conferidas uma a uma. As fotos do anúncio são da própria carta que você vai receber.",
  },
  {
    q: "Posso reservar uma carta?",
    a: "Pode. Chame no WhatsApp e combinamos um prazo curto de reserva. Enquanto reservada, ela aparece como Reservado no site.",
  },
];

function SectionHead({ index, title, kicker, action }: { index: string; title: string; kicker?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="tag-mono mb-3 flex items-center gap-3 text-muted">
          <span className="text-amber">{index}</span>
          <span className="h-px w-8 bg-line" />
          {kicker}
        </p>
        <h2 className="font-display text-3xl font-extrabold sm:text-4xl">{title}</h2>
      </div>
      {action}
    </div>
  );
}

/* ---------- Hero ---------- */

async function HeroWhatsApp({ variant }: { variant: "primary" | "outline" }) {
  const s = await getStoreSettings();
  return <WhatsAppButton number={s.whatsapp_number} variant={variant} />;
}

function WhatsAppButton({ number, variant, message, label = "Falar no WhatsApp" }: { number: string; variant: "primary" | "outline"; message?: string; label?: string }) {
  return (
    <a
      href={whatsappLink(number, message ?? "Olá! Vim pelo site da AV Collectr.")}
      target="_blank"
      rel="noopener noreferrer"
      className={variant === "primary" ? "btn-stamp" : "btn-outline"}
    >
      <WhatsAppIcon className="h-[18px] w-[18px] text-[#25D366]" />
      {label}
    </a>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-line/60">
      {/* Fundo: azul da noite + raios e retícula da logo, sem cor chapada */}
      <div className="absolute inset-0 bg-[radial-gradient(900px_520px_at_78%_42%,rgb(255_122_26/0.22),transparent_65%),radial-gradient(700px_500px_at_10%_0%,rgb(47_107_255/0.25),transparent_60%)]" aria-hidden />
      <div className="sunburst absolute inset-0 [--bx:76%] [--by:45%] [--ray:0.07] [mask-image:radial-gradient(ellipse_at_76%_45%,black_10%,transparent_70%)]" aria-hidden />
      <div className="halftone absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_at_90%_90%,black,transparent_55%)]" aria-hidden />
      <div className="relative mx-auto grid max-w-7xl items-center gap-8 px-5 pb-20 pt-10 lg:grid-cols-[1.08fr_1fr] lg:gap-10 lg:px-8 lg:pb-28 lg:pt-20">
        <div className="order-2 lg:order-1">
          <p className="tag-mono mb-7 inline-flex items-center gap-2 rounded-[3px] border border-line bg-surface/70 px-2.5 py-1.5 text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-ok" />
            Cartas avulsas · Pokémon TCG<span className="hidden sm:inline"> · loja independente</span>
          </p>
          <h1 className="font-display text-[clamp(2.7rem,6.4vw,5.3rem)] font-extrabold leading-[0.95]">
            Cartas avulsas com{" "}
            <span className="relative whitespace-nowrap">
              <span className="relative z-10">condição</span>
              <svg className="absolute -bottom-1 left-0 z-0 h-[0.38em] w-full text-flame" viewBox="0 0 200 20" preserveAspectRatio="none" aria-hidden>
                <path d="M2 14 C 40 4, 90 18, 198 7" stroke="currentColor" strokeWidth="7" fill="none" strokeLinecap="round" />
              </svg>
            </span>{" "}
            de verdade<span className="text-sun">.</span>
          </h1>
          <p className="mt-7 max-w-xl text-lg leading-relaxed text-muted">
            Cada anúncio mostra a foto da carta que vai para a sua mão, com a condição avaliada sem maquiagem. Escolheu?
            É só chamar no WhatsApp e falar direto com quem cuida do estoque.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <Link href="/catalogo" className="btn-stamp">
              Ver catálogo <ArrowIcon className="h-4 w-4" />
            </Link>
            <Suspense fallback={<WhatsAppButton number={DEFAULT_SETTINGS.whatsapp_number} variant="outline" />}>
              <HeroWhatsApp variant="outline" />
            </Suspense>
          </div>
          <dl className="mt-12 grid max-w-md grid-cols-3 gap-px overflow-hidden rounded-md border border-line bg-line">
            {[
              ["Foto", "real"],
              ["Condição", "NM → DMG"],
              ["Atendimento", "humano"],
            ].map(([k, v]) => (
              <div key={k} className="bg-ink px-3 py-3">
                <dt className="tag-mono text-[10px] text-muted">{k}</dt>
                <dd className="mt-1 font-display text-base font-bold">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="order-1 lg:order-2">
          <LogoHero />
        </div>
      </div>
    </section>
  );
}

/* ---------- Faixa de confiança ---------- */

function TrustStrip() {
  const items = [...TRUST, ...TRUST, ...TRUST, ...TRUST];
  return (
    <div className="overflow-hidden border-b border-line/60 bg-ink-deep py-4" aria-label={TRUST.join(", ")}>
      <div className="marquee flex w-max items-center gap-8" aria-hidden>
        {items.map((t, i) => (
          <span key={i} className="tag-mono flex items-center gap-8 text-muted">
            {t}
            <Spark className={`h-2.5 w-2.5 ${["text-sun", "text-flame", "text-azure", "text-holo-1"][i % 4]}`} />
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------- Em destaque ---------- */

function EmptyShelf({ count, message }: { count: number; message: string }) {
  return (
    <div className="relative">
      <div className="grid grid-cols-2 gap-5 sm:grid-cols-4 lg:grid-cols-5">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className={i >= 2 ? "hidden sm:block" : ""} style={{ opacity: 1 - i * 0.12 }}>
            <EmptyCard label={`nº ${String(i + 1).padStart(3, "0")}`} />
            <div className="mt-3 space-y-2">
              <div className="h-2.5 w-2/3 rounded-sm bg-surface" />
              <div className="h-3.5 w-1/3 rounded-sm bg-surface" />
            </div>
          </div>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-0 grid place-items-center">
        <p className="pointer-events-auto max-w-xs rounded-md border border-line bg-ink/90 px-5 py-4 text-center text-sm leading-relaxed text-fg shadow-xl backdrop-blur">
          {message}
        </p>
      </div>
    </div>
  );
}

/** Sem destaques marcados, a seção inteira some (o estado vazio fica em "Chegaram agora"). */
async function FeaturedSection() {
  const cards = await listCatalog({ featured: true, limit: 12 });
  if (cards.length === 0) return null;
  return (
    <section className="mx-auto max-w-7xl px-5 pt-20 lg:px-8">
      <SectionHead index="★" kicker="escolhidas a dedo" title="Em destaque" />
      <FeaturedRow cards={cards} />
    </section>
  );
}

function FeaturedRow({ cards }: { cards: CatalogCard[] }) {
  return (
    <div className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-4 lg:-mx-8 lg:px-8">
      {cards.map((c, i) => (
        <div key={c.id} className="w-[44%] shrink-0 snap-start sm:w-[30%] lg:w-[18.5%]">
          <CardTile card={c} priority={i < 2} />
        </div>
      ))}
    </div>
  );
}

/* ---------- Chegaram agora ---------- */

async function RecentGrid() {
  const cards: CatalogCard[] = await listCatalog({ limit: 8 });
  if (cards.length === 0) {
    return <EmptyShelf count={5} message="Estoque chegando. Chame no WhatsApp para saber das novidades." />;
  }
  return (
    <div className="grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
      {cards.map((c) => (
        <CardTile key={c.id} card={c} />
      ))}
    </div>
  );
}

/* ---------- Consulta de bulk ---------- */

async function BulkLookupLive() {
  const s = await getStoreSettings();
  return <BulkLookup number={s.whatsapp_number} />;
}

function BulkSection() {
  return (
    <section className="mx-auto max-w-7xl px-5 pt-20 lg:px-8">
      <div className="panel-burst relative overflow-hidden rounded-2xl border-2 border-[#0b0e1c] shadow-[10px_10px_0_0_var(--color-azure)]">
        <div className="sunburst absolute inset-0 [--bx:12%] [--by:20%] [--ray:0.22]" aria-hidden />
        <div className="halftone absolute inset-0 opacity-60 [mask-image:linear-gradient(to_left,black,transparent_70%)]" aria-hidden />
        <div className="relative grid items-center gap-10 px-6 py-12 sm:px-10 lg:grid-cols-[1fr_1.05fr]">
          <div className="text-paper-ink">
            <p className="tag-mono mb-4 inline-flex items-center gap-2 rounded-[3px] bg-[#0b0e1c] px-2.5 py-1.5 text-sun">
              <Bolt className="h-3.5 w-3.5 text-sun" /> bulk · comuns · reverse · foil
            </p>
            <h2 className="font-display text-4xl font-extrabold leading-[1.02] sm:text-5xl">
              Completando uma coleção? Pergunta que eu procuro.
            </h2>
            <p className="mt-5 max-w-lg text-lg font-medium leading-relaxed text-paper-ink/85">
              Nem toda carta está no catálogo: tenho uma pilha de comuns, incomuns, reverse foil e foil de várias coleções.
              Diga a coleção e o que falta, que eu confiro e te respondo no WhatsApp.
            </p>
          </div>
          <Suspense fallback={<BulkLookup number={DEFAULT_SETTINGS.whatsapp_number} />}>
            <BulkLookupLive />
          </Suspense>
        </div>
      </div>
    </section>
  );
}

/* ---------- Navegue por ---------- */

async function SetChips() {
  const sets = await listPublicSets();
  if (sets.length === 0) return null;
  return (
    <div className="mt-10">
      <p className="tag-mono mb-4 text-muted">Por coleção</p>
      <div className="flex flex-wrap gap-2.5">
        {sets.map((s) => (
          <Link
            key={s.id}
            href={`/catalogo?colecao=${encodeURIComponent(s.code)}`}
            className="group flex items-center gap-3 rounded-md border border-line bg-surface/50 px-4 py-2.5 transition-colors hover:border-amber"
          >
            <span className="font-mono text-xs font-bold text-amber">{s.code}</span>
            <span className="text-sm font-semibold">{s.name}</span>
            <span className="font-mono text-[11px] text-muted">{s.card_count}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function BrowseBy() {
  return (
    <section className="mx-auto max-w-7xl px-5 py-20 lg:px-8">
      <SectionHead index="02" kicker="índice do fichário" title="Navegue por raridade" />
      <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-4">
        {RARITY_TABS.map((r, i) => (
          <Link key={r.rarity} href={`/catalogo?raridade=${encodeURIComponent(r.rarity)}`} className="group relative block pt-5">
            {/* aba de divisória de fichário */}
            <span
              className="absolute top-0 h-6 w-16 rounded-t-md border border-b-0 border-line bg-surface-2 transition-colors group-hover:bg-amber"
              style={{ left: `${12 + (i % 4) * 14}%` }}
              aria-hidden
            >
              <span className="block pt-1 text-center font-mono text-[10px] font-bold text-muted group-hover:text-paper-ink">{r.abbr}</span>
            </span>
            <span className="relative block rounded-md rounded-tl-md border border-line bg-surface px-4 pb-5 pt-6 transition-transform duration-200 group-hover:-translate-y-1">
              <span className="block font-display text-lg font-bold leading-tight sm:text-xl">{r.rarity}</span>
              <span className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-muted group-hover:text-amber">
                Ver cartas <ArrowIcon className="h-3.5 w-3.5" />
              </span>
            </span>
          </Link>
        ))}
      </div>
      <Suspense fallback={null}>
        <SetChips />
      </Suspense>
    </section>
  );
}

/* ---------- Como comprar (papel) ---------- */

function HowToBuy() {
  const steps = [
    ["01", "Escolha a carta", "Navegue pelo catálogo, veja as fotos reais e a condição de cada cópia."],
    ["02", "Chame no WhatsApp", "Clique em “Quero essa carta”: a mensagem já vai pronta com coleção, número e condição."],
    ["03", "Pague e receba", "Confirmamos disponibilidade e frete, você paga e a carta sai protegida."],
  ];
  return (
    <section className="relative bg-paper text-paper-ink">
      <div className="perforated absolute -top-[6px] left-0 right-0 h-3 [background-image:radial-gradient(circle,var(--color-ink)_4px,transparent_4.5px)]" aria-hidden />
      <div className="mx-auto max-w-7xl px-5 py-20 lg:px-8">
        <p className="tag-mono mb-3 flex items-center gap-3 text-paper-ink/60">
          <span className="text-vermilion">03</span>
          <span className="h-px w-8 bg-paper-ink/25" />
          sem carrinho, sem cadastro
        </p>
        <h2 className="font-display text-3xl font-extrabold sm:text-4xl">Como comprar</h2>
        <ol className="mt-12 grid gap-px overflow-hidden rounded-md border border-paper-ink/15 bg-paper-ink/15 md:grid-cols-3">
          {steps.map(([n, t, d]) => (
            <li key={n} className="relative bg-paper p-7">
              <span className="font-mono text-6xl font-bold leading-none text-paper-ink/90">{n}</span>
              <h3 className="mt-6 font-display text-xl font-bold">{t}</h3>
              <p className="mt-2 leading-relaxed text-paper-ink/70">{d}</p>
              <span className="tag-mono absolute right-5 top-6 rotate-3 rounded-[3px] border border-vermilion/60 px-1.5 py-0.5 text-[9px] text-vermilion">
                passo {n}
              </span>
            </li>
          ))}
        </ol>
        <Link href="/como-comprar" className="mt-8 inline-flex items-center gap-2 font-semibold underline decoration-vermilion decoration-2 underline-offset-4">
          Pagamento, envio e políticas <ArrowIcon className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}

/* ---------- Guia de condição ---------- */

function ConditionGuide() {
  return (
    <section className="mx-auto max-w-7xl px-5 py-20 lg:px-8">
      <SectionHead index="04" kicker="sem maquiagem" title="Guia de condição" />
      <div className="overflow-hidden rounded-md border border-line">
        {CONDITIONS.map((c, i) => (
          <div key={c} className={`grid grid-cols-[72px_1fr] items-center gap-4 px-4 py-5 sm:grid-cols-[96px_220px_1fr] sm:px-6 ${i % 2 ? "bg-surface/40" : ""}`}>
            <ConditionBadge condition={c} className="justify-self-start px-2.5 py-1 text-[13px]" />
            <span className="font-display text-lg font-bold">{CONDITION_INFO[c].label}</span>
            <p className="col-span-2 text-sm leading-relaxed text-muted sm:col-span-1">{CONDITION_INFO[c].desc}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------- Venda sua coleção ---------- */

function SellBlock() {
  return (
    <section className="mx-auto max-w-7xl px-5 pb-20 lg:px-8">
      <div className="relative overflow-hidden rounded-xl border border-vermilion/40 bg-[linear-gradient(120deg,#2a1414,#181c2e_55%)] px-6 py-14 sm:px-12">
        <div className="pointer-events-none absolute -right-6 top-1/2 hidden -translate-y-1/2 sm:block" aria-hidden>
          <div className="relative h-64 w-72">
            {[-16, -6, 5].map((r, i) => (
              <div key={r} className="absolute right-6 top-0 w-40" style={{ transform: `rotate(${r}deg) translateX(${-i * 34}px)` }}>
                <EmptyCard className="shadow-2xl" />
              </div>
            ))}
          </div>
        </div>
        <p className="tag-mono mb-4 text-vermilion">05 · compramos coleções</p>
        <h2 className="max-w-xl font-display text-4xl font-extrabold leading-[1.02] sm:text-5xl">
          Tem cartas paradas? <span className="text-amber">A gente compra.</span>
        </h2>
        <p className="mt-5 max-w-lg leading-relaxed text-muted">
          Avulsas, coleções inteiras ou aquele lote de repetidas. Mande fotos pelo WhatsApp e receba uma proposta justa,
          sem enrolação.
        </p>
        <Link href="/venda-sua-colecao" className="btn-stamp mt-8">
          Quero vender minhas cartas <ArrowIcon className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}

/* ---------- FAQ ---------- */

function Faq() {
  return (
    <section className="mx-auto grid max-w-7xl gap-10 px-5 pb-24 lg:grid-cols-[1fr_1.6fr] lg:px-8">
      <div>
        <p className="tag-mono mb-3 flex items-center gap-3 text-muted">
          <span className="text-amber">06</span>
          <span className="h-px w-8 bg-line" />
          dúvidas
        </p>
        <h2 className="font-display text-3xl font-extrabold sm:text-4xl">Perguntas frequentes</h2>
      </div>
      <div className="divide-y divide-line border-y border-line">
        {FAQ.map((f) => (
          <details key={f.q} className="group py-5">
            <summary className="flex cursor-pointer items-center justify-between gap-6 font-display text-lg font-bold">
              {f.q}
              <span className="faq-plus grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line text-amber transition-transform duration-200">+</span>
            </summary>
            <p className="mt-3 max-w-2xl leading-relaxed text-muted">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <>
      <Hero />
      <TrustStrip />
      <Suspense fallback={null}>
        <FeaturedSection />
      </Suspense>
      <section className="mx-auto max-w-7xl px-5 pt-20 lg:px-8">
        <SectionHead
          index="01"
          kicker="recém-chegadas"
          title="Chegaram agora"
          action={
            <Link href="/catalogo" className="btn-outline text-sm">
              Ver catálogo completo <ArrowIcon className="h-4 w-4" />
            </Link>
          }
        />
        <Suspense fallback={<EmptyShelf count={5} message="Carregando…" />}>
          <RecentGrid />
        </Suspense>
      </section>
      <BulkSection />
      <BrowseBy />
      <HowToBuy />
      <ConditionGuide />
      <SellBlock />
      <Faq />
    </>
  );
}
