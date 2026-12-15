import { expect, test } from "@playwright/test";

for (const locale of ["en", "es"] as const) {
  test(`/${locale} renders the owner name in its language`, async ({ page }) => {
    await page.goto(`/${locale}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Alejandro Osorno");
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
  });
}

test("an unsupported locale is a 404", async ({ page }) => {
  const response = await page.goto("/fr");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
});

test("switching language keeps the page and saves the choice", async ({ page, context }) => {
  await page.goto("/es");
  await page.getByRole("link", { name: "View in English" }).click();
  await expect(page).toHaveURL(/\/en\/?$/);
  const cookie = (await context.cookies()).find((c) => c.name === "portfolio_locale");
  expect(cookie?.value).toBe("en");
  // La raíz que lee esta cookie es bajo demanda; su negociación se prueba en tests/i18n/root.test.ts.
});
