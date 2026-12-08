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
  if (error) return { error: "E-mail ou senha incorretos." };
  const next = String(formData.get("next") ?? "");
  redirect(next.startsWith("/admin") && next !== "/admin/login" ? next : "/admin");
}

export async function signOut() {
  const db = await getServerClient();
  await db?.auth.signOut();
  redirect("/admin/login");
}
