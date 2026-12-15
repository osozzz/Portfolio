// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";

import {
  APPEARANCE_KEY,
  parseAppearance,
  resolveTheme,
} from "../../src/lib/preferences/appearance";
import { applyAppearance } from "../../src/lib/preferences/bootstrap";

function fakeWindow(saved: string | null, prefersDark: boolean, throwing = false) {
  return {
    get localStorage() {
      if (throwing) throw new DOMException("denied", "SecurityError");
      return { getItem: (k: string) => (k === APPEARANCE_KEY ? saved : null) };
    },
    matchMedia: (q: string) => ({ matches: prefersDark && q === "(prefers-color-scheme: dark)" }),
  } as unknown as Window;
}

const attrs = () => {
  const el = document.documentElement;
  return {
    theme: el.getAttribute("data-theme"),
    transparency: el.getAttribute("data-transparency"),
    motion: el.getAttribute("data-motion"),
  };
};

beforeEach(() => {
  for (const a of ["data-theme", "data-transparency", "data-motion"])
    document.documentElement.removeAttribute(a);
});

describe("applyAppearance", () => {
  it("resolves the system theme and leaves automatic values to CSS", () => {
    applyAppearance(document, fakeWindow(null, true));
    expect(attrs()).toEqual({ theme: "dark", transparency: null, motion: null });
  });

  it("keeps an explicit light theme when the system is dark", () => {
    applyAppearance(document, fakeWindow(JSON.stringify({ v: 1, theme: "light" }), true));
    expect(attrs().theme).toBe("light");
  });

  it("sets explicit transparency and motion", () => {
    applyAppearance(
      document,
      fakeWindow(JSON.stringify({ v: 1, transparency: "off", motion: "reduced" }), false),
    );
    expect(attrs()).toEqual({ theme: "light", transparency: "off", motion: "reduced" });
  });

  it("falls back to the defaults when storage throws", () => {
    expect(() => applyAppearance(document, fakeWindow(null, false, true))).not.toThrow();
    expect(attrs()).toEqual({ theme: "light", transparency: null, motion: null });
  });

  it("is self-contained, so its source can be inlined", () => {
    const inlined = new Function(
      "document",
      "window",
      `(${applyAppearance.toString()})(document, window)`,
    );
    inlined(document, fakeWindow(JSON.stringify({ v: 1, theme: "dark" }), false));
    expect(attrs().theme).toBe("dark");
  });

  // Paridad: el bootstrap y el repositorio leen igual cada valor guardado.
  const fixtures = [
    null,
    "{not json",
    "42",
    JSON.stringify({ v: 2, theme: "dark" }),
    JSON.stringify({ v: 1, theme: "neon", motion: "reduced" }),
    JSON.stringify({ v: 1, theme: "dark", transparency: "full", motion: "full" }),
    JSON.stringify({ v: 1, transparency: "automatic", motion: "automatic" }),
  ];
  for (const raw of fixtures) {
    for (const prefersDark of [false, true]) {
      it(`matches parseAppearance for ${raw} (dark OS: ${prefersDark})`, () => {
        applyAppearance(document, fakeWindow(raw, prefersDark));
        const p = parseAppearance(raw);
        expect(attrs()).toEqual({
          theme: resolveTheme(p.theme, prefersDark),
          transparency: p.transparency === "automatic" ? null : p.transparency,
          motion: p.motion === "automatic" ? null : p.motion,
        });
      });
    }
  }
});
