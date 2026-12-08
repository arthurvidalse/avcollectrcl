import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AdminSidebar } from "@/components/admin/sidebar";
import { getAdminContext } from "@/lib/admin/auth";
import { signOut } from "../actions";

export const metadata: Metadata = { title: "Painel", robots: { index: false } };

async function Gate({ children }: { children: React.ReactNode }) {
  const ctx = await getAdminContext();
  if (ctx.state === "unconfigured" || ctx.state === "anonymous") redirect("/admin/login");
  if (ctx.state === "forbidden") {
    return (
      <div className="max-w-lg rounded-lg border border-vermilion/50 bg-vermilion/10 p-6">
        <p className="font-display text-xl font-bold">Sem permissão</p>
        <p className="mt-2 text-sm text-muted">
          Você entrou como {ctx.email}, mas esta conta não é administradora. Peça para adicioná-la em user_roles.
        </p>
      </div>
    );
  }
  return <>{children}</>;
}

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="min-h-screen lg:flex">
      <Suspense fallback={<aside className="hidden h-screen w-60 shrink-0 border-r border-line bg-ink-deep lg:block" />}>
      <AdminSidebar
        footer={
          <div className="space-y-2 border-t border-line pt-4">
            <Link href="/" className="block text-xs text-muted hover:text-fg">Ver loja ↗</Link>
            <form action={signOut}>
              <button className="text-xs text-muted hover:text-vermilion">Sair</button>
            </form>
          </div>
        }
      />
      </Suspense>
      <main className="min-w-0 flex-1 px-5 py-8 lg:px-10">
        <Suspense fallback={<p className="tag-mono text-muted">Carregando…</p>}>
          <Gate>{children}</Gate>
        </Suspense>
      </main>
    </div>
  );
}
