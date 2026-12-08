import Image from "next/image";
import Link from "next/link";
import { photoUrl } from "@/lib/supabase/env";
import type { CatalogCard } from "@/lib/types";
import { CardTilt } from "./card-tilt";
import { EmptyCard } from "./card-tile";

/**
 * Página de fichário 3×3 (o conceito da loja). Cartas reais entram nos
 * bolsos; bolsos sem carta mostram a moldura própria da loja.
 */
export function BinderPage({ cards }: { cards: CatalogCard[] }) {
  const slots = Array.from({ length: 9 }, (_, i) => cards[i] ?? null);
  return (
    <div className="relative mx-auto w-full max-w-[300px] sm:max-w-[400px] lg:max-w-[460px]">
      <div className="holo-halo absolute -inset-10 rounded-full" aria-hidden />
      <div className="relative rotate-[-3deg] rounded-[14px] border border-line bg-surface p-3 pl-9 shadow-[0_40px_80px_-30px_rgb(0_0_0_/_0.9)] sm:p-4 sm:pl-11">
        {/* argolas */}
        <div className="absolute inset-y-0 left-2.5 flex flex-col justify-around py-10 sm:left-3.5" aria-hidden>
          {[0, 1, 2].map((i) => (
            <span key={i} className="h-4 w-4 rounded-full border border-line bg-ink shadow-[inset_0_2px_3px_rgb(0_0_0_/_0.6)]" />
          ))}
        </div>
        <div className="mb-3 flex items-center justify-between px-0.5">
          <span className="tag-mono text-[10px] text-muted">Fichário · pág. 01</span>
          <span className="tag-mono text-[10px] text-amber">{cards.length > 0 ? `${cards.length} em destaque` : "estoque chegando"}</span>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
          {slots.map((card, i) => (
            <div key={card?.id ?? `slot-${i}`} className="pocket p-1 sm:p-1.5">
              {card ? (
                <Link href={`/carta/${card.slug}`} aria-label={card.card_name} className="block">
                  <CardTilt className="relative">
                    {card.photos[0] ? (
                      <div className="card-frame bg-ink">
                        <Image
                          src={photoUrl(card.photos[0])}
                          alt={card.card_name}
                          fill
                          sizes="140px"
                          priority={i < 3}
                          className="object-cover"
                        />
                      </div>
                    ) : (
                      <EmptyCard label={card.card_number} />
                    )}
                    <span className="holo rounded-[4.5%/3.2%]" />
                  </CardTilt>
                </Link>
              ) : (
                <EmptyCard label={`slot ${String(i + 1).padStart(2, "0")}`} className="opacity-70" />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
