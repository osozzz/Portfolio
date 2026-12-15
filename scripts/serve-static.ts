// Sirve la salida estática del build para las pruebas de navegador, como la sirve Vercel.
// astro preview no funciona con el adaptador de Vercel desde que la raíz es bajo demanda;
// esa redirección se prueba aparte (tests/i18n/root.test.ts).
// Uso: node scripts/serve-static.ts [--port 4322]
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

type Resolved = { file: string; status: 200 | 404 };

export function resolveStatic(url: string, exists: (path: string) => boolean): Resolved {
  let path: string;
  try {
    path = decodeURIComponent(new URL(url, "http://local").pathname);
  } catch {
    return { file: "404.html", status: 404 };
  }
  const clean = normalize(path)
    .replaceAll("\\", "/")
    .replace(/^\/+|\/+$/g, "");
  if (clean.startsWith("..")) return { file: "404.html", status: 404 };
  for (const candidate of [clean, `${clean}/index.html`, `${clean}.html`]) {
    if (candidate && exists(candidate)) return { file: candidate, status: 200 };
  }
  return { file: "404.html", status: 404 };
}

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".pdf": "application/pdf",
  ".webm": "audio/webm",
  ".m4a": "audio/mp4",
};

export const contentType = (file: string) => TYPES[extname(file)] ?? "application/octet-stream";

// Solo localhost: no expone dist/client a la red. Sin 404.html responde un 404 en texto plano.
export function serveStatic(root: string, port: number) {
  const exists = (p: string) => existsSync(join(root, p)) && statSync(join(root, p)).isFile();
  return createServer((req, res) => {
    const { file, status } = resolveStatic(req.url ?? "/", exists);
    if (!exists(file)) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found");
      return;
    }
    res.writeHead(status, { "Content-Type": contentType(file) });
    res.end(readFileSync(join(root, file)));
  }).listen(port, "localhost");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const portFlag = process.argv.indexOf("--port");
  const port = portFlag > 0 ? Number(process.argv[portFlag + 1]) : 4321;
  serveStatic("dist/client", port).on("listening", () =>
    console.log(`dist/client en http://localhost:${port}`),
  );
}
