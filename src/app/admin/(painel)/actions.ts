"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";

const text = (max = 500) =>
  z.string().trim().max(max).transform((v) => (v === "" ? null : v)).nullable().optional();
const money = z.coerce.number().min(0, "Valor não pode ser negativo").max(9_999_999_999.99);

function fail(path: string, message: string): never {
  redirect(`${path}${path.includes("?") ? "&" : "?"}erro=${encodeURIComponent(message)}`);
}

function zodMessage(e: z.ZodError) {
  return e.issues.map((i) => i.message).join(" · ");
}

/* ---------- Cadastros ---------- */

const supplierSchema = z.object({
  name: z.string().trim().min(1, "Nome é obrigatório").max(200),
  contact: text(200),
  city: text(120),
  notes: text(),
});

const customerSchema = z.object({
  name: z.string().trim().min(1, "Nome é obrigatório").max(200),
  whatsapp: text(40),
  email: z.union([z.literal(""), z.string().trim().email("E-mail inválido")]).optional().transform((v) => v || null),
  city: text(120),
  notes: text(),
});

const setSchema = z.object({
  name: z.string().trim().min(1, "Nome é obrigatório").max(200),
  code: z.string().trim().min(1, "Código é obrigatório").max(20).transform((v) => v.toUpperCase()),
  series: text(120),
  release_date: z.string().optional().transform((v) => v || null),
  total_cards: z.union([z.literal(""), z.coerce.number().int().positive()]).optional().transform((v) => (v === "" || v == null ? null : v)),
});

export async function createRegistry(formData: FormData) {
  const kind = String(formData.get("kind"));
  const back = `/admin/cadastros?aba=${kind}`;
  const db = await requireAdmin();
  const raw = Object.fromEntries(formData);
  const schema = kind === "clientes" ? customerSchema : kind === "colecoes" ? setSchema : supplierSchema;
  const table = kind === "clientes" ? "customers" : kind === "colecoes" ? "sets" : "suppliers";
  const parsed = schema.safeParse(raw);
  if (!parsed.success) fail(back, zodMessage(parsed.error));
  const { error } = await db.from(table).insert(parsed.data);
  if (error) fail(back, error.code === "23505" ? "Já existe um registro com esse código." : error.message);
  revalidatePath("/admin/cadastros");
  redirect(back);
}

const REGISTRY = {
  fornecedores: { table: "suppliers", schema: supplierSchema, what: "compras ou unidades de estoque" },
  clientes: { table: "customers", schema: customerSchema, what: "vendas ou reservas" },
  colecoes: { table: "sets", schema: setSchema, what: "cartas cadastradas" },
} as const;

function registryOf(formData: FormData) {
  const kind = String(formData.get("kind")) as keyof typeof REGISTRY;
  const reg = REGISTRY[kind] ?? REGISTRY.fornecedores;
  const id = z.string().uuid().safeParse(formData.get("id"));
  return { kind: kind in REGISTRY ? kind : "fornecedores", reg, id: id.success ? id.data : null };
}

export async function updateRegistry(formData: FormData) {
  const { kind, reg, id } = registryOf(formData);
  const back = `/admin/cadastros?aba=${kind}`;
  if (!id) fail(back, "Registro inválido.");
  const db = await requireAdmin();
  const parsed = reg.schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail(`${back}&editar=${id}`, zodMessage(parsed.error));
  const { error } = await db.from(reg.table).update(parsed.data).eq("id", id);
  if (error) fail(`${back}&editar=${id}`, error.code === "23505" ? "Já existe um registro com esse código." : error.message);
  revalidatePath("/admin", "layout");
  redirect(back);
}

/** Exclui só o que não está em uso: as chaves estrangeiras (on delete restrict) barram o resto. */
export async function deleteRegistry(formData: FormData) {
  const { kind, reg, id } = registryOf(formData);
  const back = `/admin/cadastros?aba=${kind}`;
  if (!id) fail(back, "Registro inválido.");
  const db = await requireAdmin();
  const { error, count } = await db.from(reg.table).delete({ count: "exact" }).eq("id", id);
  if (error) {
    fail(`${back}&editar=${id}`, error.code === "23503"
      ? `Não dá para excluir: este cadastro está ligado a ${reg.what}. O histórico precisa dele; edite os dados em vez de excluir.`
      : error.message);
  }
  if (!count) fail(back, "Registro não encontrado.");
  revalidatePath("/admin", "layout");
  redirect(back);
}

/* ---------- Configurações ---------- */

const settingsSchema = z.object({
  store_name: z.string().trim().min(1, "Nome da loja é obrigatório").max(80),
  whatsapp_number: z.string().transform((v) => v.replace(/\D/g, "")).pipe(z.string().min(12, "WhatsApp com DDI e DDD, ex.: 5584999693459")),
  instagram_url: z.union([z.literal(""), z.string().trim().url("URL do Instagram inválida")]).transform((v) => v || null),
  email: z.union([z.literal(""), z.string().trim().email("E-mail inválido")]).transform((v) => v || null),
  about_text: text(5000),
  payment_policy: text(5000),
  shipping_policy: text(5000),
  sales_policy: text(5000),
  show_sold_items: z.preprocess((v) => v === "on", z.boolean()),
  default_payment_fee_percent: z.coerce.number().min(0).max(100),
});

export async function saveSettings(formData: FormData) {
  const db = await requireAdmin();
  const parsed = settingsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail("/admin/configuracoes", zodMessage(parsed.error));
  const { error } = await db.from("store_settings").update(parsed.data).eq("id", true);
  if (error) fail("/admin/configuracoes", error.message);
  revalidatePath("/", "layout");
  redirect("/admin/configuracoes?ok=1");
}

/* ---------- Financeiro (lançamentos manuais) ---------- */

const txSchema = z.object({
  kind: z.enum(["aporte_capital", "retirada", "despesa_operacional"]),
  amount: money.refine((v) => v > 0, "Valor deve ser maior que zero"),
  transaction_date: z.string().min(10, "Informe a data"),
  status: z.enum(["realizado", "pendente"]),
  description: z.string().trim().min(1, "Descreva o lançamento").max(300),
});

export async function createManualTransaction(formData: FormData) {
  const db = await requireAdmin();
  const parsed = txSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail("/admin/financeiro", zodMessage(parsed.error));
  const { kind, amount, transaction_date, status, description } = parsed.data;
  const { error } = await db.from("financial_transactions").insert({
    direction: kind === "aporte_capital" ? "entrada" : "saida",
    category: kind,
    amount: Math.round(amount * 100) / 100,
    transaction_date,
    status,
    description,
  });
  if (error) fail("/admin/financeiro", error.message);
  revalidatePath("/admin", "layout");
  redirect("/admin/financeiro");
}

export async function reverseTransaction(formData: FormData) {
  const db = await requireAdmin();
  const id = String(formData.get("id"));
  const { error } = await db.rpc("reverse_transaction", { p_tx_id: id, p_reason: String(formData.get("reason") ?? "") || null });
  if (error) fail("/admin/financeiro", error.message);
  revalidatePath("/admin", "layout");
  redirect("/admin/financeiro");
}

export async function settleTransaction(formData: FormData) {
  const db = await requireAdmin();
  const { error } = await db.rpc("settle_transaction", { p_tx_id: String(formData.get("id")) });
  if (error) fail("/admin/financeiro", error.message);
  revalidatePath("/admin", "layout");
  redirect("/admin/financeiro");
}
