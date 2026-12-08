import Link from "next/link";
import { SaleForm, type UnitOption } from "@/components/admin/sale-form";
import { AdminHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { listCustomers } from "@/lib/admin/lookups";
import { createSale } from "../actions";

type Row = {
  id: string; unit_cost: string; status: "disponivel" | "reservado"; reserved_for_customer_id: string | null; acquired_at: string;
  customers: { name: string } | null;
  cards: { card_name: string; card_number: string; variant: string; condition: string; language: string; sale_price: string; sets: { code: string } | null; card_private: { min_acceptable_price: string | null } | null } | null;
};

export default async function NewSalePage() {
  const db = await requireAdmin();
  const [{ data }, customers, { data: settings }] = await Promise.all([
    db.from("inventory_units")
      .select("id, unit_cost, status, reserved_for_customer_id, acquired_at, customers:reserved_for_customer_id(name), cards(card_name, card_number, variant, condition, language, sale_price, sets(code), card_private(min_acceptable_price))")
      .in("status", ["disponivel", "reservado"]).order("acquired_at"),
    listCustomers(db),
    db.from("store_settings").select("default_payment_fee_percent").eq("id", true).maybeSingle(),
  ]);
  const units: UnitOption[] = ((data ?? []) as unknown as Row[]).map((u) => ({
    id: u.id, status: u.status, reserved_for: u.reserved_for_customer_id, reserved_name: u.customers?.name ?? null,
    acquired_at: u.acquired_at,
    // numeric pode chegar como number ou string do PostgREST: normaliza
    unit_cost: String(u.unit_cost), sale_price: String(u.cards?.sale_price ?? "0"),
    min_price: u.cards?.card_private?.min_acceptable_price != null ? String(u.cards.card_private.min_acceptable_price) : null,
    label: u.cards ? [u.cards.card_name + (u.cards.variant ? ` (${u.cards.variant})` : ""), u.cards.sets?.code, u.cards.card_number, u.cards.condition, u.cards.language].filter(Boolean).join(" · ") : u.id,
  }));
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  return (
    <>
      <AdminHeader title="Nova venda" desc="Escolha as unidades físicas vendidas. O lucro usa o custo real de cada cópia." action={<Link href="/admin/vendas" className="btn-outline text-sm">Voltar</Link>} />
      <SaleForm units={units} customers={customers} today={today} feePercent={Number(settings?.default_payment_fee_percent ?? 0)} action={createSale} />
    </>
  );
}
