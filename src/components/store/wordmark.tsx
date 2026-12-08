import Link from "next/link";

/** Logotipo tipográfico: selo "AV" em formato de carta com borda holográfica. */
export function Wordmark({ name = "AV Collectr", className = "" }: { name?: string; className?: string }) {
  const [first, ...rest] = name.split(" ");
  const hasMonogram = first.length <= 3 && rest.length > 0;
  return (
    <Link href="/" className={`group inline-flex items-center gap-2.5 ${className}`} aria-label={`${name} — início`}>
      {hasMonogram && (
        <span className="relative grid h-9 w-[26px] -rotate-6 place-items-center rounded-[3px] bg-ink p-[1.5px] transition-transform duration-300 group-hover:rotate-0">
          <span className="absolute inset-0 rounded-[3px] bg-[linear-gradient(140deg,var(--color-holo-1),var(--color-holo-2),var(--color-holo-3),var(--color-holo-4))]" />
          <span className="relative grid h-full w-full place-items-center rounded-[2px] bg-ink font-display text-[11px] font-extrabold text-amber">
            {first}
          </span>
        </span>
      )}
      <span className="font-display text-xl font-extrabold tracking-tight text-fg">
        {hasMonogram ? rest.join(" ") : name}
      </span>
    </Link>
  );
}
