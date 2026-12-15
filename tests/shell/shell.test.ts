// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { APPEARANCE_KEY } from "../../src/lib/preferences/appearance";

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as never;
  document.body.innerHTML = '<main id="content" tabindex="-1"></main><button id="b"></button>';
});

async function load() {
  return (await import("../../src/lib/shell/shell")).initShell;
}

function beforeSwap(newDocument: Document) {
  const e = new Event("astro:before-swap");
  Object.assign(e, { newDocument });
  document.dispatchEvent(e);
}

describe("initShell", () => {
  it("reapplies the stored appearance onto the incoming document", async () => {
    localStorage.setItem(
      APPEARANCE_KEY,
      JSON.stringify({ v: 1, theme: "dark", motion: "reduced" }),
    );
    const stop = (await load())(window);
    const incoming = document.implementation.createHTMLDocument("next");
    beforeSwap(incoming);
    expect(incoming.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(incoming.documentElement.getAttribute("data-motion")).toBe("reduced");
    stop();
  });

  it("moves focus to the main content after each swap", async () => {
    const stop = (await load())(window);
    (document.getElementById("b") as HTMLButtonElement).focus();
    document.dispatchEvent(new Event("astro:after-swap"));
    expect(document.activeElement?.id).toBe("content");
    stop();
  });

  it("registers its listeners once even if called twice, and cleans up", async () => {
    const initShell = await load();
    const spy = vi.spyOn(document, "addEventListener");
    const stop = initShell(window);
    const again = initShell(window);
    const swaps = spy.mock.calls.filter(([type]) => String(type).startsWith("astro:"));
    expect(swaps).toHaveLength(2);
    expect(again).toBe(stop);
    stop();
    const incoming = document.implementation.createHTMLDocument("next");
    beforeSwap(incoming);
    expect(incoming.documentElement.hasAttribute("data-theme")).toBe(false);
  });
});
