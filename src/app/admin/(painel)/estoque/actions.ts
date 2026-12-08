"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { cardSchema, insertCard, updateCardRow } from "@/lib/admin/cards";

const issues = (e: z.ZodError) => e.issues.map((i) => i.message).join(" · ");

export async function createCard(fd: FormData) {
  const db = await requireAdmin();
  const parsed = cardSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: issues(parsed.error) };
  const r = await insertCard(db, parsed.data);
  if ("error" in r) return { error: r.error };
  revalidatePath("/", "layout");
  redirect(`/admin/estoque/${r.id}?novo=1`);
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
