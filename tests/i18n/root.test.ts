import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";
import * as Root from "../../src/pages/index.ts";

// La raíz solo negocia y redirige (DOC-10 §3A). El contenedor usa el parser real de cookies de Astro.
async function root(headers: Record<string, string>) {
  const container = await AstroContainer.create();
  return container.renderToResponse(Root as never, {
    routeType: "endpoint",
    request: new Request("https://alejosorno.space/", { headers }),
  });
}

describe("root locale negotiation", () => {
  it("redirects with 307 to the cookie locale, private and uncacheable", async () => {
    const res = await root({ cookie: "portfolio_locale=es", "accept-language": "en-US" });
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("/es");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("vary")).toBe("Cookie, Accept-Language");
  });

  it("decodes the cookie like a browser sends it and ignores invalid values", async () => {
    expect((await root({ cookie: "portfolio_locale=%65s" })).headers.get("location")).toBe("/es");
    const tampered = await root({ cookie: "portfolio_locale=fr", "accept-language": "es" });
    expect(tampered.headers.get("location")).toBe("/es");
    const evil = await root({ cookie: "portfolio_locale=%2F%2Fevil.com" });
    expect(evil.headers.get("location")).toBe("/en");
  });

  it("uses Accept-Language without a cookie and falls back to English", async () => {
    expect((await root({ "accept-language": "es-CO,es;q=0.9" })).headers.get("location")).toBe(
      "/es",
    );
    expect((await root({})).headers.get("location")).toBe("/en");
  });
});
