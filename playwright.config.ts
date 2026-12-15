import { defineConfig, devices } from "@playwright/test";

const url = "http://localhost:4322";

// Humo y accesibilidad sobre la salida estática del build (pnpm build antes); solo Chromium en STANDARD
// (DOC-51 §32), salvo el shell persistente (#114), que también corre en Firefox y WebKit.
export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: url },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] }, testMatch: /shell\.spec\.ts/ },
    { name: "webkit", use: { ...devices["Desktop Safari"] }, testMatch: /shell\.spec\.ts/ },
  ],
  // Nunca reutiliza un servidor ajeno en 4322: si el puerto está ocupado, Playwright falla con un aviso claro.
  // La raíz estática da 404 (es bajo demanda en Vercel); /en confirma que el servidor está arriba.
  webServer: { command: "pnpm start --port 4322", url: `${url}/en`, reuseExistingServer: false },
});
