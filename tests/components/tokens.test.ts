import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/styles/tokens.css", "utf8");

// Devuelve las variables declaradas en el primer bloque cuyo selector contiene `selector`.
function block(selector: string): Map<string, string> {
  const start = css.indexOf(selector);
  if (start < 0) throw new Error(`no hay bloque ${selector}`);
  const open = css.indexOf("{", start);
  const body = css.slice(open + 1, css.indexOf("}", open));
  return new Map(
    [...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]),
  );
}

const light = block('[data-theme="light"]');
const dark = block('[data-theme="dark"]');
const themed = (m: Map<string, string>) =>
  [...m.keys()].filter((k) => /^--(color|material)-/.test(k)).sort();

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

const REQUIRED = [
  "canvas",
  "canvas-raised",
  "surface-solid",
  "surface-sunken",
  "ink-primary",
  "ink-secondary",
  "ink-muted",
  "line",
  "signal",
  "signal-hover",
  "signal-soft",
  "signal-line",
  "signal-ink",
  "on-signal",
  "focus",
  "focus-outer",
  "success",
  "warning",
  "error",
  "info",
  "success-ink",
  "warning-ink",
  "error-ink",
  "info-ink",
  "on-error",
].map((n) => `--color-${n}`);

describe("tokens.css", () => {
  it("light and dark define the same color and material tokens", () => {
    expect(themed(dark)).toEqual(themed(light));
    for (const name of REQUIRED) expect(light.has(name), name).toBe(true);
    for (const name of ["--material-border", "--material-shadow"])
      expect(light.has(name), name).toBe(true);
    // Los rellenos salen de --color-surface-solid con color-mix, así que valen para ambos temas.
    const shared = block(":root {");
    for (const m of ["solid", "frost", "liquid", "hero"])
      expect(shared.has(`--material-${m}-fill`), m).toBe(true);
  });

  for (const [theme, t] of [
    ["light", light],
    ["dark", dark],
  ] as const) {
    it(`${theme}: ink passes 4.5:1 on documented surfaces`, () => {
      for (const ink of ["primary", "secondary", "muted"])
        for (const bg of ["canvas", "canvas-raised", "surface-solid"])
          expect(
            contrast(t.get(`--color-ink-${ink}`)!, t.get(`--color-${bg}`)!),
            `${ink}/${bg}`,
          ).toBeGreaterThanOrEqual(4.5);
    });
    it(`${theme}: on-signal and on-error pass 4.5:1`, () => {
      expect(
        contrast(t.get("--color-on-signal")!, t.get("--color-signal")!),
      ).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.get("--color-on-error")!, t.get("--color-error")!)).toBeGreaterThanOrEqual(
        4.5,
      );
    });
    it(`${theme}: focus ring passes 3:1 on canvas`, () => {
      expect(contrast(t.get("--color-focus")!, t.get("--color-canvas")!)).toBeGreaterThanOrEqual(3);
    });
  }

  it("transparency off removes blur", () => {
    const off = block('[data-transparency="off"]');
    for (const m of ["frost", "liquid", "hero"]) {
      expect(off.get(`--material-${m}-blur`)).toBe("0px");
      expect(off.get(`--material-${m}-fill`)).toBe("var(--color-surface-solid)");
    }
  });
  // blur(0) sigue creando un bloque contenedor para hijos position:fixed; sin blur, sin backdrop-filter.
  it("surfaces without blur drop backdrop-filter", () => {
    expect(block('[data-material="solid"]').get("--surface-backdrop")).toBe("none");
    expect(block(':root[data-transparency="off"] [data-material]').get("--surface-backdrop")).toBe(
      "none",
    );
    expect(css).toMatch(/backdrop-filter:\s*var\(--surface-backdrop\)/);
  });
  // El tema va en <html>; anclar a :root evita que un tema anidado herede rellenos del otro tema.
  it("theme selectors are anchored to :root", () => {
    expect(css).not.toMatch(/(^|[\s,])\[data-theme=/m);
  });

  it("system reduced-transparency preference removes blur", () => {
    const pref = block(':root:not([data-transparency="full"]) {');
    for (const m of ["frost", "liquid", "hero"]) {
      expect(pref.get(`--material-${m}-blur`)).toBe("0px");
      expect(pref.get(`--material-${m}-fill`)).toBe("var(--color-surface-solid)");
    }
  });

  it("without backdrop-filter support surfaces are solid", () => {
    const start = css.indexOf("@supports not (backdrop-filter");
    expect(start).toBeGreaterThan(-1);
    expect(css.slice(start, css.indexOf("}", start))).toContain(
      "--surface-fill: var(--color-surface-solid)",
    );
  });

  for (const [theme, t] of [
    ["light", light],
    ["dark", dark],
  ] as const) {
    it(`${theme}: on-signal passes 4.5:1 on hover and state inks on surfaces`, () => {
      expect(
        contrast(t.get("--color-on-signal")!, t.get("--color-signal-hover")!),
      ).toBeGreaterThanOrEqual(4.5);
      for (const state of ["success", "warning", "error", "info"])
        for (const bg of ["canvas", "surface-solid"])
          expect(
            contrast(t.get(`--color-${state}-ink`)!, t.get(`--color-${bg}`)!),
            `${state}/${bg}`,
          ).toBeGreaterThanOrEqual(4.5);
    });
  }
});
