"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { CloseIcon, MenuIcon } from "@/components/store/icons";
import { Wordmark } from "@/components/store/wordmark";

const NAV = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/estoque", label: "Estoque" },
  { href: "/admin/compras", label: "Compras" },
  { href: "/admin/vendas", label: "Vendas" },
  { href: "/admin/financeiro", label: "Financeiro" },
  { href: "/admin/cadastros", label: "Cadastros" },
  { href: "/admin/calculadora", label: "Calculadora" },
  { href: "/admin/relatorios", label: "Relatórios" },
  { href: "/admin/configuracoes", label: "Configurações" },
];

export function AdminSidebar({ footer }: { footer: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const nav = (
    <nav className="flex flex-col gap-0.5" aria-label="Painel">
      {NAV.map((n) => {
        const active = n.href === "/admin" ? pathname === "/admin" : pathname.startsWith(n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            onClick={() => setOpen(false)}
            className={`rounded-md px-3 py-2 text-sm font-semibold transition-colors ${
              active ? "bg-amber text-paper-ink" : "text-muted hover:bg-surface-2 hover:text-fg"
            }`}
          >
            {n.label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <>
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-ink px-4 lg:hidden">
        <Wordmark />
        <button onClick={() => setOpen(true)} aria-label="Abrir menu" className="p-2"><MenuIcon className="h-6 w-6" /></button>
      </div>
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-ink-deep p-4 lg:flex">
        <Wordmark />
        <p className="tag-mono mb-6 mt-2 text-[10px] text-muted">painel</p>
        {nav}
        <div className="mt-auto">{footer}</div>
      </aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button className="absolute inset-0 bg-ink-deep/80" onClick={() => setOpen(false)} aria-label="Fechar menu" />
          <aside className="absolute left-0 top-0 flex h-full w-64 flex-col bg-ink-deep p-4">
            <div className="mb-6 flex items-center justify-between">
              <Wordmark />
              <button onClick={() => setOpen(false)} aria-label="Fechar menu"><CloseIcon className="h-6 w-6" /></button>
            </div>
            {nav}
            <div className="mt-auto">{footer}</div>
          </aside>
        </div>
      )}
    </>
  );
}
