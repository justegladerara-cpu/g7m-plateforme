import type { NextConfig } from "next";

// Version Cloudflare : NEXT_PUBLIC_TARGET=cloudflare et NEXT_PUBLIC_BASE_PATH=/rh/paie (module Ressources humaines de GroupSystem).
const cloudflare = process.env.NEXT_PUBLIC_TARGET === "cloudflare";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || undefined;

const nextConfig: NextConfig = {
  ...(basePath ? { basePath } : {}),
  serverExternalPackages: cloudflare ? [] : ["@electric-sql/pglite", "pg"],
  // Sur Cloudflare, PostgreSQL (pg / PGlite) n'est jamais chargé : on l'exclut du paquet.
  ...(cloudflare ? { outputFileTracingExcludes: { "*": ["node_modules/pg/**", "node_modules/pg-*/**", "node_modules/@electric-sql/**", "data/**", "data-3100/**", "bibliotheque/**"] } } : {}),
  ...(cloudflare ? { turbopack: { resolveAlias: { pg: "./src/server/empty-module.ts", "@electric-sql/pglite": "./src/server/empty-module.ts" } } } : {}),
  devIndicators: false,
  poweredByHeader: false,
};

export default nextConfig;