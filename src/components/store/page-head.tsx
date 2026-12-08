export function PageHead({ kicker, title, children }: { kicker: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="relative overflow-hidden border-b border-line/60">
      <div className="dot-grid absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden />
      <div className="relative mx-auto max-w-7xl px-5 pb-10 pt-14 lg:px-8">
        <p className="tag-mono mb-4 text-amber">{kicker}</p>
        <h1 className="font-display text-4xl font-extrabold sm:text-5xl">{title}</h1>
        {children && <div className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">{children}</div>}
      </div>
    </div>
  );
}

/** Texto de política vindo do banco, respeitando quebras de linha. */
export function PolicyText({ text, fallback }: { text: string | null; fallback: string }) {
  const content = text?.trim() ? text : fallback;
  return (
    <div className="space-y-4 leading-relaxed text-muted">
      {content.split(/\n{2,}/).map((p, i) => (
        <p key={i} className="whitespace-pre-line">{p}</p>
      ))}
    </div>
  );
}
