import "server-only";
import { z } from "zod";
import { slugify } from "@/lib/format";
import { CONDITIONS, LANGUAGES, RARITIES } from "@/lib/types";
import type { requireAdmin } from "./auth";

type Db = Awaited<ReturnType<typeof requireAdmin>>;

const optText = (max = 500) =>
  z.string().trim().max(max).optional().transform((v) => (v ? v : null));
const optMoney = z
  .union([z.literal(""), z.coerce.number().min(0, "Preço não pode ser negativo")])
  .optional()
  .transform((v) => (v === "" || v == null ? null : Math.round(v * 100) / 100));

export const cardSchema = z
  .object({
    card_name: z.string().trim().min(1, "Informe o nome da carta").max(120),
    pokemon_name: optText(80),
    set_id: z.string().uuid("Escolha a coleção").or(z.literal("")).transform((v) => v || null),
    card_number: z.string().trim().min(1, "Informe o número (ex.: 238/191)").max(30),
    variant: z.string().trim().max(60).optional().transform((v) => v ?? ""),
    rarity: z.enum(RARITIES, { message: "Escolha a raridade" }),
    language: z.enum(LANGUAGES),
    condition: z.enum(CONDITIONS),
    sale_price: z.coerce.number({ message: "Informe o preço de venda" }).min(0).transform((v) => Math.round(v * 100) / 100),
    min_acceptable_price: optMoney,
    public_description: optText(2000),
    internal_notes: optText(2000),
    is_published: z.preprocess((v) => v === "on" || v === true, z.boolean()),
    is_featured: z.preprocess((v) => v === "on" || v === true, z.boolean()),
  })
  .refine((d) => d.min_acceptable_price == null || d.min_acceptable_price <= d.sale_price, {
    message: "O preço mínimo não pode ser maior que o preço de venda",
  });

export type CardInput = z.infer<typeof cardSchema>;

async function uniqueSlug(db: Db, base: string, ignoreId?: string) {
  const root = base || "carta";
  for (let i = 0; i < 50; i++) {
    const slug = i === 0 ? root : `${root}-${i + 1}`;
    let q = db.from("cards").select("id").eq("slug", slug);
    if (ignoreId) q = q.neq("id", ignoreId);
    const { data } = await q.maybeSingle();
    if (!data) return slug;
  }
  return `${root}-${Date.now()}`;
}

async function setCode(db: Db, setId: string | null) {
  if (!setId) return "";
  const { data } = await db.from("sets").select("code").eq("id", setId).maybeSingle();
  return (data?.code as string | undefined) ?? "";
}

function dupMessage(code?: string) {
  return code === "23505"
    ? "Já existe um anúncio com essa coleção, número, variante, idioma e condição. Use o anúncio existente."
    : null;
}

/** Cria anúncio + dados privados. Retorna o id ou uma mensagem de erro. */
export async function insertCard(db: Db, d: CardInput): Promise<{ id: string } | { error: string }> {
  const code = await setCode(db, d.set_id);
  const slug = await uniqueSlug(db, slugify([d.card_name, d.variant, code, d.card_number.replace("/", "-"), d.language, d.condition].filter(Boolean).join(" ")));
  const { min_acceptable_price, internal_notes, ...pub } = d;
  const { data, error } = await db.from("cards").insert({ ...pub, slug }).select("id").single();
  if (error) return { error: dupMessage(error.code) ?? error.message };
  const priv = await db.from("card_private").insert({ card_id: data.id, min_acceptable_price, internal_notes });
  if (priv.error) return { error: priv.error.message };
  return { id: data.id as string };
}

export async function updateCardRow(db: Db, id: string, d: CardInput): Promise<{ error?: string }> {
  const { min_acceptable_price, internal_notes, ...pub } = d;
  const { error } = await db.from("cards").update(pub).eq("id", id);
  if (error) return { error: dupMessage(error.code) ?? error.message };
  const priv = await db.from("card_private").upsert({ card_id: id, min_acceptable_price, internal_notes });
  if (priv.error) return { error: priv.error.message };
  return {};
}
