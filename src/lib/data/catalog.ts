import "server-only";
import { getPublicClient } from "@/lib/supabase/server";
import { DEFAULT_SETTINGS, type CatalogCard, type PublicSet, type PublicSettings } from "@/lib/types";

const FALLBACK_SETTINGS = DEFAULT_SETTINGS;

/** Configuração pública da loja. Antes do Supabase existir, usa o padrão da loja. */
export async function getStoreSettings(): Promise<PublicSettings> {
  const db = await getPublicClient();
  if (!db) return FALLBACK_SETTINGS;
  const { data, error } = await db.from("public_store_settings").select("*").maybeSingle();
  if (error) console.error("public_store_settings", error.message);
  return (data as PublicSettings | null) ?? FALLBACK_SETTINGS;
}

export type CatalogFilters = {
  q?: string;
  pokemon?: string;
  set?: string; // código da coleção
  rarity?: string;
  language?: string;
  condition?: string;
  min?: number;
  max?: number;
  sort?: "recentes" | "menor-preco" | "maior-preco";
  featured?: boolean;
  limit?: number;
};

export async function listCatalog(f: CatalogFilters = {}): Promise<CatalogCard[]> {
  const db = await getPublicClient();
  if (!db) return [];
  let query = db.from("public_catalog").select("*");
  if (f.q) {
    const term = f.q.replace(/[%,()]/g, " ").trim();
    if (term) {
      query = query.or(
        `card_name.ilike.%${term}%,pokemon_name.ilike.%${term}%,card_number.ilike.%${term}%`,
      );
    }
  }
  if (f.pokemon) query = query.ilike("pokemon_name", f.pokemon);
  if (f.set) query = query.eq("set_code", f.set);
  if (f.rarity) query = query.eq("rarity", f.rarity);
  if (f.language) query = query.eq("language", f.language);
  if (f.condition) query = query.eq("condition", f.condition);
  if (f.min != null && !Number.isNaN(f.min)) query = query.gte("sale_price", f.min);
  if (f.max != null && !Number.isNaN(f.max)) query = query.lte("sale_price", f.max);
  if (f.featured) query = query.eq("is_featured", true);
  if (f.sort === "menor-preco") query = query.order("sale_price", { ascending: true });
  else if (f.sort === "maior-preco") query = query.order("sale_price", { ascending: false });
  else query = query.order("created_at", { ascending: false });
  if (f.limit) query = query.limit(f.limit);
  const { data, error } = await query;
  if (error) {
    console.error("public_catalog", error.message);
    return [];
  }
  return (data ?? []) as CatalogCard[];
}

export async function getCardBySlug(slug: string): Promise<CatalogCard | null> {
  const db = await getPublicClient();
  if (!db) return null;
  const { data, error } = await db.from("public_catalog").select("*").eq("slug", slug).maybeSingle();
  if (error) console.error("public_catalog slug", error.message);
  return (data as CatalogCard | null) ?? null;
}

export async function listPublicSets(): Promise<PublicSet[]> {
  const db = await getPublicClient();
  if (!db) return [];
  const { data, error } = await db.from("public_sets").select("*").order("release_date", { ascending: false, nullsFirst: false });
  if (error) console.error("public_sets", error.message);
  return (data ?? []) as PublicSet[];
}

export async function listAvailableRarities(): Promise<string[]> {
  const db = await getPublicClient();
  if (!db) return [];
  const { data } = await db.from("public_catalog").select("rarity").eq("public_status", "disponivel");
  return Array.from(new Set((data ?? []).map((r: { rarity: string }) => r.rarity)));
}
