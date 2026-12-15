// @ts-check
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import vercel from "@astrojs/vercel";
import { serverBoundary } from "./server-boundary.mjs";
import { browserFloor } from "./browser-floor.mjs";

// Salida estática por defecto; el adaptador queda listo para rutas bajo demanda (ADR-004).
export default defineConfig({
  site: "https://alejosorno.space",
  // Una sola forma de cada URL, la canónica sin barra final (DOC-10 §10).
  trailingSlash: "never",
  // Idiomas con prefijo siempre; la raíz negocia por su cuenta (DOC-10 §3A, DOC-42 §51).
  i18n: {
    locales: ["en", "es"],
    defaultLocale: "en",
    routing: { prefixDefaultLocale: true, redirectToDefaultLocale: false },
  },
  integrations: [react()],
  adapter: vercel(),
  vite: { plugins: [serverBoundary(), browserFloor()] },
});
