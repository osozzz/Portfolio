import { expect, type Page, test } from "@playwright/test";

const KEY = "portfolio.appearance.v1";
const THEME = { en: "Theme", es: "Tema" } as const;

// Registra los atributos de <html> en el momento en que se inserta <body>: es lo que ve el
// primer pintado (DOC-34 §51).
async function probeFirstPaint(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __firstPaint?: Record<string, string | null> };
    new MutationObserver((_, obs) => {
      if (!document.body) return;
      const el = document.documentElement;
      w.__firstPaint = {
        theme: el.getAttribute("data-theme"),
        transparency: el.getAttribute("data-transparency"),
        motion: el.getAttribute("data-motion"),
      };
      obs.disconnect();
    }).observe(document, { childList: true, subtree: true });
  });
}
const firstPaint = (page: Page) =>
  page.evaluate(() => (window as unknown as { __firstPaint: unknown }).__firstPaint);

function save(page: Page, value: string) {
  return page.addInitScript(([k, v]) => localStorage.setItem(k, v), [KEY, value] as const);
}

// Cualquier error de consola o de la página (incluidos los avisos de hidratación de React) falla.
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}
const hydrated = (page: Page) => expect(page.locator("astro-island[ssr]")).toHaveCount(0);

for (const locale of ["en", "es"] as const) {
  test.describe(`/${locale}`, () => {
    test("first paint follows a dark system with nothing saved", async ({ page }) => {
      await page.emulateMedia({ colorScheme: "dark" });
      await probeFirstPaint(page);
      await page.goto(`/${locale}`);
      expect(await firstPaint(page)).toEqual({ theme: "dark", transparency: null, motion: null });
    });

    test("an explicit light choice wins over a dark system from the first paint", async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: "dark" });
      await save(
        page,
        JSON.stringify({ v: 1, theme: "light", transparency: "off", motion: "reduced" }),
      );
      await probeFirstPaint(page);
      const errors = watchErrors(page);
      await page.goto(`/${locale}`);
      expect(await firstPaint(page)).toEqual({
        theme: "light",
        transparency: "off",
        motion: "reduced",
      });
      await hydrated(page);
      await expect(page.getByRole("combobox", { name: THEME[locale] })).toHaveValue("light");
      expect(errors).toEqual([]);
    });

    test("a choice survives reload and is saved with its version", async ({ page }) => {
      const errors = watchErrors(page);
      await page.goto(`/${locale}`);
      await hydrated(page);
      await page.getByRole("combobox", { name: THEME[locale] }).selectOption("dark");
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await page.reload();
      await hydrated(page);
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await expect(page.getByRole("combobox", { name: THEME[locale] })).toHaveValue("dark");
      expect(JSON.parse((await page.evaluate((k) => localStorage.getItem(k), KEY))!)).toMatchObject(
        { v: 1, theme: "dark" },
      );
      expect(errors).toEqual([]);
    });
  });
}

test("a malformed saved value falls back to the defaults without errors", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await save(page, "{broken");
  const errors = watchErrors(page);
  await page.goto("/en");
  await hydrated(page);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("combobox", { name: "Theme" })).toHaveValue("system");
  expect(errors).toEqual([]);
});

test("without storage the page renders and the control works for the session", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("denied", "SecurityError");
      },
    });
  });
  const errors = watchErrors(page);
  await page.goto("/en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Alejandro Osorno");
  await hydrated(page);
  await page.getByRole("combobox", { name: "Theme" }).selectOption("dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(errors).toEqual([]);
});

test("another open tab follows the change", async ({ context }) => {
  const a = await context.newPage();
  const b = await context.newPage();
  await a.goto("/en");
  await b.goto("/en");
  await hydrated(a);
  await hydrated(b);
  await a.getByRole("combobox", { name: "Theme" }).selectOption("dark");
  await expect(b.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(b.getByRole("combobox", { name: "Theme" })).toHaveValue("dark");
});

test("with the theme on system, the page follows an OS change without reload", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/en");
  await hydrated(page);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("the selects grow with the text like their labels", async ({ page }) => {
  await page.goto("/en");
  const size = (sel: string) =>
    page
      .locator(sel)
      .first()
      .evaluate((el) => getComputedStyle(el).fontSize);
  expect(await size("header select")).toBe(await size("header label"));
});

test("an explicit theme ignores an OS change", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await save(page, JSON.stringify({ v: 1, theme: "light" }));
  await page.goto("/en");
  await hydrated(page);
  await page.emulateMedia({ colorScheme: "dark" });
  await page.waitForTimeout(100);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("when only writing fails (quota), the control still works for the session", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
  });
  const errors = watchErrors(page);
  await page.goto("/en");
  await hydrated(page);
  await page.getByRole("combobox", { name: "Theme" }).selectOption("dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(errors).toEqual([]);
});
