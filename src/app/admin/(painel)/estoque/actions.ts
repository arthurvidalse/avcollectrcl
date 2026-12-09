"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { cardSchema, insertCard, updateCardRow } from "@/lib/admin/cards";
import { addOwnedStock, ownedStockSchema } from "@/lib/admin/owned-stock";

const issues = (e: z.ZodError) => e.issues.map((i) => i.message).join(" · ");

export async function createCard(fd: FormData) {
  const db = await requireAdmin();
  const raw = Object.fromEntries(fd);
  const parsed = cardSchema.safeParse(raw);
  if (!parsed.success) return { error: issues(parsed.error) };
  const stock = ownedStockSchema.safeParse(raw);
  if (!stock.success) return { error: issues(stock.error) };
  const r = await insertCard(db, parsed.data);
  if ("error" in r) return { error: r.error };
  const s = await addOwnedStock(db, r.id, stock.data);
  if (s.error) {
    // Não deixa anúncio pela metade: desfaz a criação para você poder tentar de novo.
    await db.from("cards").delete().eq("id", r.id);
    return { error: `Não foi possível colocar no estoque: ${s.error}` };
  }
  revalidatePath("/", "layout");
  redirect(`/admin/estoque/${r.id}?novo=1${stock.data.stock_qty ? `&estoque=${stock.data.stock_qty}` : ""}`);
}

export async function updateCard(fd: FormData) {
  const db = await requireAdmin();
  const id = z.string().uuid().parse(fd.get("id"));
  const parsed = cardSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: issues(parsed.error) };
  const r = await updateCardRow(db, id, parsed.data);
  if (r.error) return { error: r.error };
  revalidatePath("/", "layout");
  redirect(`/admin/estoque/${id}?salvo=1`);
}

export async function addOwnedStockToCard(fd: FormData) {
  const db = await requireAdmin();
  const cardId = z.string().uuid().parse(fd.get("card_id"));
  const stock = ownedStockSchema.safeParse(Object.fromEntries(fd));
  if (!stock.success) return { error: issues(stock.error) };
  if (!stock.data.stock_qty) return { error: "Informe a quantidade." };
  const s = await addOwnedStock(db, cardId, stock.data);
  if (s.error) return { error: s.error };
  revalidatePath("/", "layout");
  redirect(`/admin/estoque/${cardId}?estoque=${stock.data.stock_qty}`);
}

export async function reserveUnit(fd: FormData) {
  const db = await requireAdmin();
  const unitId = z.string().uuid().parse(fd.get("unit_id"));
  const cardId = z.string().uuid().parse(fd.get("card_id"));
  const customer = z.string().uuid({ message: "Escolha o cliente" }).safeParse(fd.get("customer_id"));
  if (!customer.success) return { error: "Escolha o cliente da reserva." };
  const until = String(fd.get("reserved_until") || "") || null;
  const { error } = await db.from("inventory_units")
    .update({ status: "reservado", reserved_for_customer_id: customer.data, reserved_until: until })
    .eq("id", unitId).eq("status", "disponivel");
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  redirect(`/admin/estoque/${cardId}`);
}

export async function releaseUnit(fd: FormData) {
  const db = await requireAdmin();
  const unitId = z.string().uuid().parse(fd.get("unit_id"));
  const cardId = z.string().uuid().parse(fd.get("card_id"));
  const { error } = await db.from("inventory_units")
    .update({ status: "disponivel", reserved_for_customer_id: null, reserved_until: null })
    .eq("id", unitId).eq("status", "reservado");
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  redirect(`/admin/estoque/${cardId}`);
}
