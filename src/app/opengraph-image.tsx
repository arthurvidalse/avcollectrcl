import { ImageResponse } from "next/og";
import { Brand, C, OG_SIZE, ogFonts } from "@/lib/og/theme";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "AV Collectr · cartas avulsas de Pokémon TCG";

// Prévia padrão do site (home, catálogo e demais páginas): um "fichário" 3×3.
export default async function Image() {
  const slots = Array.from({ length: 9 });
  const holo = ["#F5B83D", "#E5533D", "#7FE3D3", "#B9A6FF"];
  return new ImageResponse(
    (
      <div style={{ ...OG_SIZE, display: "flex", background: C.ink, color: C.fg, fontFamily: "Manrope", padding: 60, gap: 60 }}>
        <div style={{ display: "flex", position: "absolute", top: 0, left: 0, width: 1200, height: 8, background: C.amber }} />
        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center" }}>
          <Brand size={40} />
          <div style={{ display: "flex", fontSize: 64, fontWeight: 800, fontFamily: "Bricolage", lineHeight: 1.05, marginTop: 40 }}>Cartas avulsas de Pokémon TCG</div>
          <div style={{ display: "flex", fontSize: 30, color: C.muted, marginTop: 24, lineHeight: 1.35 }}>Fotos reais, condição avaliada carta a carta e conversa direta pelo WhatsApp.</div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", width: 400, gap: 12, alignContent: "center", padding: 18, borderRadius: 16, background: C.surface, border: `2px solid ${C.line}` }}>
          {slots.map((_, i) => (
            <div key={i} style={{
              display: "flex", width: 108, height: 151, borderRadius: 8, border: `2px solid ${i === 4 ? C.amber : C.line}`,
              background: i % 4 === 0 ? `linear-gradient(135deg, ${holo[i % 4]}33, ${holo[(i + 1) % 4]}33)` : C.ink,
            }} />
          ))}
        </div>
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
