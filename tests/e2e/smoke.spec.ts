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

test("the switch points to the canonical URL and keeps query and hash", async ({ page }) => {
  await page.goto("/es?ref=x#top");
  const link = page.getByRole("link", { name: "View in English" });
  // El HTML enlaza la URL canónica, sin barra final (DOC-10 §10).
  await expect(link).toHaveAttribute("href", "/en");
  await link.click();
  await expect(page).toHaveURL("/en?ref=x#top");
});

test("only the language switch writes the locale cookie, and only a valid value", async ({
  page,
  context,
}) => {
  await page.goto("/es");
  await page.evaluate(() => {
    const a = document.createElement("a");
    a.href = "#";
    a.dataset.locale = "fr";
    a.textContent = "foreign";
    document.body.append(a);
  });
  await page.getByRole("link", { name: "foreign" }).click();
  expect((await context.cookies()).find((c) => c.name === "portfolio_locale")).toBeUndefined();
});
