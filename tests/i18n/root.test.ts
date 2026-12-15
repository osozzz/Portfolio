import { describe, expect, it } from "vitest";
import { GET } from "../../src/pages/index.ts";

// La raíz solo negocia y redirige (DOC-10 §3A); se prueba el endpoint sin servidor.
function root(headers: Record<string, string>) {
  const request = new Request("https://alejosorno.space/", { headers });
  const cookie = /(?:^|;\s*)portfolio_locale=([^;]*)/.exec(headers.cookie ?? "")?.[1];
  const cookies = {
    get: (name: string) => (name === "portfolio_locale" && cookie ? { value: cookie } : undefined),
  };
  return (GET as (ctx: unknown) => Response)({ request, cookies });
}

describe("root locale negotiation", () => {
  it("redirects with 307 to the cookie locale, private and uncacheable", () => {
    const res = root({ cookie: "portfolio_locale=es", "accept-language": "en-US" });
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("/es");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("vary")).toBe("Cookie, Accept-Language");
  });

  it("uses Accept-Language when the cookie is missing or invalid", () => {
    expect(root({ "accept-language": "es-CO,es;q=0.9" }).headers.get("location")).toBe("/es");
    expect(
      root({ cookie: "portfolio_locale=fr", "accept-language": "es" }).headers.get("location"),
    ).toBe("/es");
  });

  it("falls back to English", () => {
    expect(root({}).headers.get("location")).toBe("/en");
    expect(root({ cookie: "portfolio_locale=%2F%2Fevil.com" }).headers.get("location")).toBe("/en");
  });
});
