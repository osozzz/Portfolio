import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

for (const path of ["/en", "/es", "/fr"]) {
  test(`${path} has no detectable accessibility violations`, async ({ page }) => {
    await page.goto(path);
    // WCAG 2.2 AA (DOC-11); axe detecta una parte, la revisión manual sigue siendo necesaria.
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(violations).toEqual([]);
  });
}

// Cada modo de apariencia cambia colores y materiales: axe en cada uno (DOC-11, DOC-34 §53).
const modes = [
  { theme: "light" },
  { theme: "dark" },
  { theme: "dark", transparency: "off" },
  { theme: "light", motion: "reduced" },
];
for (const mode of modes) {
  test(`/en has no detectable violations with ${JSON.stringify(mode)}`, async ({ page }) => {
    await page.addInitScript(
      (v) => localStorage.setItem("portfolio.appearance.v1", v),
      JSON.stringify({ v: 1, ...mode }),
    );
    await page.goto("/en");
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(violations).toEqual([]);
  });
}
