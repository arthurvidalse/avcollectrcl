import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : null;

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Fontes das imagens de prévia (lidas do disco em tempo de execução).
  outputFileTracingIncludes: {
    "/opengraph-image": ["./src/lib/og/fonts/*.ttf"],
    "/carta/[slug]/opengraph-image": ["./src/lib/og/fonts/*.ttf"],
    "/carta/[slug]/opengraph-image-*": ["./src/lib/og/fonts/*.ttf"],
  },
  images: {
    remotePatterns: [
      supabaseUrl
        ? {
            protocol: supabaseUrl.protocol.replace(":", "") as "http" | "https",
            hostname: supabaseUrl.hostname,
            port: supabaseUrl.port,
            pathname: "/storage/v1/object/public/**",
          }
        : { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
    ],
    // Supabase local (desenvolvimento) roda em 127.0.0.1
    dangerouslyAllowLocalIP: supabaseUrl?.hostname === "127.0.0.1" || supabaseUrl?.hostname === "localhost",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
