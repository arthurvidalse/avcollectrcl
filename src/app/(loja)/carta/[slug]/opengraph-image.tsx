import { ImageResponse } from "next/og";
import { getCardBySlug } from "@/lib/data/catalog";
import { formatBRL } from "@/lib/format";
import { Brand, C, OG_SIZE, ogFonts, photoDataUrl } from "@/lib/og/theme";
import { photoUrl } from "@/lib/supabase/env";
import { CONDITION_INFO, LANGUAGE_LABEL } from "@/lib/types";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Carta à venda na AV Collectr";

const STATUS = {
  disponivel: { text: "Disponível", color: C.ok },
  reservado: { text: "Reservada", color: C.amber },
  vendido: { text: "Vendida", color: C.muted },
} as const;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const card = await getCardBySlug(slug);
  if (!card) {
    return new ImageResponse(
      <div style={{ ...OG_SIZE, display: "flex", alignItems: "center", justifyContent: "center", background: C.ink }}><Brand size={64} /></div>,
      { ...size, fonts: await ogFonts() },
    );
  }
  const photo = card.photos[0] ? await photoDataUrl(photoUrl(card.photos[0]), 390, 546) : null;
  const status = STATUS[card.public_status as keyof typeof STATUS] ?? STATUS.disponivel;
  const name = card.card_name + (card.variant ? ` (${card.variant})` : "");
  const meta = [card.set_code, card.card_number].filter(Boolean).join(" · ");
  return new ImageResponse(
    (
      <div style={{ ...OG_SIZE, display: "flex", background: C.ink, color: C.fg, fontFamily: "Manrope", padding: 42, gap: 56 }}>
        <div style={{ display: "flex", position: "absolute", top: 0, left: 0, width: 1200, height: 8, background: C.amber }} />
        <div style={{
          display: "flex", width: 390, height: 546, borderRadius: 18, overflow: "hidden", background: C.surface,
          border: `2px solid ${C.line}`, alignItems: "center", justifyContent: "center", flexShrink: 0,
        }}>
          {photo
            ? <img src={photo} width={390} height={546} style={{ objectFit: "cover" }} alt="" />
            : <Brand size={48} />}
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, paddingTop: 20 }}>
          <div style={{ display: "flex", fontSize: 24, color: C.muted, letterSpacing: 3 }}>{meta.toUpperCase()}</div>
          <div style={{ display: "flex", fontSize: name.length > 22 ? 56 : 68, fontWeight: 800, fontFamily: "Bricolage", lineHeight: 1.05, marginTop: 14 }}>{name}</div>
          {card.set_name && <div style={{ display: "flex", fontSize: 28, color: C.muted, marginTop: 14 }}>{card.set_name}</div>}
          <div style={{ display: "flex", gap: 12, marginTop: 26 }}>
            {[`${card.condition} · ${CONDITION_INFO[card.condition].label}`, LANGUAGE_LABEL[card.language]].map((t) => (
              <div key={t} style={{ display: "flex", fontSize: 22, padding: "8px 16px", borderRadius: 999, border: `2px solid ${C.line}`, color: C.fg }}>{t}</div>
            ))}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 22, marginTop: 34 }}>
            <div style={{ display: "flex", fontSize: 76, fontWeight: 800, fontFamily: "Bricolage", color: C.vermilion }}>{formatBRL(card.sale_price)}</div>
            <div style={{ display: "flex", fontSize: 24, fontWeight: 700, color: status.color, border: `2px solid ${status.color}`, borderRadius: 8, padding: "6px 14px" }}>{status.text}</div>
          </div>
          <div style={{ display: "flex", flex: 1 }} />
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <Brand size={30} />
            <div style={{ display: "flex", fontSize: 22, color: C.muted }}>foto real da carta</div>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
