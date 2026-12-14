import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  checkVersions,
  commandFor,
  dockerReady,
  ensureEnvLocal,
  pnpmVersionFrom,
  stackAction,
} from "../../scripts/setup.ts";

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

describe("stackAction", () => {
  it("starts the stack when status fails", () => {
    expect(stackAction(1, "")).toBe("start");
  });

  it("restarts a half-running stack (db:start:ci or a half-failed start)", () => {
    expect(stackAction(0, "DB URL: ...\nStopped services: [supabase_auth_portfolio]")).toBe(
      "restart",
    );
  });

  it("keeps a fully running stack", () => {
    expect(stackAction(0, "supabase local development setup is running.\nAPI URL: ...")).toBe(
      "keep",
    );
  });
});

describe("dockerReady", () => {
  it("is true only when docker info exits 0", () => {
    expect(dockerReady({ status: 0 })).toBe(true);
    expect(dockerReady({ status: 1 })).toBe(false);
  });

  it("is false when docker info times out (status null)", () => {
    expect(dockerReady({ status: null })).toBe(false);
  });
});

describe("pnpmVersionFrom", () => {
  it("reads the pnpm that is running the script", () => {
    expect(pnpmVersionFrom("pnpm/12.23.0 npm/? node/v26.13.1 win32 x64")).toBe("12.23.0");
  });

  it("is undefined outside pnpm", () => {
    expect(pnpmVersionFrom(undefined)).toBeUndefined();
    expect(pnpmVersionFrom("npm/11.0.0 node/v26.13.1")).toBeUndefined();
  });
});

describe("commandFor", () => {
  it("passes args separately outside Windows", () => {
    expect(commandFor("linux", "pnpm", ["install", "--frozen-lockfile"])).toEqual([
      "pnpm",
      ["install", "--frozen-lockfile"],
    ]);
  });

  it("joins one command line for the Windows shell (no args array, no DEP0190)", () => {
    expect(commandFor("win32", "pnpm", ["install", "--frozen-lockfile"])).toEqual([
      "pnpm install --frozen-lockfile",
      [],
    ]);
  });
});
