import { expect, type Page, test } from "@playwright/test";

// Prototipo del shell persistente (#114, ADR-004): el chrome, la música y la escena 3D siguen vivos
// entre rutas con el ClientRouter. Corre en Chromium, Firefox y WebKit (playwright.config.ts).

const NAV = {
  en: { home: "Home", project: "Project", contact: "Contact", music: "Music", yes: "Yes" },
  es: { home: "Inicio", project: "Proyecto", contact: "Contacto", music: "Música", yes: "Sí" },
} as const;
type Locale = keyof typeof NAV;

// Cuenta los contextos WebGL creados de verdad en toda la sesión de la página (un intento que
// devuelve null no cuenta). __glAvailable dice si el motor tiene WebGL: el Firefox de CI no lo tiene.
async function countWebGL(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __gl: number; __glAvailable: boolean };
    const original = HTMLCanvasElement.prototype.getContext;
    const probe = document.createElement("canvas");
    w.__glAvailable = Boolean(original.call(probe, "webgl2") ?? original.call(probe, "webgl"));
    w.__gl = 0;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...rest: unknown[]
    ) {
      const ctx = (original as (...a: unknown[]) => unknown).call(this, type, ...rest);
      if ((type === "webgl" || type === "webgl2") && ctx) w.__gl++;
      return ctx;
    } as typeof original;
  });
}

// Espera el lienzo si el motor tiene WebGL; si no, lo anota (la escena se quita sola) y sigue.
async function stageReady(page: Page) {
  const available = await page.evaluate(
    () => (window as unknown as { __glAvailable: boolean }).__glAvailable,
  );
  if (available) await page.locator(".three-stage canvas").waitFor();
  else test.info().annotations.push({ type: "webgl", description: "no WebGL in this engine" });
  return available;
}
const glContexts = (page: Page) =>
  page.evaluate(() => (window as unknown as { __gl: number }).__gl);

// Marca cada isla con un id propio: si una isla se vuelve a montar desde el HTML nuevo, pierde la marca.
async function tagIslands(page: Page) {
  await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("astro-island")].map((el) => {
      el.dataset.instance ??= String(Math.random());
      return `${el.getAttribute("component-export")}:${el.dataset.instance}`;
    }),
  );
}
const islandIds = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("astro-island")].map(
      (el) => `${el.getAttribute("component-export")}:${el.dataset.instance}`,
    ),
  );

async function go(page: Page, locale: Locale, to: "home" | "project" | "contact") {
  const path = {
    home: `/${locale}`,
    project: `/${locale}/projects/sample-project`,
    contact: `/${locale}/contact`,
  }[to];
  await page
    .getByRole("navigation")
    .getByRole("link", { name: NAV[locale][to], exact: true })
    .click();
  await page.waitForURL((u) => u.pathname.replace(/\/$/, "") === path);
  await expect(page.locator("main h1")).toBeVisible();
}

async function arrived(page: Page) {
  await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe("content");
  const title = await page.title();
  await expect(page.locator(".astro-route-announcer")).toHaveText(title);
}

for (const locale of ["en", "es"] as const) {
  test.describe(`/${locale}`, () => {
    test.beforeEach(async ({ page }) => {
      await countWebGL(page);
    });

    test("islands, music and the 3D stage persist across routes", async ({ page }) => {
      // Tres rutas con WebGL por software: con varios navegadores a la vez supera los 30 s.
      test.slow();
      await page.goto(`/${locale}`);
      const gl = await stageReady(page);
      await page.getByRole("button", { name: NAV[locale].yes }).click();
      const audio = page.locator("audio");
      await audio.evaluate((a) => ((a as HTMLAudioElement & { __mark?: boolean }).__mark = true));
      const before = await tagIslands(page);
      expect(before).toHaveLength(3);

      for (const to of ["project", "contact", "home"] as const) {
        await go(page, locale, to);
        await arrived(page);
        expect(await islandIds(page)).toEqual(before);
      }
      expect(await glContexts(page)).toBe(gl ? 1 : 0);
      await expect(page.locator("audio")).toHaveCount(1);
      // Mismo nodo de audio (no uno nuevo) y sin pausa provocada por la navegación.
      expect(
        await audio.evaluate((a) => (a as HTMLAudioElement & { __mark?: boolean }).__mark),
      ).toBe(true);
      const state = await audio.evaluate((a: HTMLAudioElement) => ({
        paused: a.paused,
        error: a.error?.code ?? null,
      }));
      if (state.error === null) expect(state.paused).toBe(false);
      else
        test.info().annotations.push({
          type: "codec",
          description: `audio error ${state.error}: this engine cannot decode the track; persistence checked by node identity`,
        });
      await expect(page.getByRole("button", { name: NAV[locale].music })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    });

    test("back, forward and an answered prompt", async ({ page }) => {
      await page.goto(`/${locale}`);
      await page.getByRole("button", { name: NAV[locale].yes }).click();
      const before = await tagIslands(page);
      await go(page, locale, "project");
      await page.goBack();
      await page.waitForURL((u) => u.pathname.replace(/\/$/, "") === `/${locale}`);
      await page.goForward();
      await page.waitForURL(/sample-project/);
      expect(await islandIds(page)).toEqual(before);
      await expect(page.getByRole("button", { name: NAV[locale].yes })).toHaveCount(0);
    });

    test("a refresh stops the music and one press resumes it", async ({ page }) => {
      await page.goto(`/${locale}`);
      await page.getByRole("button", { name: NAV[locale].yes }).click();
      await page.reload();
      await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
      const control = page.getByRole("button", { name: NAV[locale].music });
      await expect(control).toHaveAttribute("aria-pressed", "true");
      await expect(page.getByRole("button", { name: NAV[locale].yes })).toHaveCount(0);
      // Tras recargar no hay audio hasta que la persona lo pida (ADR-005: nunca suena solo).
      await expect(page.locator("audio")).toHaveCount(0);
      await control.click();
      await expect(page.locator("audio")).toHaveCount(1);
      // Si el motor puede decodificar la pista, debe estar sonando; un error de códec no cuenta como pausa.
      await expect
        .poll(() =>
          page
            .locator("audio")
            .evaluate((a: HTMLAudioElement) =>
              a.error ? "error" : a.paused ? "paused" : "playing",
            ),
        )
        .not.toBe("paused");
    });

    test("reduced motion keeps the shell alive", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`/${locale}`);
      const before = await tagIslands(page);
      await go(page, locale, "contact");
      await arrived(page);
      expect(await islandIds(page)).toEqual(before);
    });

    test("without the View Transition API the router still keeps islands", async ({ page }) => {
      await page.addInitScript(() => {
        delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition;
      });
      await page.goto(`/${locale}`);
      const before = await tagIslands(page);
      await go(page, locale, "project");
      await arrived(page);
      expect(await islandIds(page)).toEqual(before);
    });

    test("a data-astro-reload link does a full load (documented fallback)", async ({ page }) => {
      await page.goto(`/${locale}`);
      await tagIslands(page);
      await page.evaluate((l) => {
        const a = document.createElement("a");
        a.href = `/${l}/contact`;
        a.textContent = "reload";
        a.setAttribute("data-astro-reload", "");
        document.querySelector("main")!.append(a);
      }, locale);
      await page.getByRole("link", { name: "reload" }).click();
      await page.waitForURL(/contact/);
      await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
      const after = await islandIds(page);
      expect(after.every((id) => id.endsWith(":undefined"))).toBe(true);
    });

    test("two quick navigations end on the last page with one context and one audio", async ({
      page,
    }) => {
      await page.goto(`/${locale}`);
      const gl = await stageReady(page);
      await page.getByRole("button", { name: NAV[locale].yes }).click();
      await tagIslands(page);
      const nav = page.getByRole("navigation");
      await nav
        .getByRole("link", { name: NAV[locale].project, exact: true })
        .click({ noWaitAfter: true });
      await nav.getByRole("link", { name: NAV[locale].contact, exact: true }).click();
      await page.waitForURL(/contact/);
      await arrived(page);
      expect(await glContexts(page)).toBe(gl ? 1 : 0);
      await expect(page.locator("audio")).toHaveCount(1);
    });
  });
}

test("switching language re-renders persisted islands with the new labels", async ({ page }) => {
  await page.goto("/en/projects/sample-project");
  const before = await tagIslands(page);
  await page.locator("a[data-locale-switch]").click();
  await page.waitForURL(/\/es\/projects\/sample-project/);
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.getByRole("button", { name: "Música" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Apariencia" })).toBeVisible();
  expect(await islandIds(page)).toEqual(before);
});

test("without WebGL the stage disappears quietly and the shell keeps working", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...rest: unknown[]
    ) {
      if (type.startsWith("webgl")) return null;
      return (original as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof original;
  });
  await page.goto("/en");
  await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
  await page.waitForTimeout(1500);
  expect(errors).toEqual([]);
  await go(page, "en", "contact");
  await arrived(page);
  await expect(page.getByRole("button", { name: "Music" })).toBeEnabled();
});

for (const vt of [true, false]) {
  test(`the chosen appearance survives every swap without a flash (view transitions: ${vt})`, async ({
    page,
  }) => {
    await page.addInitScript((keepVT) => {
      localStorage.setItem(
        "portfolio.appearance.v1",
        JSON.stringify({ v: 1, theme: "dark", transparency: "off", motion: "reduced" }),
      );
      if (!keepVT)
        delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition;
      // Registra el tema en cada cuadro pintado: un destello sería un cuadro con otro valor.
      const w = window as unknown as { __frames: (string | null)[] };
      w.__frames = [];
      const tick = () => {
        w.__frames.push(document.documentElement.getAttribute("data-theme"));
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, vt);
    await page.goto("/en");
    for (const to of ["project", "contact", "home"] as const) {
      await go(page, "en", to);
      await arrived(page);
      const html = page.locator("html");
      await expect(html).toHaveAttribute("data-theme", "dark");
      await expect(html).toHaveAttribute("data-transparency", "off");
      await expect(html).toHaveAttribute("data-motion", "reduced");
    }
    const frames = await page.evaluate(
      () => (window as unknown as { __frames: (string | null)[] }).__frames,
    );
    expect(frames.length).toBeGreaterThan(0);
    expect([...new Set(frames)]).toEqual(["dark"]);
  });
}

test("the site's Reduced motion turns off the route transition even if the system allows motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    localStorage.setItem("portfolio.appearance.v1", JSON.stringify({ v: 1, motion: "reduced" }));
    const w = window as unknown as { __vt?: number[] };
    const original = document.startViewTransition?.bind(document);
    if (!original) return;
    document.startViewTransition = ((arg: never) => {
      const t = original(arg);
      void t.ready.then(() => {
        w.__vt = document
          .getAnimations()
          .filter((a) =>
            (a.effect as KeyframeEffect | null)?.pseudoElement?.startsWith("::view-transition"),
          )
          .map((a) => Number(a.effect?.getComputedTiming().duration ?? 0));
      });
      return t;
    }) as typeof document.startViewTransition;
  });
  await page.goto("/en");
  await go(page, "en", "project");
  await arrived(page);
  const durations = await page.evaluate(() => (window as unknown as { __vt?: number[] }).__vt);
  test.skip(durations === undefined, "this engine has no View Transition API");
  expect(durations!.filter((d) => d > 0)).toEqual([]);
});

test("the music prompt floats outside the page flow (no layout shift)", async ({ page }) => {
  await page.goto("/en");
  const prompt = page.locator(".music-prompt");
  await expect(prompt).toBeVisible();
  expect(await prompt.evaluate((el) => getComputedStyle(el).position)).toBe("fixed");
});
