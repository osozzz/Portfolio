// Proyección del CV (DOC-37 §6–8): del contenido canónico público al YAML que lee RenderCV.
// Solo usa los selectores públicos; cada registro lleva su id (RenderCV ignora las claves extra)
// para poder rastrearlo y comparar EN con ES.
import { z } from "astro/zod";
import {
  selectCertifications,
  selectEducation,
  selectExperience,
  selectLanguages,
  selectLinks,
  selectProfile,
  selectPublicProjects,
  selectSkills,
  type Locale,
} from "../content/select.ts";
import { localized, type Canonical } from "../content/schema.ts";
import { LOCALES } from "../i18n/locales.ts";

type Entry = Record<string, unknown>;
// Lo que solo decide el CV (DOC-37 §26, CVP-004): qué habilidades entran y en qué grupos.
// Vive en cv/selection.yaml; el portafolio sigue mostrando todas.
export const cvSelectionSchema = z.strictObject({
  // `note` cierra la línea con un texto que no es una habilidad (p. ej. cómo se usa la IA).
  skills: z.array(
    z.strictObject({ label: localized, ids: z.array(z.string()), note: localized.optional() }),
  ),
  // Qué certificaciones entran; sin la lista, entran todas las públicas.
  certifications: z.array(z.string()).optional(),
  // Qué proyectos entran, en qué orden y con qué resumen corto; sin la lista, entran todos con su
  // pitch. El portafolio sigue usando el pitch completo.
  projects: z.record(z.string(), localized).optional(),
  // La foto, como nombre de archivo dentro de cv/photo/; solo la llevan las variantes con foto.
  photo: z.string().regex(/^[\w-]+\.(jpg|jpeg|png)$/),
});
type SelectionFile = z.output<typeof cvSelectionSchema>;
// El archivo siempre trae la foto; projectCv no la necesita para las variantes sin foto.
export type CvSelection = Omit<SelectionFile, "photo"> & Partial<Pick<SelectionFile, "photo">>;

// Cuatro CV: cada idioma con foto y sin foto (decisión del 22/12/2026). `yaml` es el nombre de la
// proyección en cv/generated/ y `pdf` el del archivo en public/cv/, ambos sin extensión.
export const CV_VARIANTS = LOCALES.flatMap((locale) =>
  [false, true].map((photo) => ({
    locale,
    photo,
    yaml: `cv.${locale}${photo ? ".photo" : ""}`,
    pdf: `Alejandro-Osorno-CV-${locale.toUpperCase()}${photo ? "-Photo" : ""}`,
  })),
);
export type CvDocument = {
  cv: {
    name: string;
    headline: string;
    location?: string;
    photo?: string;
    email: string;
    website?: string;
    social_networks: { network: string; username: string }[];
    sections: Record<string, Entry[] | string[]>;
  };
};

const t = {
  en: {
    sections: [
      "Summary",
      "Experience",
      "Projects",
      "Skills",
      "Education",
      "Certifications and Languages",
    ],
    months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    degree: { bachelor: "Bachelor's" } as Record<string, string>,
    expected: "Expected graduation:",
    copyright: {
      pending: "Copyright registration in progress.",
      registered: "Registered copyright.",
    } as Record<string, string>,
    stack: "Stack:",
    languages: "Languages",
    levels: {
      native: "native",
      "full-professional": "full professional",
      "professional-working": "professional working",
      "limited-working": "limited working",
      elementary: "elementary",
    } as Record<string, string>,
  },
  es: {
    sections: [
      "Perfil",
      "Experiencia",
      "Proyectos",
      "Habilidades",
      "Educación",
      "Certificaciones e idiomas",
    ],
    months: ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"],
    degree: { bachelor: "Pregrado" } as Record<string, string>,
    expected: "Grado esperado:",
    copyright: {
      pending: "Registro de derechos de autor en trámite.",
      registered: "Derechos de autor registrados.",
    } as Record<string, string>,
    stack: "Tecnologías:",
    languages: "Idiomas",
    levels: {
      native: "nativo",
      "full-professional": "profesional completo",
      "professional-working": "profesional",
      "limited-working": "limitado",
      elementary: "básico",
    } as Record<string, string>,
  },
};

// Las mismas abreviaturas se le pasan a RenderCV en cv/locale/*.yaml (una prueba lo exige), para que
// las fechas de RenderCV y las de las certificaciones se lean igual.
export const monthAbbreviations = { en: t.en.months, es: t.es.months };
const monthYear = (date: string, locale: Locale) =>
  date.length >= 7
    ? `${t[locale].months[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`
    : date.slice(0, 4);
// RenderCV lee "2022" como enero de 2022; un año solo va como número para que imprima "2022" y no
// invente un mes que el contenido canónico no tiene (CVP-023).
const when = (d: string) => (/^\d{4}$/.test(d) ? Number(d) : d);
const until = (d: string | null | undefined) => (d ? when(d) : "present");
const username = (url: string) => url.replace(/\/+$/, "").split("/").at(-1)!;

// Estados en los que un proyecto sin fecha de fin sigue en curso; los demás no dicen "presente".
const ongoing = new Set([
  "concept",
  "planning",
  "in-development",
  "private-beta",
  "live",
  "coming-soon",
]);

export function projectCv(
  c: Canonical,
  locale: Locale,
  selection: CvSelection,
  { photo = false }: { photo?: boolean } = {},
): CvDocument {
  const l = t[locale];
  const profile = selectProfile(c, locale);
  const links = selectLinks(c);
  const email = links.find((x) => x.id === "contact-email");
  if (!email) throw new Error("links: falta el correo público (contact-email).");
  const skills = selectSkills(c);
  const skillName = new Map(skills.map((s) => [s.id, s.name]));
  // Los idiomas van como última línea de Certificaciones e idiomas y las tecnologías dentro del resumen de
  // cada proyecto: así cabe en una página sin quitar datos ni achicar la letra (DOC-37 §26).
  const [summary, experience, projectsTitle, skillsTitle, education, certifications] = l.sections;
  const spoken = selectLanguages(c, locale)
    .map((x) => `${x.name} (${x.cefr ?? l.levels[x.level]})`)
    .join(" | ");
  const chosen = selection.projects && Object.keys(selection.projects);
  const allProjects = selectPublicProjects(c, locale);
  const projects = chosen
    ? chosen.flatMap((id) => allProjects.find((p) => p.id === id) ?? [])
    : allProjects;

  const social = links
    .filter((x) => x.kind === "github" || x.kind === "linkedin")
    .map((x) => ({
      network: x.kind === "github" ? "GitHub" : "LinkedIn",
      username: username(x.url),
    }));

  return {
    cv: {
      name: profile.display_name,
      headline: profile.professional_headline,
      ...(profile.location_public ? { location: profile.location_public } : {}),
      ...(photo && selection.photo ? { photo: selection.photo } : {}),
      email: email.url.replace(/^mailto:/, ""),
      ...(links.find((x) => x.kind === "website")
        ? { website: links.find((x) => x.kind === "website")!.url }
        : {}),
      social_networks: social,
      // Una sección sin registros públicos no se imprime: RenderCV dejaría el título solo.
      sections: nonEmpty({
        [summary!]: [profile.summary],
        [experience!]: selectExperience(c, locale).map((e) => ({
          id: e.id,
          company: e.organization,
          position: e.role,
          start_date: when(e.start_date),
          end_date: until(e.end_date),
          // Con viñetas, el resumen repetiría lo mismo; máximo cuatro para que quepa en una página.
          ...(e.highlights.length
            ? { highlights: e.highlights.slice(0, 4) }
            : { summary: e.summary }),
        })),
        [projectsTitle!]: projects.map((p) => {
          const stack = p.technology_ids.flatMap((id) => skillName.get(id) ?? []);
          const pitch = selection.projects?.[p.id]?.[locale] ?? p.pitch;
          const parts = [pitch, p.copyright_status ? l.copyright[p.copyright_status]! : ""];
          if (stack.length) parts.push(`${l.stack} ${stack.join(", ")}.`);
          return {
            id: p.id,
            name: p.repository_url ? `[${p.name}](${p.repository_url})` : p.name,
            ...(p.start_date && (p.end_date || ongoing.has(p.status))
              ? { start_date: when(p.start_date), end_date: until(p.end_date) }
              : p.start_date
                ? { date: when(p.start_date) }
                : {}),
            summary: parts.filter(Boolean).join(" "),
          };
        }),
        [skillsTitle!]: selection.skills.map((g) => ({
          // Las notas se traducen: la paridad compara las habilidades, no el texto.
          id: g.ids.join(" "),
          label: g.label[locale],
          details: [
            ...g.ids.flatMap((id) => skillName.get(id) ?? []),
            ...(g.note ? [g.note[locale]] : []),
          ].join(", "),
        })),
        [education!]: selectEducation(c, locale).map((e) => ({
          id: e.id,
          institution: e.institution,
          area: e.program,
          ...(e.degree_type ? { degree: degree(e.degree_type) } : {}),
          start_date: when(e.start_date),
          end_date: until(e.end_date),
          ...(e.expected_end_date
            ? { summary: `${l.expected} ${monthYear(e.expected_end_date, locale)}` }
            : {}),
        })),
        [certifications!]: [
          ...selectCertifications(c, locale)
            .filter((x) => selection.certifications?.includes(x.id) ?? true)
            .map((x) => ({
              id: x.id,
              label: x.name,
              details: `${x.issuer}, ${monthYear(x.issue_date!, locale)}`,
            })),
          ...(spoken ? [{ id: "languages", label: l.languages, details: spoken }] : []),
        ],
      }),
    },
  };

  function degree(type: string) {
    const label = l.degree[type];
    if (!label) throw new Error(`education: no hay traducción para el título ${type}.`);
    return label;
  }
}

const nonEmpty = (sections: Record<string, Entry[] | string[]>) =>
  Object.fromEntries(Object.entries(sections).filter(([, entries]) => entries.length > 0));

// Cada habilidad elegida tiene que existir y ser pública; si no, el CV callaría un error de datos.
export function checkSelection(c: Canonical, selection: CvSelection): string[] {
  const known = new Set(selectSkills(c).map((s) => s.id));
  const projects = new Set(selectPublicProjects(c, "en").map((p) => p.id));
  const certifications = new Set(selectCertifications(c, "en").map((x) => x.id));
  return [
    ...selection.skills
      .flatMap((g) => g.ids)
      .filter((id) => !known.has(id))
      .map((id) => `cv/selection.yaml: ${id} no es una habilidad pública.`),
    ...Object.keys(selection.projects ?? {})
      .filter((id) => !projects.has(id))
      .map((id) => `cv/selection.yaml: ${id} no es un proyecto público.`),
    ...(selection.certifications ?? [])
      .filter((id) => !certifications.has(id))
      .map((id) => `cv/selection.yaml: ${id} no es una certificación pública.`),
  ];
}

// Paridad estructural EN/ES (DOC-37 §8): mismos registros, mismas fechas, mismos enlaces.
export function checkParity(en: CvDocument, es: CvDocument): string[] {
  const errors: string[] = [];
  for (const k of ["email", "website"] as const)
    if (en.cv[k] !== es.cv[k]) errors.push(`cabecera: ${k} es distinto.`);
  if (JSON.stringify(en.cv.social_networks) !== JSON.stringify(es.cv.social_networks))
    errors.push("cabecera: las redes son distintas.");
  const a = Object.entries(en.cv.sections);
  const b = Object.entries(es.cv.sections);
  if (a.length !== b.length) return [...errors, "las secciones no coinciden."];
  a.forEach(([titleEn, entriesEn], i) => {
    const [titleEs, entriesEs] = b[i]!;
    const key = (e: unknown) => (typeof e === "string" ? "text" : String((e as Entry).id));
    if (JSON.stringify(entriesEn.map(key)) !== JSON.stringify(entriesEs.map(key))) {
      errors.push(`${titleEn}/${titleEs}: los registros no coinciden.`);
      return;
    }
    entriesEn.forEach((e, j) => {
      if (typeof e === "string") return;
      const o = entriesEs[j] as Entry;
      if (e.start_date !== o.start_date || e.end_date !== o.end_date || e.date !== o.date)
        errors.push(`${titleEn}/${titleEs}: ${String(e.id)} tiene fechas distintas.`);
    });
  });
  return errors;
}
