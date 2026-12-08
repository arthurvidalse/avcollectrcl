import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CardTile, EmptyCard } from "@/components/store/card-tile";
import { PageHead } from "@/components/store/page-head";
import { listCatalog, listPublicSets, type CatalogFilters } from "@/lib/data/catalog";
import { CONDITIONS, LANGUAGES, LANGUAGE_LABEL, RARITIES } from "@/lib/types";

export const metadata: Metadata = { title: "Catálogo" };

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

function toFilters(sp: SP): CatalogFilters {
  const sort = one(sp.ordem);
  return {
    q: one(sp.q),
    pokemon: one(sp.pokemon),
    set: one(sp.colecao),
    rarity: one(sp.raridade),
    language: one(sp.idioma),
    condition: one(sp.condicao),
    min: one(sp.min) ? Number(one(sp.min)) : undefined,
    max: one(sp.max) ? Number(one(sp.max)) : undefined,
    sort: sort === "menor-preco" || sort === "maior-preco" ? sort : "recentes",
  };
}

const field = "w-full rounded-md border border-line bg-ink px-3 py-2.5 text-sm text-fg focus:border-amber focus:outline-none";

async function Filters({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const sets = await listPublicSets();
  const f = toFilters(sp);
  return (
    <form className="grid gap-3 rounded-lg border border-line bg-surface/50 p-4 sm:grid-cols-2 lg:grid-cols-4" role="search">
      <label className="sm:col-span-2">
        <span className="tag-mono mb-1.5 block text-muted">Busca</span>
        <input name="q" defaultValue={f.q} placeholder="Nome do Pokémon, da carta ou nº (ex.: 238/191)" className={field} />
      </label>
      <label>
        <span className="tag-mono mb-1.5 block text-muted">Pokémon</span>
        <input name="pokemon" defaultValue={f.pokemon} placeholder="ex.: Charizard" className={field} />
      </label>
      <label>
        <span className="tag-mono mb-1.5 block text-muted">Coleção</span>
        <select name="colecao" defaultValue={f.set ?? ""} className={field}>
          <option value="">Todas</option>
          {sets.map((s) => <option key={s.id} value={s.code}>{s.code} · {s.name}</option>)}
        </select>
      </label>
      <label>
        <span className="tag-mono mb-1.5 block text-muted">Raridade</span>
        <select name="raridade" defaultValue={f.rarity ?? ""} className={field}>
          <option value="">Todas</option>
          {RARITIES.map((r) => <option key={r}>{r}</option>)}
        </select>
      </label>
      <label>
        <span className="tag-mono mb-1.5 block text-muted">Idioma</span>
        <select name="idioma" defaultValue={f.language ?? ""} className={field}>
          <option value="">Todos</option>
          {LANGUAGES.map((l) => <option key={l} value={l}>{LANGUAGE_LABEL[l]}</option>)}
        </select>
      </label>
      <label>
        <span className="tag-mono mb-1.5 block text-muted">Condição</span>
        <select name="condicao" defaultValue={f.condition ?? ""} className={field}>
          <option value="">Todas</option>
          {CONDITIONS.map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label>
          <span className="tag-mono mb-1.5 block text-muted">Preço mín.</span>
          <input name="min" type="number" min="0" step="1" defaultValue={f.min} className={field} />
        </label>
        <label>
          <span className="tag-mono mb-1.5 block text-muted">Preço máx.</span>
          <input name="max" type="number" min="0" step="1" defaultValue={f.max} className={field} />
        </label>
      </div>
      <label>
        <span className="tag-mono mb-1.5 block text-muted">Ordenar</span>
        <select name="ordem" defaultValue={f.sort} className={field}>
          <option value="recentes">Mais recentes</option>
          <option value="menor-preco">Menor preço</option>
          <option value="maior-preco">Maior preço</option>
        </select>
      </label>
      <div className="flex items-end gap-3 sm:col-span-2 lg:col-span-3 lg:justify-end">
        <Link href="/catalogo" className="btn-outline text-sm">Limpar</Link>
        <button className="btn-stamp text-sm">Filtrar</button>
      </div>
    </form>
  );
}

async function Results({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const cards = await listCatalog(toFilters(sp));
  if (cards.length === 0) {
    const filtered = Object.values(sp).some(Boolean);
    return (
      <div className="flex flex-col items-center gap-6 py-16 text-center">
        <div className="w-28 -rotate-6"><EmptyCard label="vazio" /></div>
        <p className="max-w-sm text-muted">
          {filtered
            ? "Nenhuma carta com esses filtros. Tente afrouxar a busca ou chame no WhatsApp: talvez a gente consiga para você."
            : "Estoque chegando. Chame no WhatsApp para saber das novidades."}
        </p>
      </div>
    );
  }
  return (
    <>
      <p className="tag-mono mb-6 text-muted">{cards.length} {cards.length === 1 ? "carta" : "cartas"}</p>
      <div className="grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {cards.map((c, i) => <CardTile key={c.id} card={c} priority={i < 4} />)}
      </div>
    </>
  );
}

export default function CatalogPage({ searchParams }: PageProps<"/catalogo">) {
  return (
    <>
      <PageHead kicker="catálogo" title="Todas as cartas">
        Fotos reais, condição honesta. Filtre por coleção, raridade, idioma ou preço.
      </PageHead>
      <div className="mx-auto max-w-7xl px-5 py-10 lg:px-8">
        <Suspense fallback={<div className="h-52 rounded-lg border border-line bg-surface/40" />}>
          <Filters searchParams={searchParams} />
        </Suspense>
        <div className="mt-10">
          <Suspense fallback={<p className="tag-mono text-muted">Carregando cartas…</p>}>
            <Results searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </>
  );
}
