import "server-only";
import { z } from "zod";
import type { requireAdmin } from "./auth";

type Db = Awaited<ReturnType<typeof requireAdmin>>;

/** Campos opcionais "já tenho essa carta" (formulário de anúncio e página da carta). */
export const ownedStockSchema = z.object({
  stock_qty: z.union([z.literal(""), z.coerce.number().int("Quantidade deve ser inteira").min(0).max(500, "Máximo de 500 unidades por vez")])
    .optional().transform((v) => (v === "" || v == null ? 0 : v)),
  stock_unit_cost: z.union([z.literal(""), z.string().transform((v) => Number(v.replace(",", ".")))])
    .optional().transform((v) => (v === "" || v == null ? 0 : v))
    .pipe(z.number({ message: "Custo inválido" }).min(0, "Custo não pode ser negativo").max(9_999_999)),
  stock_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
});
export type OwnedStock = z.infer<typeof ownedStockSchema>;

/**
 * Coloca no estoque cartas que já eram suas (binder), sem passar pela tela de compra.
 * Por baixo, registra e confirma um documento "estoque inicial": isso cria as unidades
 * com custo imutável e rastreável, mas NÃO lança saída no caixa (o dinheiro já tinha
 * sido gasto antes de o negócio existir).
 */
export async function addOwnedStock(db: Db, cardId: string, s: OwnedStock): Promise<{ error?: string; purchaseId?: string }> {
  if (!s.stock_qty) return {};
  const unit = Math.round(s.stock_unit_cost * 100) / 100;
  const goods = Math.round(unit * s.stock_qty * 100) / 100;
  const { data: purchase, error } = await db.from("purchases").insert({
    kind: "estoque_inicial", payment_status: "pago", allocation_method: "por_valor_pago", payment_method: "outro",
    goods_amount: goods, ...(s.stock_date ? { purchase_date: s.stock_date } : {}),
    notes: "Cartas que já eram minhas (binder), adicionadas pelo estoque.",
  }).select("id").single();
  if (error) return { error: error.message };
  const undo = () => db.from("purchases").delete().eq("id", purchase.id).eq("status", "rascunho");
  const items = await db.from("purchase_items").insert({ purchase_id: purchase.id, card_id: cardId, quantity: s.stock_qty, unit_price_paid: unit });
  if (items.error) { await undo(); return { error: items.error.message }; }
  const conf = await db.rpc("confirm_purchase", { p_purchase_id: purchase.id });
  if (conf.error) { await undo(); return { error: conf.error.message }; }
  return { purchaseId: purchase.id };
}
