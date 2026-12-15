// Proyección del CV (DOC-37 §6–8): del contenido canónico público al YAML que lee RenderCV.
// Solo usa los selectores públicos; cada registro lleva su id (RenderCV ignora las claves extra)
// para poder rastrearlo y comparar EN con ES.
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
import type { Canonical } from "../content/schema.ts";

type Entry = Record<string, unknown>;
// Lo que solo decide el CV (DOC-37 §26, CVP-004): qué habilidades entran y en qué grupos.
// Vive en cv/selection.yaml; el portafolio sigue mostrando todas.
export type CvSelection = {
  skills: { label: { en: string; es: string }; ids: string[] }[];
  // Resumen corto de un proyecto solo para el CV; el portafolio sigue usando el pitch completo.
  projects?: Record<string, { en: string; es: string }>;
  // Foto por idioma, como nombre de archivo dentro de cv/photo/.
  photo?: Partial<Record<Locale, string>>;
};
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
    sections: ["Summary", "Experience", "Education", "Projects", "Certifications", "Skills"],
    months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    degree: { bachelor: "Bachelor's" } as Record<string, string>,
    expected: "Expected graduation:",
    patent: { pending: "Patent pending.", granted: "Patent granted." } as Record<string, string>,
    stack: "Stack:",
    languages: "Languages",
    levels: {
      native: "Native",
      "full-professional": "Full professional",
      "professional-working": "Professional working",
      "limited-working": "Limited working",
      elementary: "Elementary",
    } as Record<string, string>,
  },
  es: {
    sections: ["Perfil", "Experiencia", "Educación", "Proyectos", "Certificaciones", "Habilidades"],
    months: ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"],
    degree: { bachelor: "Pregrado" } as Record<string, string>,
    expected: "Grado esperado:",
    patent: { pending: "Patente en trámite.", granted: "Patente otorgada." } as Record<
      string,
      string
    >,
    stack: "Tecnologías:",
    languages: "Idiomas",
    levels: {
      native: "Nativo",
      "full-professional": "Profesional completo",
      "professional-working": "Profesional",
      "limited-working": "Limitado",
      elementary: "Básico",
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

export function projectCv(c: Canonical, locale: Locale, selection: CvSelection): CvDocument {
  const l = t[locale];
  const profile = selectProfile(c, locale);
  const links = selectLinks(c);
  const email = selectLinks(c).find((x) => x.id === "contact-email");
  if (!email) throw new Error("links: falta el correo público (contact-email).");
  const skills = selectSkills(c);
  const skillName = new Map(skills.map((s) => [s.id, s.name]));
  // Los idiomas van como última línea de Habilidades y las tecnologías dentro del resumen de
  // cada proyecto: así cabe en una página sin quitar datos ni achicar la letra (DOC-37 §26).
  const [summary, experience, education, projects, certifications, skillsTitle] = l.sections;
  const spoken = selectLanguages(c, locale)
    .map((x) => `${x.name} (${l.levels[x.level]}${x.cefr ? `, ${x.cefr}` : ""})`)
    .join(", ");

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
      ...(selection.photo?.[locale] ? { photo: selection.photo[locale] } : {}),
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
          summary: e.summary,
          highlights: e.highlights,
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
        [projects!]: selectPublicProjects(c, locale).map((p) => {
          const stack = p.technology_ids.flatMap((id) => skillName.get(id) ?? []);
          const pitch = selection.projects?.[p.id]?.[locale] ?? p.pitch;
          const parts = [pitch, p.patent_status ? l.patent[p.patent_status]! : ""];
          if (stack.length) parts.push(`${l.stack} ${stack.join(", ")}.`);
          return {
            id: p.id,
            name: p.name,
            ...(p.start_date && (p.end_date || ongoing.has(p.status))
              ? { start_date: when(p.start_date), end_date: until(p.end_date) }
              : p.start_date
                ? { date: when(p.start_date) }
                : {}),
            summary: parts.filter(Boolean).join(" "),
          };
        }),
        [certifications!]: selectCertifications(c, locale).map((x) => ({
          id: x.id,
          label: x.name,
          details: `${x.issuer}, ${monthYear(x.issue_date!, locale)}`,
        })),
        [skillsTitle!]: [
          ...selection.skills.map((g) => ({
            label: g.label[locale],
            details: g.ids.flatMap((id) => skillName.get(id) ?? []).join(", "),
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
  return [
    ...selection.skills
      .flatMap((g) => g.ids)
      .filter((id) => !known.has(id))
      .map((id) => `cv/selection.yaml: ${id} no es una habilidad pública.`),
    ...Object.keys(selection.projects ?? {})
      .filter((id) => !projects.has(id))
      .map((id) => `cv/selection.yaml: ${id} no es un proyecto público.`),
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
    const key = (e: unknown) =>
      typeof e === "string" ? "text" : String((e as Entry).id ?? (e as Entry).details);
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
