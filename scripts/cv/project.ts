// Genera cv/generated/cv.{en,es}[.photo].yaml desde content/canonical/ (DOC-37 §6, §13). Borra y reescribe
// la carpeta en cada corrida para que nunca quede una proyección vieja. Uso: node scripts/cv/project.ts
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { parse, stringify } from "yaml";
import {
  checkParity,
  checkSelection,
  CV_VARIANTS,
  cvSelectionSchema,
  projectCv,
} from "../../src/lib/cv/projection.ts";
import { assertCanonical } from "../../src/lib/content/integrity.ts";
import { loadCanonical } from "../../src/lib/server/canonical-file.ts";

const out = "cv/generated";
// La fecha del CV es la del último cambio del contenido o de la selección, no la del build (DOC-37 §14, §23).
const contentDate =
  process.env.CV_CONTENT_DATE ??
  execFileSync(
    "git",
    ["log", "-1", "--format=%cs", "--", "content/canonical", "cv/selection.yaml"],
    {
      encoding: "utf8",
    },
  ).trim();
if (!/^\d{4}-\d{2}-\d{2}$/.test(contentDate)) {
  console.error(`No pude leer la fecha del contenido canónico (${contentDate || "vacía"}).`);
  process.exit(1);
}

try {
  const canonical = assertCanonical(loadCanonical("content/canonical"));
  const selection = cvSelectionSchema.parse(parse(readFileSync("cv/selection.yaml", "utf8")));
  const unknown = checkSelection(canonical, selection);
  if (unknown.length > 0) {
    console.error(unknown.map((e) => `- ${e}`).join("\n"));
    process.exit(1);
  }
  const docs = {
    en: projectCv(canonical, "en", selection),
    es: projectCv(canonical, "es", selection),
  };
  const parity = checkParity(docs.en, docs.es);
  if (parity.length > 0) {
    console.error(
      `El CV en inglés y en español no coinciden:\n${parity.map((e) => `- ${e}`).join("\n")}`,
    );
    process.exit(1);
  }
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  // RenderCV busca las fuentes en fonts/ junto al YAML.
  cpSync("cv/fonts", `${out}/fonts`, { recursive: true });
  // Y la foto, como las fuentes, junto al YAML que la nombra.
  cpSync(`cv/photo/${selection.photo}`, `${out}/${selection.photo}`);
  const design = parse(readFileSync("cv/design/portfolio-theme.yaml", "utf8"));
  for (const { locale, photo, yaml } of CV_VARIANTS) {
    const doc = {
      ...(photo ? projectCv(canonical, locale, selection, { photo }) : docs[locale]),
      ...design,
      ...parse(readFileSync(`cv/locale/${locale}.yaml`, "utf8")),
      settings: { current_date: contentDate },
    };
    writeFileSync(
      `${out}/${yaml}.yaml`,
      `# Generado por pnpm cv:project desde content/canonical/. No editar a mano.\n${stringify(doc)}`,
    );
  }
  console.log(`CV proyectado en ${out}/ (contenido del ${contentDate}).`);
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
