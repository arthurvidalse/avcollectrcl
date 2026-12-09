import Link from "next/link";
import { AdminHeader, EmptyState, ErrorNote, Table, Td, field } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { formatDate } from "@/lib/format";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { createRegistry, deleteRegistry, updateRegistry } from "../actions";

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
  const editing = typeof sp.editar === "string" ? rows.find((r) => r.id === sp.editar) ?? null : null;
  const v = (k: string) => (editing?.[k] == null ? undefined : String(editing[k]));
  const editLink = (r: Row) => (
    <Td><Link href={`/admin/cadastros?aba=${tab}&editar=${r.id}`} className="text-xs text-amber hover:underline">editar</Link></Td>
  );

  return (
    <>
      <AdminHeader title="Cadastros" />
      <div className="mb-6 flex gap-2">
        {TABS.map((t) => (
          <Link key={t.id} href={`/admin/cadastros?aba=${t.id}`} className={`rounded-md px-3 py-2 text-sm font-semibold ${t.id === tab ? "bg-surface-2 text-fg" : "text-muted hover:text-fg"}`}>{t.label}</Link>
        ))}
      </div>
      <ErrorNote message={typeof sp.erro === "string" ? sp.erro : error?.message} />
      {editing && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <p className="tag-mono text-amber">editando: {String(editing.name)}</p>
          <form action={deleteRegistry}>
            <input type="hidden" name="kind" value={tab} />
            <input type="hidden" name="id" value={String(editing.id)} />
            <ConfirmButton message={`Excluir "${String(editing.name)}"? Isso não tem volta. Se estiver em uso, o sistema não deixa.`} className="rounded-md border border-vermilion/60 px-3 py-1.5 text-xs text-vermilion hover:bg-vermilion/10">
              Excluir
            </ConfirmButton>
          </form>
        </div>
      )}
      <form key={editing ? String(editing.id) : "novo"} action={editing ? updateRegistry : createRegistry} className={`mb-8 grid gap-3 rounded-lg border bg-surface/40 p-5 md:grid-cols-5 ${editing ? "border-amber/60" : "border-line"}`}>
        <input type="hidden" name="kind" value={tab} />
        {editing && <input type="hidden" name="id" value={String(editing.id)} />}
        {tab === "colecoes" ? (
          <>
            <input name="code" required defaultValue={v("code")} placeholder="Código (ex.: SV08)" className={field} />
            <input name="name" required defaultValue={v("name")} placeholder="Nome da coleção" className={`${field} md:col-span-2`} />
            <input name="series" defaultValue={v("series")} placeholder="Série (ex.: Escarlate e Violeta)" className={field} />
            <input name="release_date" type="date" defaultValue={v("release_date")} aria-label="Lançamento" className={field} />
            <input name="total_cards" defaultValue={v("total_cards")} type="number" min="1" placeholder="Total de cartas" className={field} />
          </>
        ) : (
          <>
            <input name="name" required defaultValue={v("name")} placeholder="Nome" className={`${field} md:col-span-2`} />
            {tab === "clientes" ? (
              <>
                <input name="whatsapp" defaultValue={v("whatsapp")} placeholder="WhatsApp" className={field} />
                <input name="email" type="email" defaultValue={v("email")} placeholder="E-mail" className={field} />
              </>
            ) : (
              <input name="contact" defaultValue={v("contact")} placeholder="Contato (WhatsApp, @, etc.)" className={`${field} md:col-span-2`} />
            )}
            <input name="city" defaultValue={v("city")} placeholder="Cidade" className={field} />
            <input name="notes" defaultValue={v("notes")} placeholder="Observações" className={`${field} md:col-span-4`} />
          </>
        )}
        <div className="flex items-center gap-3">
          <button className="btn-stamp justify-center text-sm">{editing ? "Salvar" : "Adicionar"}</button>
          {editing && <Link href={`/admin/cadastros?aba=${tab}`} className="text-sm text-muted hover:text-fg">Cancelar</Link>}
        </div>
      </form>
      {rows.length === 0 ? (
        <EmptyState title="Nada cadastrado ainda" />
      ) : tab === "colecoes" ? (
        <Table head={["Código", "Nome", "Série", "Lançamento", "Total", ""]}>
          {rows.map((r) => (
            <tr key={String(r.id)}><Td className="font-mono font-bold text-amber">{r.code}</Td><Td>{r.name}</Td><Td className="text-muted">{r.series ?? "—"}</Td><Td className="font-mono">{formatDate(r.release_date as string | null)}</Td><Td className="font-mono">{r.total_cards ?? "—"}</Td>{editLink(r)}</tr>
          ))}
        </Table>
      ) : (
        <Table head={tab === "clientes" ? ["Nome", "WhatsApp", "E-mail", "Cidade", "Obs.", ""] : ["Nome", "Contato", "Cidade", "Obs.", ""]}>
          {rows.map((r) => (
            <tr key={String(r.id)}>
              <Td className="font-semibold">{r.name}</Td>
              {tab === "clientes" ? (<><Td className="font-mono text-xs">{r.whatsapp ?? "—"}</Td><Td>{r.email ?? "—"}</Td></>) : (<Td>{r.contact ?? "—"}</Td>)}
              <Td>{r.city ?? "—"}</Td>
              <Td className="max-w-xs truncate text-muted">{r.notes ?? "—"}</Td>
              {editLink(r)}
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
