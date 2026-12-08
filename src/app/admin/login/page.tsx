import type { Metadata } from "next";
import { Suspense } from "react";
import { Wordmark } from "@/components/store/wordmark";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar no painel", robots: { index: false } };

async function Form({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;
  return <LoginForm next={next} disabled={!isSupabaseConfigured} />;
}

export default function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <div className="dot-grid flex min-h-screen items-center justify-center px-5">
      <div className="w-full max-w-sm rounded-xl border border-line bg-surface p-8 shadow-2xl">
        <Wordmark />
        <h1 className="mt-8 font-display text-2xl font-bold">Painel administrativo</h1>
        <p className="mt-1 text-sm text-muted">Acesso restrito. Não há cadastro público.</p>
        {!isSupabaseConfigured && (
          <p className="mt-6 rounded-md border border-amber/40 bg-amber/10 p-3 text-sm text-amber">
            O banco de dados (Supabase) ainda não foi conectado. Siga o guia de configuração do projeto.
          </p>
        )}
        <div className="mt-6">
          <Suspense fallback={<LoginForm disabled />}>
            <Form searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
