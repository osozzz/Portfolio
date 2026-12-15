// @ts-check
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import vercel from "@astrojs/vercel";
import { serverBoundary } from "./server-boundary.mjs";
import { browserFloor } from "./browser-floor.mjs";

// Salida estática por defecto; el adaptador queda listo para rutas bajo demanda (ADR-004).
export default defineConfig({
  site: "https://alejosorno.space",
  integrations: [react()],
  adapter: vercel(),
  vite: { plugins: [serverBoundary(), browserFloor()] },
});
