"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { PurchasePayload } from "@/components/admin/purchase-form";
import { requireAdmin } from "@/lib/admin/auth";
import { cardSchema, insertCard } from "@/lib/admin/cards";

const money = (msg: string) =>
  z.string().optional().transform((v, ctx) => {
    if (!v) return 0;
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0) { ctx.addIssue({ code: "custom", message: msg }); return 0; }
    return Math.round(n * 100) / 100;
  });

const optMoney = z.string().optional().transform((v) => (v ? Math.round(Number(v) * 100) / 100 : null));

const schema = z.object({
  kind: z.enum(["compra", "estoque_inicial"]),
  purchase_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data da compra"),
  supplier_id: z.string(),
  new_supplier_name: z.string().trim().max(200),
  payment_method: z.enum(["pix", "dinheiro", "cartao", "transferencia", "troca", "outro"]),
  payment_status: z.enum(["pago", "pendente"]),
  allocation_method: z.enum(["por_valor_pago", "por_valor_referencia", "igualitario"]),
  goods_amount: money("Valor das cartas inválido"),
  discount: money("Desconto inválido"),
  shipping_cost: money("Frete inválido"),
  other_costs: money("Outros custos inválidos"),
  notes: z.string().trim().max(1000),
  items: z.array(z.object({
    mode: z.enum(["existing", "new"]),
    card_id: z.string(),
    card: z.record(z.string(), z.string()),
    quantity: z.number().int().min(1, "Quantidade deve ser pelo menos 1").max(10000),
    unit_price_paid: optMoney,
    reference_value_unit: optMoney,
  })).min(1, "Adicione pelo menos uma carta"),
});

export async function createPurchase(payload: PurchasePayload) {
  const db = await requireAdmin();
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return { error: parsed.error.issues.map((i) => i.message).join(" · ") };
  const p = parsed.data;

  if (p.discount > p.goods_amount) return { error: "O desconto não pode ser maior que o valor das cartas." };
  for (const [n, it] of p.items.entries()) {
    const pos = `Carta ${n + 1}: `;
    if (it.mode === "existing" && !it.card_id) return { error: pos + "escolha o anúncio ou crie um novo." };
    if (p.allocation_method === "por_valor_pago" && it.unit_price_paid == null) return { error: pos + "informe quanto pagou por unidade." };
    if (p.allocation_method === "por_valor_referencia" && it.reference_value_unit == null) return { error: pos + "informe o valor de referência." };
  }

  // Valida os anúncios novos antes de gravar qualquer coisa.
  const newCards = p.items.map((it) =>
    it.mode === "new" ? cardSchema.safeParse({ ...it.card, is_published: false, is_featured: false }) : null,
  );
  for (const [n, r] of newCards.entries()) {
    if (r && !r.success) return { error: `Carta ${n + 1}: ` + r.error.issues.map((i) => i.message).join(" · ") };
  }

  let supplierId = p.supplier_id || null;
  if (!supplierId && p.new_supplier_name) {
    const { data, error } = await db.from("suppliers").insert({ name: p.new_supplier_name }).select("id").single();
    if (error) return { error: error.message };
    supplierId = data.id;
  }

  const cardIds: string[] = [];
  for (const [n, it] of p.items.entries()) {
    const nc = newCards[n];
    if (nc && nc.success) {
      const r = await insertCard(db, nc.data);
      if ("error" in r) return { error: `Carta ${n + 1}: ${r.error}` };
      cardIds.push(r.id);
    } else cardIds.push(it.card_id);
  }

  const { data: purchase, error } = await db.from("purchases").insert({
    kind: p.kind, purchase_date: p.purchase_date, supplier_id: supplierId, payment_method: p.payment_method,
    payment_status: p.kind === "estoque_inicial" ? "pago" : p.payment_status, allocation_method: p.allocation_method,
    goods_amount: p.goods_amount, discount: p.discount, shipping_cost: p.shipping_cost, other_costs: p.other_costs,
    notes: p.notes || null,
  }).select("id").single();
  if (error) return { error: error.message };

  const items = await db.from("purchase_items").insert(p.items.map((it, n) => ({
    purchase_id: purchase.id, card_id: cardIds[n], quantity: it.quantity,
    unit_price_paid: it.unit_price_paid, reference_value_unit: it.reference_value_unit,
  })));
  if (items.error) {
    await db.from("purchases").delete().eq("id", purchase.id);
    return { error: items.error.message };
  }
  revalidatePath("/admin", "layout");
  redirect(`/admin/compras/${purchase.id}`);
}

const idOf = (fd: FormData) => z.string().uuid().parse(fd.get("id"));

export async function confirmPurchase(fd: FormData) {
  const db = await requireAdmin();
  const id = idOf(fd);
  const { error } = await db.rpc("confirm_purchase", { p_purchase_id: id });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  redirect(`/admin/compras/${id}`);
}

export async function cancelPurchase(fd: FormData) {
  const db = await requireAdmin();
  const id = idOf(fd);
  const reason = String(fd.get("reason") ?? "").trim() || null;
  const { error } = await db.rpc("cancel_purchase", { p_purchase_id: id, p_reason: reason });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  redirect(`/admin/compras/${id}`);
}

export async function deleteDraftPurchase(fd: FormData) {
  const db = await requireAdmin();
  const id = idOf(fd);
  const { error } = await db.from("purchases").delete().eq("id", id).eq("status", "rascunho");
  if (error) return { error: error.message };
  revalidatePath("/admin", "layout");
  redirect("/admin/compras");
}
