import { CONDITIONS, CONDITION_INFO, LANGUAGES, LANGUAGE_LABEL, RARITIES } from "@/lib/types";
import { field } from "./ui";

export type SetOption = { id: string; code: string; name: string };
export type CardDefaults = Partial<{
  card_name: string; pokemon_name: string | null; set_id: string | null; card_number: string; variant: string;
  rarity: string; language: string; condition: string; sale_price: string | number; min_acceptable_price: string | number | null;
  public_description: string | null; internal_notes: string | null; is_published: boolean; is_featured: boolean;
}>;

const label = "tag-mono mb-1.5 block text-muted";

/** Campos do anúncio (formulário de criação e edição). */
export function CardFields({ sets, d = {}, compact = false }: { sets: SetOption[]; d?: CardDefaults; compact?: boolean }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <label className="sm:col-span-2"><span className={label}>Nome da carta *</span>
        <input name="card_name" required defaultValue={d.card_name} placeholder="ex.: Pikachu ex" className={field} /></label>
      <label><span className={label}>Pokémon</span>
        <input name="pokemon_name" defaultValue={d.pokemon_name ?? ""} placeholder="ex.: Pikachu" className={field} /></label>
      <label><span className={label}>Coleção</span>
        <select name="set_id" defaultValue={d.set_id ?? ""} className={field}>
          <option value="">— sem coleção —</option>
          {sets.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.name}</option>)}
        </select></label>
      <label><span className={label}>Número *</span>
        <input name="card_number" required defaultValue={d.card_number} placeholder="238/191" className={field} /></label>
      <label><span className={label}>Variante</span>
        <input name="variant" defaultValue={d.variant} placeholder="ex.: Reverse Holo (vazio = normal)" className={field} /></label>
      <label><span className={label}>Raridade *</span>
        <select name="rarity" required defaultValue={d.rarity ?? ""} className={field}>
          <option value="" disabled>Escolha…</option>
          {RARITIES.map((r) => <option key={r}>{r}</option>)}
        </select></label>
      <label><span className={label}>Idioma</span>
        <select name="language" defaultValue={d.language ?? "PT"} className={field}>
          {LANGUAGES.map((l) => <option key={l} value={l}>{LANGUAGE_LABEL[l]}</option>)}
        </select></label>
      <label><span className={label}>Condição</span>
        <select name="condition" defaultValue={d.condition ?? "NM"} className={field}>
          {CONDITIONS.map((c) => <option key={c} value={c}>{c} · {CONDITION_INFO[c].label}</option>)}
        </select></label>
      <label><span className={label}>Preço de venda (R$) *</span>
        <input name="sale_price" type="number" step="0.01" min="0" required defaultValue={d.sale_price} className={field} /></label>
      <label><span className={label}>Preço mínimo (privado)</span>
        <input name="min_acceptable_price" type="number" step="0.01" min="0" defaultValue={d.min_acceptable_price ?? ""} className={field} /></label>
      {!compact && (
        <>
          <label className="sm:col-span-2 lg:col-span-4"><span className={label}>Descrição pública</span>
            <textarea name="public_description" rows={2} defaultValue={d.public_description ?? ""} placeholder="Aparece na página da carta (ex.: detalhe de centralização)" className={field} /></label>
          <label className="sm:col-span-2 lg:col-span-4"><span className={label}>Observações internas (privado)</span>
            <textarea name="internal_notes" rows={2} defaultValue={d.internal_notes ?? ""} className={field} /></label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_published" defaultChecked={d.is_published ?? false} className="h-4 w-4 accent-[#F5B83D]" /> Publicar na loja</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_featured" defaultChecked={d.is_featured ?? false} className="h-4 w-4 accent-[#F5B83D]" /> Destacar na home</label>
        </>
      )}
    </div>
  );
}
