import "server-only";
import { redirect } from "next/navigation";
import { getServerClient } from "@/lib/supabase/server";

export type AdminContext =
  | { state: "unconfigured" }
  | { state: "anonymous" }
  | { state: "forbidden"; email: string | null }
  | { state: "ok"; email: string | null; db: NonNullable<Awaited<ReturnType<typeof getServerClient>>> };

export async function getAdminContext(): Promise<AdminContext> {
  const db = await getServerClient();
  if (!db) return { state: "unconfigured" };
  const { data } = await db.auth.getUser();
  if (!data.user) return { state: "anonymous" };
  const { data: isAdmin } = await db.rpc("is_admin");
  if (!isAdmin) return { state: "forbidden", email: data.user.email ?? null };
  return { state: "ok", email: data.user.email ?? null, db };
}

/** Para páginas e actions do painel: garante admin ou redireciona. */
export async function requireAdmin() {
  const ctx = await getAdminContext();
  if (ctx.state !== "ok") redirect("/admin/login");
  return ctx.db;
}
