"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { SalePayload } from "@/components/admin/sale-form";
import { requireAdmin } from "@/lib/admin/auth";

const money = (msg: string) =>
  z.string().optional().transform((v, ctx) => {
    if (!v) return 0;
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0) { ctx.addIssue({ code: "custom", message: msg }); return 0; }
    return Math.round(n * 100) / 100;
  });

const schema = z.object({
  sale_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data"),
  customer_id: z.string(),
  new_customer_name: z.string().trim().max(200),
  new_customer_whatsapp: z.string().trim().max(40),
  channel: z.enum(["whatsapp", "presencial", "instagram", "outro"]),
  payment_method: z.enum(["pix", "dinheiro", "cartao", "transferencia", "troca", "outro"]),
  payment_status: z.enum(["recebido", "pendente"]),
  discount: money("Desconto inválido"),
  payment_fees: money("Taxa inválida"),
  shipping_charged: money("Frete cobrado inválido"),
  shipping_cost: money("Frete pago inválido"),
  other_costs: money("Outros custos inválidos"),
  notes: z.string().trim().max(1000),
  items: z.array(z.object({
    inventory_unit_id: z.string().uuid(),
    unit_price: z.union([z.string(), z.number()]).transform(String).pipe(z.string().min(1, "Informe o preço de cada carta")).transform((v) => Math.round(Number(v) * 100) / 100)
      .refine((n) => Number.isFinite(n) && n >= 0, "Preço inválido"),
  })).min(1, "Escolha pelo menos uma carta"),
});

export async function createSale(payload: SalePayload) {
  const db = await requireAdmin();
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    console.error("createSale inválido", JSON.stringify(parsed.error.issues));
    return { error: parsed.error.issues.map((i) => i.message).join(" · ") };
  }
  const s = parsed.data;
  const gross = s.items.reduce((a, i) => a + i.unit_price, 0);
  if (s.discount > gross + 0.001) return { error: "O desconto não pode ser maior que a soma dos preços." };

  let customerId = s.customer_id || null;
  if (!customerId && s.new_customer_name) {
    const { data, error } = await db.from("customers").insert({ name: s.new_customer_name, whatsapp: s.new_customer_whatsapp || null }).select("id").single();
    if (error) { console.error("createSale customer", error); return { error: error.message }; }
    customerId = data.id;
  }

  const { data: sale, error } = await db.from("sales").insert({
    sale_date: s.sale_date, customer_id: customerId, channel: s.channel, payment_method: s.payment_method,
    payment_status: s.payment_status, gross_amount: Math.round(gross * 100) / 100, discount: s.discount,
    payment_fees: s.payment_fees, shipping_charged: s.shipping_charged, shipping_cost: s.shipping_cost,
    other_costs: s.other_costs, notes: s.notes || null,
  }).select("id").single();
  if (error) { console.error("createSale sale", error); return { error: error.message }; }

  const items = await db.from("sale_items").insert(s.items.map((i) => ({ sale_id: sale.id, ...i })));
  if (items.error) {
    console.error("createSale items", items.error);
    await db.from("sales").delete().eq("id", sale.id);
    return { error: items.error.message };
  }
  revalidatePath("/admin", "layout");
  redirect(`/admin/vendas/${sale.id}`);
}

const idOf = (fd: FormData) => z.string().uuid().parse(fd.get("id"));

export async function confirmSale(fd: FormData) {
  const db = await requireAdmin();
  const id = idOf(fd);
  const { error } = await db.rpc("confirm_sale", { p_sale_id: id });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  redirect(`/admin/vendas/${id}`);
}

export async function cancelSale(fd: FormData) {
  const db = await requireAdmin();
  const id = idOf(fd);
  const reason = String(fd.get("reason") ?? "").trim() || null;
  const { error } = await db.rpc("cancel_sale", { p_sale_id: id, p_reason: reason });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  redirect(`/admin/vendas/${id}`);
}

export async function deleteDraftSale(fd: FormData) {
  const db = await requireAdmin();
  const id = idOf(fd);
  const { error } = await db.from("sales").delete().eq("id", id).eq("status", "rascunho");
  if (error) return { error: error.message };
  revalidatePath("/admin", "layout");
  redirect("/admin/vendas");
}

/* ---------- Venda de bulk (sem cadastro de carta) ---------- */

const brl = (msg: string) =>
  z.string().optional().transform((v, ctx) => {
    if (!v) return 0;
    const n = Number(v.replace(",", "."));
    if (!Number.isFinite(n) || n < 0) { ctx.addIssue({ code: "custom", message: msg }); return 0; }
    return Math.round(n * 100) / 100;
  });

const bulkSchema = z.object({
  sale_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data"),
  description: z.string().trim().min(1, "Descreva o que foi vendido").max(300),
  quantity: z.coerce.number({ message: "Quantidade inválida" }).int("Quantidade deve ser inteira").min(1, "Informe quantas cartas foram vendidas").max(100000),
  amount: brl("Valor inválido").refine((v) => v > 0, "Informe o valor da venda"),
  customer_id: z.string().optional(),
  channel: z.enum(["whatsapp", "presencial", "instagram", "outro"]),
  payment_method: z.enum(["pix", "dinheiro", "cartao", "transferencia", "troca", "outro"]),
  payment_status: z.enum(["recebido", "pendente"]),
  payment_fees: brl("Taxa inválida"),
  shipping_charged: brl("Frete cobrado inválido"),
  shipping_cost: brl("Frete pago inválido"),
  other_costs: brl("Outros custos inválidos"),
  bulk_cost: brl("Custo inválido"),
  notes: z.string().trim().max(2000).optional(),
});

export async function registerBulkSale(fd: FormData) {
  const db = await requireAdmin();
  const parsed = bulkSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues.map((i) => i.message).join(" · ") };
  const b = parsed.data;
  const customer = z.string().uuid().safeParse(b.customer_id);
  const { data, error } = await db.rpc("register_bulk_sale", {
    p_sale_date: b.sale_date, p_description: b.description, p_quantity: b.quantity, p_amount: b.amount,
    p_payment_method: b.payment_method, p_channel: b.channel, p_customer_id: customer.success ? customer.data : null,
    p_payment_status: b.payment_status, p_payment_fees: b.payment_fees, p_shipping_charged: b.shipping_charged,
    p_shipping_cost: b.shipping_cost, p_other_costs: b.other_costs, p_bulk_cost: b.bulk_cost, p_notes: b.notes || null,
  });
  if (error) {
    return { error: error.message.includes("register_bulk_sale")
      ? "O banco ainda não tem a função de venda de bulk. Rode o SQL da migration 20261210000100_bulk_sales.sql no Supabase."
      : error.message };
  }
  revalidatePath("/", "layout");
  redirect(`/admin/vendas/${(data as { id: string }).id}`);
}
