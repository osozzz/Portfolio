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
export type CvDocument = {
  cv: {
    name: string;
    headline: string;
    location?: string;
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
    patent: "Patent pending.",
    stack: "Stack:",
    groups: [
      "Programming",
      "Frameworks",
      "Data & cloud",
      "Integrations & platforms",
      "Tools & methods",
    ],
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
    patent: "Patente en trámite.",
    stack: "Tecnologías:",
    groups: [
      "Programación",
      "Frameworks",
      "Datos y nube",
      "Integraciones y plataformas",
      "Herramientas y métodos",
    ],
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

// Categorías de habilidades agrupadas para que quepan en pocas líneas (DOC-37 §26).
const groups = [
  ["language"],
  ["framework"],
  ["database", "cloud"],
  ["integration", "platform"],
  ["tool", "design", "methodology"],
];

// Mismas abreviaturas que usa RenderCV en sus fechas, para que todo el CV se lea igual.
const monthYear = (date: string, locale: Locale) =>
  date.length >= 7
    ? `${t[locale].months[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`
    : date.slice(0, 4);
const username = (url: string) => url.replace(/\/+$/, "").split("/").at(-1)!;

export function projectCv(c: Canonical, locale: Locale): CvDocument {
  const l = t[locale];
  const profile = selectProfile(c, locale);
  const links = selectLinks(c);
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
      email: links.find((x) => x.id === "contact-email")!.url.replace(/^mailto:/, ""),
      ...(links.find((x) => x.kind === "website")
        ? { website: links.find((x) => x.kind === "website")!.url }
        : {}),
      social_networks: social,
      sections: {
        [summary!]: [profile.summary],
        [experience!]: selectExperience(c, locale).map((e) => ({
          id: e.id,
          company: e.organization,
          position: e.role,
          start_date: e.start_date,
          end_date: e.end_date ?? "present",
          ...(e.public_location ? { location: e.public_location } : {}),
          summary: e.summary,
          highlights: e.highlights,
        })),
        [education!]: selectEducation(c, locale).map((e) => ({
          id: e.id,
          institution: e.institution,
          area: e.program,
          ...(e.degree_type ? { degree: l.degree[e.degree_type] ?? e.degree_type } : {}),
          start_date: e.start_date,
          end_date: e.end_date ?? "present",
          ...(e.expected_end_date ? { summary: `${l.expected} ${e.expected_end_date}` } : {}),
        })),
        [projects!]: selectPublicProjects(c, locale).map((p) => {
          const stack = p.technology_ids.flatMap((id) => skillName.get(id) ?? []);
          const parts = [p.pitch, p.patent_status === "pending" ? l.patent : ""];
          if (stack.length) parts.push(`${l.stack} ${stack.join(", ")}.`);
          return {
            id: p.id,
            name: p.name,
            ...(p.start_date
              ? { start_date: p.start_date, end_date: p.end_date ?? "present" }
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
          ...groups.flatMap((cats, i) => {
            const names = skills.filter((s) => cats.includes(s.category)).map((s) => s.name);
            return names.length ? [{ label: l.groups[i]!, details: names.join(", ") }] : [];
          }),
          ...(spoken ? [{ id: "languages", label: l.languages, details: spoken }] : []),
        ],
      },
    },
  };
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
      if (e.start_date !== o.start_date || e.end_date !== o.end_date)
        errors.push(`${titleEn}/${titleEs}: ${String(e.id)} tiene fechas distintas.`);
    });
  });
  return errors;
}
