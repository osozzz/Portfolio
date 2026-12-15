import { definePreview } from "@storybook/react-vite";
import "../src/styles/tokens.css";

// Modos del sistema (DOC-42 §Storybook): tema, idioma, movimiento y transparencia.
// El decorador los aplica en <html> igual que lo hará el sitio.
export default definePreview({
  addons: [],
  globalTypes: {
    theme: {
      description: "Tema",
      toolbar: { title: "Theme", icon: "mirror", items: ["light", "dark"], dynamicTitle: true },
    },
    locale: {
      description: "Idioma",
      toolbar: { title: "Locale", icon: "globe", items: ["es", "en"], dynamicTitle: true },
    },
    motion: {
      description: "Movimiento",
      toolbar: { title: "Motion", icon: "play", items: ["full", "reduced"], dynamicTitle: true },
    },
    transparency: {
      description: "Transparencia",
      toolbar: {
        title: "Transparency",
        icon: "contrast",
        items: ["full", "reduced", "off"],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: "light", locale: "es", motion: "full", transparency: "full" },
  decorators: [
    (Story, { globals }) => {
      const root = document.documentElement;
      root.dataset["theme"] = globals["theme"];
      root.dataset["motion"] = globals["motion"];
      root.dataset["transparency"] = globals["transparency"];
      root.lang = globals["locale"];
      document.body.style.background = "var(--color-canvas)";
      document.body.style.color = "var(--color-ink-primary)";
      document.body.style.font = "var(--text-body)";
      return <Story />;
    },
  ],
  parameters: {
    layout: "centered",
    // Modos de ancho de DOC-38 §7.
    viewport: {
      options: {
        compact: { name: "Compact", styles: { width: "390px", height: "844px" }, type: "mobile" },
        medium: { name: "Medium", styles: { width: "834px", height: "1112px" }, type: "tablet" },
        expanded: {
          name: "Expanded",
          styles: { width: "1280px", height: "800px" },
          type: "desktop",
        },
        wide: { name: "Wide", styles: { width: "1728px", height: "1117px" }, type: "desktop" },
      },
    },
  },
});
