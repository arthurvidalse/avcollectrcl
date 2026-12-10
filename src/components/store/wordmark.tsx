import Image from "next/image";
import Link from "next/link";

/** Logotipo tipográfico: selo "AV" em formato de carta com borda holográfica. */
export function Wordmark({ name = "AV Collectr", className = "" }: { name?: string; className?: string }) {
  const [first, ...rest] = name.split(" ");
  const hasMonogram = first.length <= 3 && rest.length > 0;
  return (
    <Link href="/" className={`group inline-flex items-center gap-2.5 ${className}`} aria-label={`${name} — início`}>
      <Image src="/logo-av.webp" alt="" width={40} height={40} className="h-10 w-10 -rotate-6 rounded-full border-2 border-[#0b0e1c] shadow-[2px_2px_0_0_var(--color-azure)] transition-transform duration-300 group-hover:rotate-0" />
      <span className="font-display text-xl font-extrabold tracking-tight text-fg">
        {hasMonogram ? <><span className="text-sun">{first}</span> {rest.join(" ")}</> : name}
      </span>
    </Link>
  );
}
