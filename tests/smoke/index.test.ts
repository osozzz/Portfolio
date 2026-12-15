import { getContainerRenderer } from "@astrojs/react/container-renderer";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { loadRenderers } from "astro:container";
import { describe, expect, it, vi } from "vitest";
import { loadCanonical } from "../../src/lib/server/canonical-file.ts";
import HomePage from "../../src/pages/[locale]/index.astro";
import NotFoundPage from "../../src/pages/404.astro";

// En Vitest getCollection llega vacío; la página lee los mismos YAML con el cargador validado.
vi.mock("../../src/lib/server/content.ts", () => ({
  getCanonical: async () => loadCanonical("content/canonical"),
}));

async function home(locale: "en" | "es") {
  const container = await AstroContainer.create({
    renderers: await loadRenderers([getContainerRenderer()]),
  });
  // Con getStaticPaths, Astro tipa las props de la página como never; el contenedor la renderiza igual.
  return container.renderToString(
    HomePage as unknown as Parameters<typeof container.renderToString>[0],
    {
      params: { locale },
      request: new Request(`https://alejosorno.space/${locale}`),
    },
  );
}

describe("pre-paint appearance bootstrap", () => {
  it("is the first script in <head> and runs on its own, with no helpers or globals", async () => {
    const html = await home("en");
    const head = html.slice(0, html.indexOf("</head>"));
    const scripts = [...head.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\b[^>]*>/gi)];
    expect(scripts.length).toBeGreaterThan(0);
    const code = scripts[0]![1]!;
    const attrs: Record<string, string> = {};
    const fakeDocument = {
      documentElement: {
        setAttribute: (k: string, v: string) => (attrs[k] = v),
        removeAttribute: (k: string) => delete attrs[k],
      },
    };
    const fakeWindow = {
      localStorage: { getItem: () => JSON.stringify({ v: 1, theme: "dark", motion: "reduced" }) },
      matchMedia: () => ({ matches: false }),
    };
    new Function("document", "window", code)(fakeDocument, fakeWindow);
    expect(attrs).toEqual({ "data-theme": "dark", "data-motion": "reduced" });
    expect(code).not.toContain("__applyAppearance");
  });
});

describe("home page per locale", () => {
  it.each(["en", "es"] as const)("renders /%s as static HTML in its language", async (locale) => {
    const html = await home(locale);
    expect(html).toContain("Alejandro Osorno");
    expect(html).toMatch(new RegExp(`<html[^>]*lang="${locale}"`));
    // Tres islas persistentes del shell (#106, #114): apariencia, música y escena 3D. El resto es HTML estático.
    const islands = [...html.matchAll(/<astro-island [^>]*component-export="(\w+)"/g)].map(
      (m) => m[1],
    );
    expect(islands.sort()).toEqual(["AppearanceControls", "MusicPlayer", "ThreeStage"]);
    // El lienzo solo existe en el cliente: en el HTML quedaría con style en línea (CSP) y three en el servidor.
    expect(html).not.toContain("<canvas");
    expect(html).toMatch(/<astro-island [^>]*component-export="ThreeStage"[^>]*client="idle"/);
    expect(html).not.toContain("is:inline");
    // El selector y el salto al contenido viven en un landmark (axe region).
    expect(html).toMatch(
      /<header>[\s\S]*href="#content"[\s\S]*data-locale-switch[\s\S]*<\/header>/,
    );
  });

  it("declares canonical, hreflang alternates and x-default (pointing to /en)", async () => {
    const html = await home("es");
    expect(html).toContain('<link rel="canonical" href="https://alejosorno.space/es"');
    expect(html).toContain(
      '<link rel="alternate" hreflang="en" href="https://alejosorno.space/en"',
    );
    expect(html).toContain(
      '<link rel="alternate" hreflang="es" href="https://alejosorno.space/es"',
    );
    expect(html).toContain(
      '<link rel="alternate" hreflang="x-default" href="https://alejosorno.space/en"',
    );
  });

  it("links to the same page in the other language", async () => {
    expect(await home("es")).toMatch(/<a[^>]*href="\/en"[^>]*>View in English<\/a>/);
    expect(await home("en")).toMatch(/<a[^>]*href="\/es"[^>]*>Ver en español<\/a>/);
  });
});

describe("not found page", () => {
  it("is bilingual, has no canonical and links to both homes", async () => {
    const container = await AstroContainer.create({
      renderers: await loadRenderers([getContainerRenderer()]),
    });
    const html = await container.renderToString(NotFoundPage);
    expect(html).toContain("Page not found");
    expect(html).toContain("No encontramos esta página");
    expect(html).toContain('href="/en"');
    expect(html).toContain('href="/es"');
    expect(html).not.toContain('rel="canonical"');
    // Sin idioma no hay aviso de música (solo saldría en inglés) ni escena 3D.
    expect(html).not.toMatch(/component-export="(MusicPlayer|ThreeStage)"/);
  });
});
