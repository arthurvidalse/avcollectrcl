const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const dateFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" });

/** R$ 1.234,56 — aceita number ou string numérica vinda do Postgres. */
export function formatBRL(value: number | string | null | undefined) {
  const n = typeof value === "string" ? Number(value) : value ?? 0;
  return brl.format(Number.isFinite(n) ? n : 0);
}

/** dd/mm/aaaa. Datas puras (aaaa-mm-dd) não sofrem deslocamento de fuso. */
export function formatDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split("-");
    return `${d}/${m}/${y}`;
  }
  return dateFmt.format(new Date(value));
}

export function onlyDigits(s: string) {
  return s.replace(/\D/g, "");
}

export function whatsappLink(number: string, message?: string) {
  const base = `https://wa.me/${onlyDigits(number)}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
