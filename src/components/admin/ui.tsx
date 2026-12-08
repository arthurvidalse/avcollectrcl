import Link from "next/link";

export const field =
  "w-full rounded-md border border-line bg-ink px-3 py-2 text-sm text-fg focus:border-amber focus:outline-none";

export function AdminHeader({ title, desc, action }: { title: string; desc?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl font-extrabold">{title}</h1>
        {desc && <p className="mt-1 text-sm text-muted">{desc}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ title, children, href, cta }: { title: string; children?: React.ReactNode; href?: string; cta?: string }) {
  return (
    <div className="rounded-lg border border-dashed border-line bg-surface/30 px-6 py-14 text-center">
      <p className="font-display text-xl font-bold">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-sm text-muted">{children}</div>}
      {href && cta && <Link href={href} className="btn-stamp mt-6 text-sm">{cta}</Link>}
    </div>
  );
}

export function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full text-left text-sm">
        <thead className="bg-surface text-muted">
          <tr>{head.map((h) => <th key={h} className="tag-mono whitespace-nowrap px-4 py-3 font-normal">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <td className={`whitespace-nowrap px-4 py-3 ${className}`}>{children}</td>;
}

export function NextStage({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-lg border border-dashed border-amber/40 bg-amber/5 p-6">
      <p className="tag-mono text-amber">em construção · próxima etapa</p>
      <p className="mt-2 font-display text-xl font-bold">{title}</p>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
        {items.map((i) => <li key={i}>{i}</li>)}
      </ul>
    </div>
  );
}

export function ErrorNote({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mb-6 rounded-md border border-vermilion/50 bg-vermilion/10 p-3 text-sm text-vermilion" role="alert">{message}</p>;
}
