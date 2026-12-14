import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { checkVersions, ensureEnvLocal, stackRunning } from "../../scripts/setup.ts";

const expected = { nodeMajor: "26", pnpm: "12.23.0" };

describe("checkVersions", () => {
  it("accepts the pinned versions", () => {
    expect(checkVersions({ node: "v26.13.1", pnpm: "12.23.0" }, expected)).toEqual([]);
  });

  it("names the expected Node major", () => {
    const errors = checkVersions({ node: "v24.1.0", pnpm: "12.23.0" }, expected);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain("26");
  });

  it("names the expected pnpm version", () => {
    const errors = checkVersions({ node: "v26.13.1", pnpm: "11.0.0" }, expected);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain("12.23.0");
  });
});

describe("ensureEnvLocal", () => {
  const dirs: string[] = [];
  afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

  it("creates .env.local from the example once and never overwrites it", () => {
    const root = mkdtempSync(join(tmpdir(), "setup-"));
    dirs.push(root);
    writeFileSync(join(root, ".env.example"), "# ejemplo\n");

    expect(ensureEnvLocal(root)).toBe("created");
    expect(readFileSync(join(root, ".env.local"), "utf8")).toBe("# ejemplo\n");

    writeFileSync(join(root, ".env.local"), "# editado\n");
    expect(ensureEnvLocal(root)).toBe("kept");
    expect(readFileSync(join(root, ".env.local"), "utf8")).toBe("# editado\n");
  });
});

describe("stackRunning", () => {
  it("is false when status fails", () => {
    expect(stackRunning(1, "")).toBe(false);
  });

  it("is false when only some services run (db:start:ci or a half-failed start)", () => {
    expect(stackRunning(0, "DB URL: ...\nStopped services: [supabase_auth_portfolio]")).toBe(false);
  });

  it("is true when the full stack runs", () => {
    expect(stackRunning(0, "supabase local development setup is running.\nAPI URL: ...")).toBe(
      true,
    );
  });
});
