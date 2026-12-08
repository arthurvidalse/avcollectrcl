import Link from "next/link";
import { AdminHeader, EmptyState, ErrorNote, Table, Td, field } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { formatDate } from "@/lib/format";
import { createRegistry } from "../actions";

const TABS = [
  { id: "fornecedores", label: "Fornecedores" },
  { id: "clientes", label: "Clientes" },
  { id: "colecoes", label: "Coleções" },
] as const;

type Row = Record<string, string | number | null>;

export default async function RegistryPage({ searchParams }: PageProps<"/admin/cadastros">) {
  const sp = await searchParams;
  const tab = TABS.find((t) => t.id === sp.aba)?.id ?? "fornecedores";
  const db = await requireAdmin();
  const table = tab === "clientes" ? "customers" : tab === "colecoes" ? "sets" : "suppliers";
  const { data, error } = await db.from(table).select("*").order(tab === "colecoes" ? "release_date" : "name", { ascending: tab !== "colecoes" });
  const rows = (data ?? []) as Row[];

  return (
    <>
      <AdminHeader title="Cadastros" />
      <div className="mb-6 flex gap-2">
        {TABS.map((t) => (
          <Link key={t.id} href={`/admin/cadastros?aba=${t.id}`} className={`rounded-md px-3 py-2 text-sm font-semibold ${t.id === tab ? "bg-surface-2 text-fg" : "text-muted hover:text-fg"}`}>{t.label}</Link>
        ))}
      </div>
      <ErrorNote message={typeof sp.erro === "string" ? sp.erro : error?.message} />
      <form action={createRegistry} className="mb-8 grid gap-3 rounded-lg border border-line bg-surface/40 p-5 md:grid-cols-5">
        <input type="hidden" name="kind" value={tab} />
        {tab === "colecoes" ? (
          <>
            <input name="code" required placeholder="Código (ex.: SV08)" className={field} />
            <input name="name" required placeholder="Nome da coleção" className={`${field} md:col-span-2`} />
            <input name="series" placeholder="Série (ex.: Escarlate e Violeta)" className={field} />
            <input name="release_date" type="date" className={field} />
            <input name="total_cards" type="number" min="1" placeholder="Total de cartas" className={field} />
          </>
        ) : (
          <>
            <input name="name" required placeholder="Nome" className={`${field} md:col-span-2`} />
            {tab === "clientes" ? (
              <>
                <input name="whatsapp" placeholder="WhatsApp" className={field} />
                <input name="email" type="email" placeholder="E-mail" className={field} />
              </>
            ) : (
              <input name="contact" placeholder="Contato (WhatsApp, @, etc.)" className={`${field} md:col-span-2`} />
            )}
            <input name="city" placeholder="Cidade" className={field} />
            <input name="notes" placeholder="Observações" className={`${field} md:col-span-4`} />
          </>
        )}
        <button className="btn-stamp justify-center text-sm">Adicionar</button>
      </form>
      {rows.length === 0 ? (
        <EmptyState title="Nada cadastrado ainda" />
      ) : tab === "colecoes" ? (
        <Table head={["Código", "Nome", "Série", "Lançamento", "Total"]}>
          {rows.map((r) => (
            <tr key={String(r.id)}><Td className="font-mono font-bold text-amber">{r.code}</Td><Td>{r.name}</Td><Td className="text-muted">{r.series ?? "—"}</Td><Td className="font-mono">{formatDate(r.release_date as string | null)}</Td><Td className="font-mono">{r.total_cards ?? "—"}</Td></tr>
          ))}
        </Table>
      ) : (
        <Table head={tab === "clientes" ? ["Nome", "WhatsApp", "E-mail", "Cidade", "Obs."] : ["Nome", "Contato", "Cidade", "Obs."]}>
          {rows.map((r) => (
            <tr key={String(r.id)}>
              <Td className="font-semibold">{r.name}</Td>
              {tab === "clientes" ? (<><Td className="font-mono text-xs">{r.whatsapp ?? "—"}</Td><Td>{r.email ?? "—"}</Td></>) : (<Td>{r.contact ?? "—"}</Td>)}
              <Td>{r.city ?? "—"}</Td>
              <Td className="max-w-xs truncate text-muted">{r.notes ?? "—"}</Td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
