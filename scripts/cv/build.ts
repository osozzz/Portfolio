// Genera los PDF del CV desde la proyección (DOC-37 §13). Correr antes pnpm cv:project.
// Uso: node scripts/cv/build.ts            → public/cv/Alejandro-Osorno-CV-{EN,ES}[-Photo].pdf
//      node scripts/cv/build.ts --preview  → PNG de cada página en cv/generated/preview/
import { mkdirSync, rmSync } from "node:fs";
import { rendercv } from "./rendercv.ts";
import { CV_VARIANTS } from "../../src/lib/cv/projection.ts";

const preview = process.argv.includes("--preview");
// Sin PDFs viejos: si un idioma falla, no queda el de un build anterior pasando por actual.
if (!preview) rmSync("public/cv", { recursive: true, force: true });
mkdirSync(preview ? "cv/generated/preview" : "public/cv", { recursive: true });
for (const { yaml, pdf: file } of CV_VARIANTS) {
  // Las rutas son relativas al YAML (cv/generated/); cada variante deja su propio .typ.
  rendercv(yaml, [
    "--typst-path",
    `${yaml}.typ`,
    "-nomd",
    "-nohtml",
    ...(preview
      ? ["-nopdf", "--png-path", `preview/${file}.png`]
      : ["-nopng", "--pdf-path", `../../public/cv/${file}.pdf`]),
  ]);
}
