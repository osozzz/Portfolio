import { describe, expect, it } from "vitest";

import {
  APPEARANCE_KEY,
  DEFAULT_APPEARANCE,
  parseAppearance,
  readAppearance,
  resolveTheme,
  writeAppearance,
} from "../../src/lib/preferences/appearance";

function memory() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    data,
  };
}

describe("parseAppearance", () => {
  it("returns the defaults when nothing is saved", () => {
    expect(parseAppearance(null)).toEqual(DEFAULT_APPEARANCE);
    expect(DEFAULT_APPEARANCE).toEqual({
      theme: "system",
      transparency: "automatic",
      motion: "automatic",
    });
  });

  it("returns the defaults for another version", () => {
    expect(parseAppearance(JSON.stringify({ v: 2, theme: "dark" }))).toEqual(DEFAULT_APPEARANCE);
  });

  it("returns the defaults for invalid JSON or a non-object", () => {
    expect(parseAppearance("{not json")).toEqual(DEFAULT_APPEARANCE);
    expect(parseAppearance("42")).toEqual(DEFAULT_APPEARANCE);
    expect(parseAppearance("null")).toEqual(DEFAULT_APPEARANCE);
  });

  it("keeps valid fields and resets only the invalid ones", () => {
    expect(parseAppearance(JSON.stringify({ v: 1, theme: "neon", motion: "reduced" }))).toEqual({
      theme: "system",
      transparency: "automatic",
      motion: "reduced",
    });
  });
});

describe("readAppearance / writeAppearance", () => {
  it("round-trips through storage with the versioned key", () => {
    const s = memory();
    const value = { theme: "dark", transparency: "off", motion: "reduced" } as const;
    expect(writeAppearance(value, s)).toBe(true);
    expect(JSON.parse(s.data.get(APPEARANCE_KEY)!)).toEqual({ v: 1, ...value });
    expect(readAppearance(s)).toEqual(value);
  });

  it("returns the defaults when reading throws", () => {
    const throwing = {
      getItem: () => {
        throw new DOMException("denied", "SecurityError");
      },
    };
    expect(readAppearance(throwing)).toEqual(DEFAULT_APPEARANCE);
  });

  it("reports false when writing throws or storage is missing", () => {
    const throwing = {
      setItem: () => {
        throw new DOMException("full", "QuotaExceededError");
      },
    };
    expect(writeAppearance(DEFAULT_APPEARANCE, throwing)).toBe(false);
    expect(writeAppearance(DEFAULT_APPEARANCE, undefined)).toBe(false);
  });
});

describe("resolveTheme", () => {
  it("follows the system only when the theme is system", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });
});
