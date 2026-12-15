import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BROWSER_FLOOR, browserFloor } from "../../browser-floor.mjs";

// Lee los targets de la tabla "Supported browser floor" de DOC-50 §31.
function documentedFloor(): string[] {
  const dir = "docs/04-technical-architecture";
  const file = readdirSync(dir).find((name) => name.startsWith("DOC-50-"));
  if (!file) throw new Error("DOC-50 not found");
  const text = readFileSync(join(dir, file), "utf8");
  const section = text.split("### Supported browser floor")[1]?.split(/\n#{2,3} /)[0] ?? "";
  return [...section.matchAll(/^\|[^|]+\|[^|]+\| `([a-z]+[\d.]+)` \|$/gm)].map((m) => m[1] ?? "");
}

type Hooks = {
  configEnvironment: (name: string, config: object, env: { command: string }) => unknown;
  configResolved: (config: {
    environments: Record<string, { build: { target: unknown } }>;
  }) => void;
};
const plugin = browserFloor() as unknown as Hooks;

describe("browser floor", () => {
  it("matches the floor documented in DOC-50", () => {
    expect(documentedFloor()).toEqual(BROWSER_FLOOR);
  });

  it("is the Vite 8 baseline-widely-available set", () => {
    expect(BROWSER_FLOOR).toEqual(["chrome111", "edge111", "firefox114", "safari16.4", "ios16.4"]);
  });

  it("replaces the client build target, and only the client build", () => {
    // Vite fusiona los arreglos: devolver el target lo sumaría al "esnext" de Astro.
    const client = { build: { target: "esnext" } };
    plugin.configEnvironment("client", client, { command: "build" });
    expect(client.build.target).toEqual(BROWSER_FLOOR);

    const ssr = { build: { target: "esnext" } };
    plugin.configEnvironment("ssr", ssr, { command: "build" });
    expect(ssr.build.target).toBe("esnext");

    const dev = { build: { target: "esnext" } };
    plugin.configEnvironment("client", dev, { command: "serve" });
    expect(dev.build.target).toBe("esnext");
  });

  it("fails the build when the effective client target drifts from the floor", () => {
    const resolved = (target: unknown) => ({ environments: { client: { build: { target } } } });
    expect(() => plugin.configResolved(resolved([...BROWSER_FLOOR]))).not.toThrow();
    expect(() => plugin.configResolved(resolved("esnext"))).toThrow(/DOC-50/);
  });
});
