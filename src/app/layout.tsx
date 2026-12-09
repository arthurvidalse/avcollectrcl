import type { Metadata, Viewport } from "next";
import { siteUrl } from "@/lib/og/site-url";
import { Bricolage_Grotesque, JetBrains_Mono, Manrope } from "next/font/google";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["500", "700", "800"],
});
const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});
const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  openGraph: { type: "website", locale: "pt_BR", siteName: "AV Collectr" },
  twitter: { card: "summary_large_image" },
  title: {
    default: "AV Collectr · Cartas avulsas de Pokémon TCG",
    template: "%s · AV Collectr",
  },
  description:
    "Cartas avulsas de Pokémon TCG com fotos reais, condição avaliada carta a carta e atendimento direto pelo WhatsApp.",
};

export const viewport: Viewport = {
  themeColor: "#0F1220",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${bricolage.variable} ${manrope.variable} ${jetbrains.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
