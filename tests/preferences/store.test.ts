// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { APPEARANCE_KEY, DEFAULT_APPEARANCE } from "../../src/lib/preferences/appearance";
import {
  $appearance,
  reapplyAppearance,
  setAppearance,
  startAppearanceSync,
} from "../../src/lib/preferences/store";

// matchMedia controlable: jsdom no lo trae.
function scheme(initialDark: boolean) {
  const listeners = new Set<() => void>();
  const mq = {
    matches: initialDark,
    addEventListener: (_: string, l: () => void) => listeners.add(l),
    removeEventListener: (_: string, l: () => void) => listeners.delete(l),
  };
  window.matchMedia = (() => mq) as unknown as typeof window.matchMedia;
  return (dark: boolean) => {
    mq.matches = dark;
    listeners.forEach((l) => l());
  };
}

const html = document.documentElement;
let stop = () => {};

beforeEach(() => {
  localStorage.clear();
  $appearance.set({ ...DEFAULT_APPEARANCE });
  for (const a of ["data-theme", "data-transparency", "data-motion"]) html.removeAttribute(a);
});
afterEach(() => {
  stop();
  stop = () => {};
});

describe("appearance store", () => {
  it("loads the saved value when sync starts", () => {
    scheme(false);
    localStorage.setItem(
      APPEARANCE_KEY,
      JSON.stringify({ v: 1, theme: "dark", motion: "reduced" }),
    );
    stop = startAppearanceSync(window);
    expect($appearance.get()).toEqual({
      theme: "dark",
      transparency: "automatic",
      motion: "reduced",
    });
  });

  it("applies and saves a change", () => {
    scheme(false);
    stop = startAppearanceSync(window);
    setAppearance({ theme: "dark", transparency: "off" });
    expect(html.getAttribute("data-theme")).toBe("dark");
    expect(html.getAttribute("data-transparency")).toBe("off");
    expect(JSON.parse(localStorage.getItem(APPEARANCE_KEY)!)).toMatchObject({
      v: 1,
      theme: "dark",
      transparency: "off",
    });
    setAppearance({ transparency: "automatic" });
    expect(html.hasAttribute("data-transparency")).toBe(false);
  });

  it("follows the system theme only while the theme is system", () => {
    const setDark = scheme(false);
    stop = startAppearanceSync(window);
    setDark(true);
    expect(html.getAttribute("data-theme")).toBe("dark");
    setAppearance({ theme: "light" });
    setDark(false);
    setDark(true);
    expect(html.getAttribute("data-theme")).toBe("light");
  });

  it("follows another tab and resets a malformed value without throwing", () => {
    scheme(false);
    stop = startAppearanceSync(window);
    const fire = (newValue: string | null) =>
      window.dispatchEvent(new StorageEvent("storage", { key: APPEARANCE_KEY, newValue }));
    fire(JSON.stringify({ v: 1, theme: "dark" }));
    expect($appearance.get().theme).toBe("dark");
    expect(html.getAttribute("data-theme")).toBe("dark");
    expect(() => fire("{broken")).not.toThrow();
    expect($appearance.get()).toEqual(DEFAULT_APPEARANCE);
  });

  it("keeps working for the session when storage throws", () => {
    scheme(false);
    const fakeWin = Object.create(window, {
      localStorage: {
        get() {
          throw new DOMException("denied", "SecurityError");
        },
      },
    }) as Window;
    stop = startAppearanceSync(fakeWin);
    expect(() => setAppearance({ theme: "dark" }, fakeWin)).not.toThrow();
    expect(html.getAttribute("data-theme")).toBe("dark");
  });

  it("does not overwrite a choice another tab saved without an event reaching this one", () => {
    scheme(false);
    stop = startAppearanceSync(window);
    localStorage.setItem(APPEARANCE_KEY, JSON.stringify({ v: 1, theme: "dark" }));
    setAppearance({ motion: "reduced" });
    expect(JSON.parse(localStorage.getItem(APPEARANCE_KEY)!)).toMatchObject({
      theme: "dark",
      motion: "reduced",
    });
    expect(html.getAttribute("data-theme")).toBe("dark");
  });

  it("applies the stored value when sync starts, even if it changed after the bootstrap", () => {
    scheme(false);
    html.setAttribute("data-theme", "light");
    localStorage.setItem(
      APPEARANCE_KEY,
      JSON.stringify({ v: 1, theme: "dark", transparency: "off" }),
    );
    stop = startAppearanceSync(window);
    expect(html.getAttribute("data-theme")).toBe("dark");
    expect(html.getAttribute("data-transparency")).toBe("off");
  });

  it("re-applies the live value to another document (the swap target of #114)", () => {
    scheme(false);
    stop = startAppearanceSync(window);
    setAppearance({ theme: "dark", motion: "reduced" });
    const next = document.implementation.createHTMLDocument("next");
    reapplyAppearance(next);
    expect(next.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(next.documentElement.getAttribute("data-motion")).toBe("reduced");
  });
});
