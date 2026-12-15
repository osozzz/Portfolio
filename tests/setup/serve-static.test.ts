import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { contentType, resolveStatic, serveStatic } from "../../scripts/serve-static.ts";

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

describe("serveStatic", () => {
  it("listens only on localhost and answers 404 even without a 404.html", async () => {
    const root = mkdtempSync(join(tmpdir(), "static-"));
    writeFileSync(join(root, "a.txt"), "hi");
    const server = serveStatic(root, 0);
    await new Promise((resolve) => server.once("listening", resolve));
    try {
      const { address, port } = server.address() as AddressInfo;
      expect(["127.0.0.1", "::1"]).toContain(address);
      const missing = await fetch(`http://localhost:${port}/nope`);
      expect(missing.status).toBe(404);
      const found = await fetch(`http://localhost:${port}/a.txt`);
      expect(found.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    } finally {
      server.close();
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("knows the MIME types the site uses", () => {
    expect(contentType("f.woff2")).toBe("font/woff2");
    expect(contentType("i.webp")).toBe("image/webp");
    expect(contentType("favicon.ico")).toBe("image/x-icon");
    expect(contentType("sitemap.xml")).toBe("application/xml");
    expect(contentType("robots.txt")).toBe("text/plain; charset=utf-8");
    expect(contentType("blob.bin")).toBe("application/octet-stream");
  });
});
