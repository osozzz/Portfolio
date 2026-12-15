// Valida el contenido canónico (DOC-36 §37): esquemas por archivo y luego integridad entre colecciones.
// Uso: node scripts/content/validate.ts [carpeta]; por defecto, content/canonical.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { checkAssets, checkIntegrity } from "../../src/lib/content/integrity.ts";
import { loadCanonical } from "../../src/lib/server/canonical-file.ts";
import { CATALOGS, missingKeys } from "../../src/lib/i18n/messages.ts";

const dir = process.argv[2] ?? "content/canonical";
try {
  const canonical = loadCanonical(dir);
  const errors = [
    ...checkIntegrity(canonical),
    ...checkAssets(
      canonical,
      (path) => existsSync(join("public", path)),
      readdirSync("public/credentials").map((f) => `/credentials/${f}`),
    ),
    // DOC-10 §5: ninguna clave de interfaz puede faltar en un idioma.
    ...missingKeys(CATALOGS).map(
      ({ locale, key }) => `src/i18n/${locale}.json: falta la clave "${key}"`,
    ),
  ];
  if (errors.length > 0) {
    console.error(`El contenido canónico tiene ${errors.length} error(es):`);
    errors.forEach((e) => console.error(`- ${e}`));
    process.exit(1);
  }
  console.log(`Contenido canónico válido (${dir}).`);
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
