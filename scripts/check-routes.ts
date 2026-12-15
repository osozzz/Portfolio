// Revisa la salida de Vercel: la raíz debe negociar el idioma bajo demanda y lo desconocido debe dar 404
// (DOC-10 §3A). Las pruebas de navegador no lo ven porque sirven dist/client sin Vercel.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

type Route = { src?: string; dest?: string; status?: number; handle?: string };

export function checkVercelRoutes(config: { routes: Route[] }, staticFiles: string[]): string[] {
  const errors: string[] = [];
  if (staticFiles.includes("index.html")) {
    errors.push("static/index.html exists: the root would skip locale negotiation");
  }
  if (!config.routes.some((r) => r.src === "^/$" && r.dest === "_render")) {
    errors.push("^/$ is not routed to the on-demand function");
  }
  if (!config.routes.some((r) => r.src === "^/.*$" && r.dest === "/404.html" && r.status === 404)) {
    errors.push("no catch-all route serves /404.html with status 404");
  }
  return errors;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const out = ".vercel/output";
  if (!existsSync(join(out, "config.json"))) {
    console.error(".vercel/output not found: run pnpm build first");
    process.exit(1);
  }
  const config = JSON.parse(readFileSync(join(out, "config.json"), "utf8")) as { routes: Route[] };
  const errors = checkVercelRoutes(config, readdirSync(join(out, "static")));
  errors.forEach((e) => console.error(`- ${e}`));
  if (errors.length > 0) process.exit(1);
  console.log("Vercel routes OK: / negotiates on demand, unknown paths are 404.");
}
