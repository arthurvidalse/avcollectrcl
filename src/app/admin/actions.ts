"use server";

import { redirect } from "next/navigation";
import { getServerClient } from "@/lib/supabase/server";

export async function signIn(_: { error?: string } | undefined, formData: FormData) {
  const db = await getServerClient();
  if (!db) return { error: "O Supabase ainda não foi configurado." };
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Informe e-mail e senha." };
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) return { error: explainAuthError(error) };
  const next = String(formData.get("next") ?? "");
  redirect(next.startsWith("/admin") && next !== "/admin/login" ? next : "/admin");
}

export async function signOut() {
  const db = await getServerClient();
  await db?.auth.signOut();
  redirect("/admin/login");
}

/** Traduz o erro do Supabase em algo acionável (sem expor dados sensíveis). */
function explainAuthError(error: { message?: string; code?: string; status?: number }) {
  const msg = (error.message ?? "").toLowerCase();
  const code = error.code ?? "";
  if (code === "email_not_confirmed" || msg.includes("not confirmed")) {
    return "Este e-mail ainda não foi confirmado. No Supabase, em Authentication → Users, apague o usuário e crie de novo marcando “Auto Confirm User”.";
  }
  if (code === "invalid_credentials" || msg.includes("invalid login credentials")) {
    return "E-mail ou senha incorretos (o Supabase recebeu o pedido, mas não encontrou esse e-mail com essa senha).";
  }
  if (msg.includes("api key") || msg.includes("apikey") || error.status === 401) {
    return "A chave do Supabase cadastrada na Vercel não é aceita. Confira a variável NEXT_PUBLIC_SUPABASE_ANON_KEY e faça o Redeploy.";
  }
  if (msg.includes("fetch") || msg.includes("network") || msg.includes("enotfound")) {
    return "Não foi possível falar com o Supabase. Confira a variável NEXT_PUBLIC_SUPABASE_URL (deve ser https://xxxx.supabase.co) e faça o Redeploy.";
  }
  if (code === "over_request_rate_limit" || error.status === 429) {
    return "Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.";
  }
  return `Não foi possível entrar: ${error.message ?? "erro desconhecido"}${code ? ` (${code})` : ""}`;
}
