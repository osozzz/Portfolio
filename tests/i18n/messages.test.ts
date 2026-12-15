import { describe, expect, it } from "vitest";
import { CATALOGS, missingKeys, t } from "../../src/lib/i18n/messages.ts";

describe("message catalogs (DOC-42 §50, DOC-10 §5)", () => {
  it("has every key in both locales", () => {
    expect(missingKeys(CATALOGS)).toEqual([]);
  });

  it("reports a key missing or empty in one locale", () => {
    const es = { ...CATALOGS.es, "notFound.title": "" } as Record<string, string>;
    delete es["locale.switchTo"];
    expect(missingKeys({ en: CATALOGS.en, es })).toEqual([
      { locale: "es", key: "locale.switchTo" },
      { locale: "es", key: "notFound.title" },
    ]);
    expect(missingKeys({ en: { only: "x" }, es: { only: "y", extra: "z" } })).toEqual([
      { locale: "en", key: "extra" },
    ]);
  });

  it("resolves a key per locale", () => {
    expect(t("es", "locale.switchTo")).toBe("View in English");
    expect(t("en", "locale.switchTo")).toBe("Ver en español");
    // @ts-expect-error: una clave que no existe no compila.
    expect(() => t("en", "nope.key")).toThrow();
  });
});
