// Lee y valida content/canonical/*.yaml desde el disco (validador y pruebas). Solo servidor: usa node:fs.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "astro/zod";
import { parse } from "yaml";
import { collectionSchemas, type Canonical } from "../content/schema.ts";

// Mismo parser que Astro (fechas YAML como Date) para que validador y build lean igual. El error
// nombra el archivo y el campo.
export function loadCanonical(dir: string): Canonical {
  const out: Record<string, unknown> = {};
  for (const [name, schema] of Object.entries(collectionSchemas)) {
    const file = `${name}.yaml`;
    const result = z
      .array(schema)
      .safeParse(parse(readFileSync(join(dir, file), "utf8"), { customTags: ["timestamp"] }));
    if (!result.success) {
      const issues = result.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`);
      throw new Error(`${file} no es válido:\n${issues.join("\n")}`);
    }
    out[name] = result.data;
  }
  const profiles = out.profile as unknown[];
  if (profiles.length !== 1)
    throw new Error(`profile.yaml debe tener un solo perfil y tiene ${profiles.length}.`);
  return { ...out, profile: profiles[0] } as Canonical;
}
