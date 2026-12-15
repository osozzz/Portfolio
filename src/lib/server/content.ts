// Lee el contenido canónico desde las colecciones de Astro y lo arma en la misma forma que usan
// las consultas puras de src/lib/content/select.ts.
import { getCollection } from "astro:content";
import { assertCanonical } from "../content/integrity.ts";
import { collectionSchemas, type Canonical } from "../content/schema.ts";

export async function getCanonical(): Promise<Canonical> {
  const names = Object.keys(collectionSchemas) as (keyof typeof collectionSchemas)[];
  const entries = await Promise.all(names.map((name) => getCollection(name)));
  const out = Object.fromEntries(names.map((name, i) => [name, entries[i]!.map((e) => e.data)]));
  return assertCanonical({ ...out, profile: (out.profile as unknown[])[0] } as Canonical);
}
