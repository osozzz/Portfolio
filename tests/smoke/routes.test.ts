import { getContainerRenderer } from "@astrojs/react/container-renderer";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { loadRenderers } from "astro:container";
import { describe, expect, it } from "vitest";
import ContactPage, {
  getStaticPaths as contactPaths,
} from "../../src/pages/[locale]/contact.astro";
import ProjectPage, {
  getStaticPaths as projectPaths,
} from "../../src/pages/[locale]/projects/[slug].astro";

type Page = Parameters<Awaited<ReturnType<typeof AstroContainer.create>>["renderToString"]>[0];

async function render(page: unknown, params: Record<string, string>, path: string) {
  const container = await AstroContainer.create({
    renderers: await loadRenderers([getContainerRenderer()]),
  });
  return container.renderToString(page as Page, {
    params,
    request: new Request(`https://alejosorno.space${path}`),
  });
}

const cases = [
  ["en", "Sample project", "Contact"],
  ["es", "Proyecto de muestra", "Contacto"],
] as const;

describe("project detail and contact routes", () => {
  it("generates one project and one contact page per locale, nothing else", () => {
    expect(projectPaths().map((p) => p.params)).toEqual([
      { locale: "en", slug: "sample-project" },
      { locale: "es", slug: "sample-project" },
    ]);
    expect(contactPaths().map((p) => p.params)).toEqual([{ locale: "en" }, { locale: "es" }]);
  });

  it.each(cases)(
    "renders /%s project detail with its own canonical and nav",
    async (locale, title) => {
      const html = await render(
        ProjectPage,
        { locale, slug: "sample-project" },
        `/${locale}/projects/sample-project`,
      );
      expect(html).toMatch(new RegExp(`<h1[^>]*>${title}</h1>`));
      expect(html).toContain(
        `rel="canonical" href="https://alejosorno.space/${locale}/projects/sample-project"`,
      );
      expect(html).toContain(
        'hreflang="es" href="https://alejosorno.space/es/projects/sample-project"',
      );
      expect(html).toMatch(/<main id="content" tabindex="-1"/);
      expect(html).toMatch(
        /<a [^>]*aria-current="page"[^>]*href="\/\w\w\/projects\/sample-project"|<a [^>]*href="\/\w\w\/projects\/sample-project"[^>]*aria-current="page"/,
      );
    },
  );

  it.each(cases)("renders /%s contact as a stub with its heading", async (locale, _t, heading) => {
    const html = await render(ContactPage, { locale }, `/${locale}/contact`);
    expect(html).toMatch(new RegExp(`<h1[^>]*>${heading}</h1>`));
    expect(html).toContain(`rel="canonical" href="https://alejosorno.space/${locale}/contact"`);
    expect(html).toMatch(
      new RegExp(
        `href="/${locale}/contact"[^>]*aria-current="page"|aria-current="page"[^>]*href="/${locale}/contact"`,
      ),
    );
  });
});
