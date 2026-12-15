import { defineMain } from "@storybook/react-vite/node";

// Storybook es herramienta de desarrollo y CI, nunca una ruta de producción (DOC-42, DOC-51 RDX-134).
export default defineMain({
  framework: "@storybook/react-vite",
  stories: ["../src/**/*.stories.tsx"],
  addons: ["@storybook/addon-docs"],
  // Sin telemetría: no mandamos datos de uso a terceros (ADR-008).
  core: { disableTelemetry: true, disableWhatsNewNotifications: true },
  async viteFinal(config) {
    const { mergeConfig } = await import("vite");
    const { default: react } = await import("@vitejs/plugin-react");
    // El proyecto no tiene vite.config propio (lo arma Astro), así que el plugin de React se agrega aquí.
    // publicDir: false: las historias no necesitan public/ (CV, credenciales, audio) en storybook-static.
    return mergeConfig(config, { plugins: [react()], publicDir: false });
  },
});
