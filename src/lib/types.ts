// Tipos espelhando o schema (supabase/migrations). Quando o projeto
// Supabase existir, dá para gerá-los com `npx supabase gen types`.

export const RARITIES = [
  "Common", "Uncommon", "Rare", "Double Rare", "Ultra Rare",
  "Illustration Rare", "Special Illustration Rare", "Hyper Rare",
  "ACE SPEC", "Promo", "Outra",
] as const;
export type Rarity = (typeof RARITIES)[number];

export const LANGUAGES = ["PT", "EN", "JP", "Outro"] as const;
export type Language = (typeof LANGUAGES)[number];

export const CONDITIONS = ["NM", "LP", "MP", "HP", "DMG"] as const;
export type Condition = (typeof CONDITIONS)[number];

export type PublicStatus = "disponivel" | "reservado" | "vendido";

export type CatalogCard = {
  id: string;
  slug: string;
  card_name: string;
  pokemon_name: string | null;
  variant: string;
  set_name: string | null;
  set_code: string | null;
  set_series: string | null;
  card_number: string;
  rarity: Rarity;
  language: Language;
  condition: Condition;
  sale_price: string; // numeric chega como string
  is_featured: boolean;
  public_description: string | null;
  photos: string[];
  qty_available: number;
  public_status: PublicStatus;
  created_at: string;
};

export type PublicSettings = {
  store_name: string;
  whatsapp_number: string;
  instagram_url: string | null;
  email: string | null;
  about_text: string | null;
  payment_policy: string | null;
  shipping_policy: string | null;
  sales_policy: string | null;
  show_sold_items: boolean;
};

export type PublicSet = {
  id: string;
  name: string;
  code: string;
  series: string | null;
  release_date: string | null;
  card_count: number;
};

export const CONDITION_INFO: Record<Condition, { label: string; desc: string }> = {
  NM: { label: "Near Mint", desc: "Praticamente perfeita. No máximo um detalhe mínimo visível só de perto." },
  LP: { label: "Lightly Played", desc: "Pequenos sinais de uso nas bordas ou cantos. Ótima para coleção." },
  MP: { label: "Moderately Played", desc: "Desgaste visível em bordas, cantos ou superfície, sem danos estruturais." },
  HP: { label: "Heavily Played", desc: "Uso intenso: marcas, vincos leves ou desgaste forte. Boa para jogar." },
  DMG: { label: "Damaged", desc: "Danos como dobras, rasgos ou manchas. Preço reflete o estado." },
};

export const LANGUAGE_LABEL: Record<Language, string> = {
  PT: "Português", EN: "Inglês", JP: "Japonês", Outro: "Outro",
};

/** Configuração padrão usada antes do Supabase existir (e como fallback). */
export const DEFAULT_SETTINGS: PublicSettings = {
  store_name: "AV Collectr",
  whatsapp_number: "5584999693459",
  instagram_url: null,
  email: null,
  about_text: null,
  payment_policy: null,
  shipping_policy: null,
  sales_policy: null,
  show_sold_items: false,
};
