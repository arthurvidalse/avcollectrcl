import "server-only";
import type { requireAdmin } from "./auth";
import type { SetOption } from "@/components/admin/card-fields";

type Db = Awaited<ReturnType<typeof requireAdmin>>;

export async function listSets(db: Db): Promise<SetOption[]> {
  const { data } = await db.from("sets").select("id, code, name, series, release_date").order("release_date", { ascending: false, nullsFirst: false }).order("name");
  return (data ?? []) as SetOption[];
}

export async function listCustomers(db: Db) {
  const { data } = await db.from("customers").select("id, name").order("name");
  return (data ?? []) as { id: string; name: string }[];
}

export async function listSuppliers(db: Db) {
  const { data } = await db.from("suppliers").select("id, name").order("name");
  return (data ?? []) as { id: string; name: string }[];
}

export type CardOption = { id: string; label: string; sale_price: string };

export async function listCardOptions(db: Db): Promise<CardOption[]> {
  const { data } = await db.from("cards")
    .select("id, card_name, card_number, variant, language, condition, sale_price, sets(code)")
    .order("card_name");
  type Row = { id: string; card_name: string; card_number: string; variant: string; language: string; condition: string; sale_price: string; sets: { code: string } | null };
  return ((data ?? []) as unknown as Row[]).map((c) => ({
    id: c.id,
    sale_price: c.sale_price,
    label: [c.card_name + (c.variant ? ` (${c.variant})` : ""), c.sets?.code, c.card_number, c.condition, c.language].filter(Boolean).join(" · "),
  }));
}
