import { describe, expect, it } from "vitest";
import { resolveStatic } from "../../scripts/serve-static.ts";

// Imita cómo Vercel sirve la salida estática: /x → x/index.html o x.html; lo demás, 404.html con 404.
const files = new Set(["en/index.html", "es/index.html", "404.html", "_astro/a.css"]);
const exists = (path: string) => files.has(path);

describe("resolveStatic", () => {
  it("maps clean URLs to their HTML file", () => {
    expect(resolveStatic("/en", exists)).toEqual({ file: "en/index.html", status: 200 });
    expect(resolveStatic("/es/", exists)).toEqual({ file: "es/index.html", status: 200 });
    expect(resolveStatic("/_astro/a.css?v=1", exists)).toEqual({
      file: "_astro/a.css",
      status: 200,
    });
  });

  it("serves the 404 page with status 404 for unknown paths", () => {
    expect(resolveStatic("/fr", exists)).toEqual({ file: "404.html", status: 404 });
  });

  it("never resolves outside the served folder", () => {
    expect(resolveStatic("/../package.json", exists)).toEqual({ file: "404.html", status: 404 });
    expect(resolveStatic("/%2e%2e/%2e%2e/secret", exists)).toEqual({
      file: "404.html",
      status: 404,
    });
  });
});
