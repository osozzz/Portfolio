import { describe, expect, it } from "vitest";
import {
  DEFAULT_LOCALE,
  LOCALES,
  isLocale,
  negotiateLocale,
  switchLocalePath,
} from "../../src/lib/i18n/locales.ts";

describe("locale registry", () => {
  it("has exactly en and es with en as default", () => {
    expect(LOCALES).toEqual(["en", "es"]);
    expect(DEFAULT_LOCALE).toBe("en");
    expect(isLocale("es")).toBe(true);
    expect(isLocale("fr")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });
});

describe("negotiateLocale (DOC-10 §3A)", () => {
  it("prefers a valid cookie over the header", () => {
    expect(negotiateLocale("es", "en-US,en;q=0.9")).toBe("es");
  });

  it("ignores an invalid or tampered cookie", () => {
    expect(negotiateLocale("fr", "es")).toBe("es");
    expect(negotiateLocale("../en", null)).toBe("en");
  });

  it("picks the best supported Accept-Language match by q-value", () => {
    expect(negotiateLocale(undefined, "es-CO,es;q=0.9,en;q=0.8")).toBe("es");
    expect(negotiateLocale(undefined, "en-US,es;q=0.1")).toBe("en");
    expect(negotiateLocale(undefined, "fr;q=1, es;q=0.4, en;q=0.6")).toBe("en");
    expect(negotiateLocale(undefined, "de, es;q=0")).toBe("en");
  });

  it("follows RFC 9110: case-insensitive q, q above 1 invalid, wildcard means the default", () => {
    expect(negotiateLocale(undefined, "es;Q=0.1, en;q=0.9")).toBe("en");
    expect(negotiateLocale(undefined, "es;q=5, en;q=0.5")).toBe("en");
    expect(negotiateLocale(undefined, "*;q=0.9, es;q=0.1")).toBe("en");
    expect(negotiateLocale(undefined, "es, *;q=0.5")).toBe("es");
  });

  it("falls back to en for unsupported, wildcard, empty or junk headers", () => {
    expect(negotiateLocale(undefined, "fr,de")).toBe("en");
    expect(negotiateLocale(undefined, "*")).toBe("en");
    expect(negotiateLocale(undefined, "")).toBe("en");
    expect(negotiateLocale(undefined, null)).toBe("en");
    expect(negotiateLocale(undefined, ";;;q=abc,,")).toBe("en");
  });
});

describe("switchLocalePath (DOC-10 §2)", () => {
  it("keeps the nested path, query and hash", () => {
    expect(switchLocalePath("/es/projects/x?tab=a#b", "en")).toBe("/en/projects/x?tab=a#b");
    expect(switchLocalePath("/en/cv", "es")).toBe("/es/cv");
  });

  it("handles the locale root with and without trailing slash", () => {
    expect(switchLocalePath("/es", "en")).toBe("/en");
    expect(switchLocalePath("/es/", "en")).toBe("/en/");
  });
});
