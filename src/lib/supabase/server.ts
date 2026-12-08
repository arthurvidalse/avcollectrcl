import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from "./env";

/**
 * Cliente anônimo para a loja pública. Só enxerga as views public_*.
 * Retorna null enquanto o Supabase não estiver configurado.
 */
export async function getPublicClient() {
  await connection();
  if (!isSupabaseConfigured) return null;
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Cliente com a sessão do administrador (cookies). */
export async function getServerClient() {
  // Sessão do admin: sempre na hora da requisição (o cliente do Supabase usa
  // Date.now(), que não pode rodar em pré-renderização).
  await connection();
  const cookieStore = await cookies();
  if (!isSupabaseConfigured) return null;
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(toSet) {
        try {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Em Server Components não dá para gravar cookies; o proxy renova a sessão.
        }
      },
    },
  });
}
