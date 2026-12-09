import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Peças visuais das imagens de prévia (1200×630), no estilo do site.
export const OG_SIZE = { width: 1200, height: 630 };
export const C = {
  ink: "#0F1220", surface: "#181C2E", line: "#2A2F47", fg: "#F4F1E8", muted: "#9AA0B8",
  amber: "#F5B83D", vermilion: "#E5533D", ok: "#4ADE80",
};

export function Brand({ size = 30 }: { size?: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "center", width: size * 1.3, height: size * 1.7,
        borderRadius: 6, border: `3px solid ${C.amber}`, color: C.amber, fontSize: size * 0.55, fontWeight: 800,
      }}>AV</div>
      <div style={{ display: "flex", fontSize: size, fontWeight: 800, fontFamily: "Bricolage", color: C.fg }}>Collectr</div>
    </div>
  );
}

/** Fontes do site em arquivos estáticos (o gerador de imagem não lê fontes variáveis). */
export async function ogFonts() {
  const dir = join(process.cwd(), "src/lib/og/fonts");
  const [display, body, bodyBold] = await Promise.all([
    readFile(join(dir, "bricolage-800.ttf")),
    readFile(join(dir, "manrope-500.ttf")),
    readFile(join(dir, "manrope-700.ttf")),
  ]);
  return [
    { name: "Bricolage", data: display, weight: 800 as const, style: "normal" as const },
    { name: "Manrope", data: body, weight: 500 as const, style: "normal" as const },
    { name: "Manrope", data: bodyBold, weight: 700 as const, style: "normal" as const },
  ];
}

/**
 * Baixa a foto e entrega como JPEG em data URL. As fotos são salvas em WebP,
 * formato que o gerador de imagem não desenha, então convertemos com sharp
 * (já recortada no tamanho do quadro, 2× para ficar nítida).
 */
export async function photoDataUrl(url: string, width: number, height: number): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const input = Buffer.from(await res.arrayBuffer());
    const { default: sharp } = await import("sharp");
    const jpg = await sharp(input).rotate().resize(width * 2, height * 2, { fit: "cover" }).jpeg({ quality: 82 }).toBuffer();
    return `data:image/jpeg;base64,${jpg.toString("base64")}`;
  } catch (e) {
    console.error("og photo", e instanceof Error ? e.message : e);
    return null;
  }
}
