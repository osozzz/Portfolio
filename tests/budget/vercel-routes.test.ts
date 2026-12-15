import { describe, expect, it } from "vitest";
import { checkVercelRoutes } from "../../scripts/check-routes.ts";

// La raíz negocia en Vercel; si un cambio la vuelve estática, el e2e no lo notaría (DOC-10 §3A).
const good = [
  { src: "^/(.*)/$", headers: { Location: "/$1" }, status: 308 },
  { handle: "filesystem" },
  { src: "^/$", dest: "_render" },
  { src: "^/.*$", dest: "/404.html", status: 404 },
];

describe("checkVercelRoutes", () => {
  it("accepts a root rendered on demand and a 404 catch-all", () => {
    expect(checkVercelRoutes({ routes: good }, ["en/index.html", "404.html"])).toEqual([]);
  });

  it("fails when the root is served as a static file", () => {
    expect(checkVercelRoutes({ routes: good }, ["index.html", "404.html"])).toEqual([
      "static/index.html exists: the root would skip locale negotiation",
    ]);
  });

  it("fails when the root is not routed to the function or there is no 404 catch-all", () => {
    expect(checkVercelRoutes({ routes: [{ handle: "filesystem" }] }, ["404.html"])).toEqual([
      "^/$ is not routed to the on-demand function",
      "no catch-all route serves /404.html with status 404",
    ]);
  });
});
