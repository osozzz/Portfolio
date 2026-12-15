// Corre RenderCV (fijado en cv/uv.lock) sobre la proyección de un idioma. UTF-8 forzado porque la
// consola de Windows (cp1252) hace caer a RenderCV al imprimir sus mensajes.
import { spawnSync } from "node:child_process";

export function rendercv(locale: "en" | "es", args: string[]): void {
  const run = spawnSync(
    "uv",
    ["run", "--project", "cv", "rendercv", "render", `cv/generated/cv.${locale}.yaml`, ...args],
    { stdio: "inherit", env: { ...process.env, PYTHONUTF8: "1", PYTHONIOENCODING: "utf-8" } },
  );
  if (run.status !== 0) {
    console.error(
      run.error
        ? `No pude ejecutar uv (${run.error.message}). Instálalo y vuelve a intentarlo.`
        : `RenderCV rechazó cv/generated/cv.${locale}.yaml; el detalle está arriba.`,
    );
    process.exit(1);
  }
}

// Uso directo: valida el esquema de los dos idiomas generando solo el Typst.
if (import.meta.main) {
  for (const locale of ["en", "es"] as const)
    rendercv(locale, ["-nomd", "-nohtml", "-nopdf", "-nopng"]);
}
