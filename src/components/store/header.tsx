"use client";

import Link from "next/link";
import { useState } from "react";
import { CloseIcon, MenuIcon, SearchIcon } from "./icons";
import { Wordmark } from "./wordmark";

const LINKS = [
  { href: "/catalogo", label: "Catálogo" },
  { href: "/venda-sua-colecao", label: "Venda sua coleção" },
  { href: "/como-comprar", label: "Como comprar" },
  { href: "/sobre", label: "Sobre" },
];

export function StoreHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-ink/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-5 lg:px-8">
        <Wordmark />
        <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="Principal">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-md px-3 py-2 text-sm font-semibold text-muted transition-colors hover:text-fg">
              {l.label}
            </Link>
          ))}
        </nav>
        <form action="/catalogo" className="ml-auto hidden md:block" role="search">
          <label className="group flex items-center gap-2 rounded-md border border-line bg-surface/60 px-3 py-2 focus-within:border-amber">
            <SearchIcon className="h-4 w-4 text-muted group-focus-within:text-amber" />
            <span className="sr-only">Buscar carta</span>
            <input
              name="q"
              placeholder="Buscar carta ou nº"
              className="w-44 bg-transparent font-mono text-xs text-fg placeholder:text-muted/70 focus:outline-none"
            />
          </label>
        </form>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="ml-auto rounded-md p-2 text-fg lg:hidden md:ml-0"
          aria-label="Abrir menu"
          aria-expanded={open}
        >
          <MenuIcon className="h-6 w-6" />
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <button className="absolute inset-0 bg-ink-deep/80" aria-label="Fechar menu" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-0 flex h-full w-[82%] max-w-sm flex-col border-l border-line bg-surface p-6">
            <div className="flex items-center justify-between">
              <Wordmark />
              <button onClick={() => setOpen(false)} className="rounded-md p-2" aria-label="Fechar menu">
                <CloseIcon className="h-6 w-6" />
              </button>
            </div>
            <form action="/catalogo" className="mt-8" role="search" onSubmit={() => setOpen(false)}>
              <label className="flex items-center gap-2 rounded-md border border-line bg-ink px-3 py-3">
                <SearchIcon className="h-4 w-4 text-muted" />
                <span className="sr-only">Buscar carta</span>
                <input name="q" placeholder="Buscar carta ou nº" className="w-full bg-transparent font-mono text-sm focus:outline-none" />
              </label>
            </form>
            <nav className="mt-6 flex flex-col" aria-label="Menu">
              {LINKS.map((l, i) => (
                <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="flex items-baseline gap-4 border-b border-line/60 py-4">
                  <span className="font-mono text-xs text-amber">{String(i + 1).padStart(2, "0")}</span>
                  <span className="font-display text-2xl font-bold">{l.label}</span>
                </Link>
              ))}
            </nav>
          </div>
        </div>
      )}
    </header>
  );
}
