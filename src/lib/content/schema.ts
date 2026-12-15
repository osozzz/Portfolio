// Esquemas del contenido profesional canónico (DOC-36 §6–15, §20–21). Los usan las colecciones de
// Astro (src/content.config.ts) y el validador de Node (scripts/content/validate.ts).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "astro/zod";
import { parse } from "yaml";

const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Usa minúsculas, números y guiones.");
const text = z.string().trim().min(1);

// Fechas canónicas con precisión honesta: YYYY, YYYY-MM o YYYY-MM-DD (DOC-36 §20). El YAML convierte
// "2023" en número y algunos parsers convierten "2025-06-03" en Date; aquí todo vuelve a texto.
const date = z
  .union([z.string(), z.number().int(), z.date()])
  .transform((v) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v)))
  .pipe(
    z
      .string()
      .regex(
        /^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/,
        "Usa YYYY, YYYY-MM o YYYY-MM-DD.",
      ),
  );

// Sin texto vacío en ningún idioma: falta una traducción = error, nunca se mezcla (DOC-36 §19).
// Archivos de credenciales que sirve el sitio: solo dentro de public/credentials/.
const credentialAsset = z
  .string()
  .regex(
    /^\/credentials\/[a-z0-9-]+\.(pdf|svg|png|webp)$/,
    "Usa /credentials/<nombre>.<pdf|svg|png|webp>.",
  );

export const localized = z.strictObject({ en: text, es: text });
const ids = z.array(id).default([]);

// Los cuatro ejes no se mezclan (DOC-36 §21, §23).
const axes = {
  publication_state: z.enum(["draft", "published", "archived"]),
  visibility: z.enum(["public", "private"]),
  privacy_class: z.enum([
    "PUBLIC",
    "PUBLIC_REDACTED",
    "INTERNAL_REFERENCE",
    "PRIVATE_NEVER_EXPORT",
  ]),
  // Procedencia: solo para quien edita (DOC-36 §22).
  source_note: z.string().optional(),
  last_verified_at: date.optional(),
};

export const profileSchema = z.strictObject({
  id,
  display_name: text,
  short_name: text,
  professional_headline: localized,
  summary: localized,
  location_public: localized.nullable(),
  ...axes,
});

export const linkSchema = z
  .strictObject({
    id,
    kind: z.enum([
      "email",
      "github",
      "linkedin",
      "website",
      "repository",
      "live_demo",
      "credential",
      "other",
    ]),
    label: text,
    url: z.string(),
    order: z.number().int(),
    ...axes,
  })
  .refine(
    (l) => (l.kind === "email" ? /^mailto:[^@\s]+@[^@\s]+$/ : /^https:\/\/\S+$/).test(l.url),
    {
      message: "Un correo va como mailto:…; los demás enlaces, con https://.",
      path: ["url"],
    },
  );

export const experienceSchema = z.strictObject({
  id,
  organization: text,
  role: localized,
  // Cargos dentro de la misma empresa, del primero al actual (p. ej. practicante → analista).
  positions: z.array(z.strictObject({ role: localized, start_date: date })).default([]),
  start_date: date,
  end_date: date.nullable(),
  current: z.boolean(),
  location_mode: z.enum(["onsite", "hybrid", "remote", "mixed"]).nullable(),
  public_location: localized.nullable(),
  summary: localized,
  highlight_ids: ids,
  technology_ids: ids,
  related_project_ids: ids,
  ...axes,
});

export const highlightSchema = z.strictObject({
  id,
  statement: localized,
  evidence_level: z.enum(["verified", "supported", "qualitative"]),
  evidence_note: z.string().nullable().optional(),
  metric_value: z.number().nullable().optional(),
  metric_unit: z.string().nullable().optional(),
  related_experience_ids: ids,
  related_project_ids: ids,
  ...axes,
});

export const educationSchema = z.strictObject({
  id,
  institution: text,
  program: localized,
  degree_type: z.string().nullable(),
  start_date: date,
  end_date: date.nullable(),
  expected_end_date: date.optional(),
  current: z.boolean(),
  summary: localized.nullable().optional(),
  related_project_ids: ids,
  ...axes,
});

export const certificationSchema = z.strictObject({
  id,
  name: text,
  issuer: text,
  issue_date: date.nullable(),
  expiration_date: date.nullable().optional(),
  credential_id: z.string().nullable().optional(),
  // Verificación externa (https) o un documento propio servido desde public/credentials/.
  verification_url: z
    .union([z.url({ protocol: /^https$/ }), credentialAsset])
    .nullable()
    .optional(),
  badge_image: credentialAsset.nullable().optional(),
  description: localized.nullable().optional(),
  skill_ids: ids,
  ...axes,
});

export const languageSchema = z.strictObject({
  id,
  name: localized,
  // Vocabulario estable, sin porcentajes (DOC-36 §13).
  level: z.enum([
    "native",
    "full-professional",
    "professional-working",
    "limited-working",
    "elementary",
  ]),
  cefr: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).optional(),
  ...axes,
});

export const skillSchema = z.strictObject({
  id,
  name: text,
  category: z.enum([
    "language",
    "framework",
    "platform",
    "database",
    "cloud",
    "tool",
    "integration",
    "design",
    "methodology",
  ]),
  ...axes,
});

export const projectSchema = z.strictObject({
  id,
  slug: id,
  name: text,
  status: z.enum([
    "concept",
    "planning",
    "in-development",
    "private-beta",
    "live",
    "paused",
    "archived",
    "coming-soon",
  ]),
  category: z.enum(["personal-product", "professional", "academic", "experiment", "open-source"]),
  featured: z.boolean(),
  featured_order: z.number().int().nullable(),
  start_date: date.nullable(),
  end_date: date.nullable(),
  client_name: z.string().nullable(),
  patent_status: z.enum(["pending", "granted"]).nullable(),
  role_summary: localized.nullable().optional(),
  pitch: localized,
  technology_ids: ids,
  related_experience_ids: ids,
  repository_url: z.url({ protocol: /^https$/ }).nullable(),
  live_url: z.url({ protocol: /^https$/ }).nullable(),
  ...axes,
});

export const collectionSchemas = {
  profile: profileSchema,
  links: linkSchema,
  experience: experienceSchema,
  highlights: highlightSchema,
  education: educationSchema,
  certifications: certificationSchema,
  languages: languageSchema,
  skills: skillSchema,
  projects: projectSchema,
} as const;

type Schemas = typeof collectionSchemas;
export type Canonical = { profile: z.output<Schemas["profile"]> } & {
  [K in Exclude<keyof Schemas, "profile">]: z.output<Schemas[K]>[];
};

// Lee content/canonical/*.yaml y valida cada archivo; el error nombra el archivo y el campo.
export function loadCanonical(dir: string): Canonical {
  const out: Record<string, unknown> = {};
  for (const [name, schema] of Object.entries(collectionSchemas)) {
    const file = `${name}.yaml`;
    const result = z.array(schema).safeParse(parse(readFileSync(join(dir, file), "utf8")));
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
