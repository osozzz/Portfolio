// Corre RenderCV (fijado en cv/uv.lock) sobre la proyección de una variante (cv/generated/<yaml>.yaml). UTF-8 forzado porque la
// consola de Windows (cp1252) hace caer a RenderCV al imprimir sus mensajes.
import { spawnSync } from "node:child_process";
import { CV_VARIANTS } from "../../src/lib/cv/projection.ts";

export function rendercv(yaml: string, args: string[]): void {
  const run = spawnSync(
    "uv",
    ["run", "--project", "cv", "rendercv", "render", `cv/generated/${yaml}.yaml`, ...args],
    { stdio: "inherit", env: { ...process.env, PYTHONUTF8: "1", PYTHONIOENCODING: "utf-8" } },
  );
  if (run.status !== 0) {
    console.error(
      run.error
        ? `No pude ejecutar uv (${run.error.message}). Instálalo y vuelve a intentarlo.`
        : `RenderCV rechazó cv/generated/${yaml}.yaml; el detalle está arriba.`,
    );
    process.exit(1);
  }
}

// Uso directo: valida el esquema de las cuatro variantes generando solo el Typst.
if (import.meta.main) {
  for (const { yaml } of CV_VARIANTS) rendercv(yaml, ["-nomd", "-nohtml", "-nopdf", "-nopng"]);
}
