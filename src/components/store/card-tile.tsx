import Image from "next/image";
import Link from "next/link";
import { formatBRL } from "@/lib/format";
import { photoUrl } from "@/lib/supabase/env";
import type { CatalogCard } from "@/lib/types";
import { ConditionBadge, StatusBadge } from "./badges";
import { CardTilt } from "./card-tilt";

export function catalogLabel(c: Pick<CatalogCard, "set_code" | "card_number" | "condition" | "language">) {
  return [c.set_code, c.card_number, c.condition, c.language].filter(Boolean).join(" · ");
}

/** Moldura de carta sem foto, com o padrão próprio da loja. */
export function EmptyCard({ label, className = "" }: { label?: string; className?: string }) {
  return (
    <div className={`card-frame card-empty @container ${className}`}>
      <div className="absolute inset-0 grid place-items-center">
        <span className="font-display text-[26cqw] font-extrabold text-transparent [-webkit-text-stroke:1px_rgb(154_160_184_/_0.45)]">
          AV
        </span>
      </div>
      {label && (
        <span className="tag-mono absolute inset-x-0 bottom-[11%] text-center text-[max(8px,5.5cqw)] text-muted/80">{label}</span>
      )}
    </div>
  );
}

export function CardImage({ card, priority = false, sizes }: { card: CatalogCard; priority?: boolean; sizes?: string }) {
  const first = card.photos[0];
  if (!first) return <EmptyCard label="sem foto" />;
  return (
    <div className="card-frame bg-surface">
      <Image
        src={photoUrl(first)}
        alt={`${card.card_name} ${card.card_number}`}
        fill
        priority={priority}
        sizes={sizes ?? "(min-width: 1024px) 22vw, 45vw"}
        className="object-cover"
      />
    </div>
  );
}

export function CardTile({ card, priority = false }: { card: CatalogCard; priority?: boolean }) {
  const sold = card.public_status !== "disponivel";
  return (
    <Link href={`/carta/${card.slug}`} className="group block focus-visible:outline-none">
      <CardTilt className="relative">
        <div className={sold ? "opacity-60 grayscale-[40%]" : ""}>
          <CardImage card={card} priority={priority} />
        </div>
        <span className="holo rounded-[4.5%/3.2%]" />
        <ConditionBadge condition={card.condition} className="absolute left-2 top-2 z-10" />
      </CardTilt>
      <div className="mt-3 space-y-1.5 px-0.5">
        <p className="tag-mono truncate text-[10.5px] text-muted">{catalogLabel(card)}</p>
        <h3 className="truncate font-display text-[15px] font-bold leading-tight text-fg group-hover:text-amber">
          {card.card_name}
          {card.variant ? <span className="font-sans font-medium text-muted"> · {card.variant}</span> : null}
        </h3>
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[15px] font-bold text-vermilion">{formatBRL(card.sale_price)}</span>
          {sold ? <StatusBadge status={card.public_status} /> : (
            <span className="tag-mono text-[10px] text-muted">{card.qty_available} un.</span>
          )}
        </div>
      </div>
    </Link>
  );
}
