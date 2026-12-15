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
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".pdf": "application/pdf",
  ".webm": "audio/webm",
  ".m4a": "audio/mp4",
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = "dist/client";
  const portFlag = process.argv.indexOf("--port");
  const port = portFlag > 0 ? Number(process.argv[portFlag + 1]) : 4321;
  const exists = (p: string) => existsSync(join(root, p)) && statSync(join(root, p)).isFile();
  createServer((req, res) => {
    const { file, status } = resolveStatic(req.url ?? "/", exists);
    res.writeHead(status, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" });
    res.end(readFileSync(join(root, file)));
  }).listen(port, () => console.log(`dist/client en http://localhost:${port}`));
}
