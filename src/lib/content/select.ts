// Consultas puras sobre el contenido canónico (DOC-36 §39, §52): solo lo publicado y público, en un
// idioma, con un orden fijo que nunca depende del orden del archivo.
import { isPublic } from "./integrity.ts";
import { languageSchema, type Canonical } from "./schema.ts";

export type { Locale } from "../i18n/locales.ts";
import type { Locale } from "../i18n/locales.ts";
type Localized = { en: string; es: string };
const pick = (l: Localized, locale: Locale) => l[locale];
const pickOrNull = (l: Localized | null | undefined, locale: Locale) => (l ? l[locale] : null);
// Más reciente primero; empate, por id.
const newestFirst = (a: string, b: string, idA: string, idB: string) =>
  b.localeCompare(a) || idA.localeCompare(idB);

export function selectProfile(c: Canonical, locale: Locale) {
  const p = c.profile;
  return {
    id: p.id,
    display_name: p.display_name,
    short_name: p.short_name,
    professional_headline: pick(p.professional_headline, locale),
    summary: pick(p.summary, locale),
    location_public: pickOrNull(p.location_public, locale),
  };
}

export function selectLinks(c: Canonical) {
  return c.links
    .filter(isPublic)
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
    .map(({ id, kind, label, url }) => ({ id, kind, label, url }));
}

export function selectExperience(c: Canonical, locale: Locale) {
  const highlights = new Map(c.highlights.filter(isPublic).map((h) => [h.id, h]));
  return c.experience
    .filter(isPublic)
    .sort((a, b) => newestFirst(a.start_date, b.start_date, a.id, b.id))
    .map((e) => ({
      id: e.id,
      organization: e.organization,
      role: pick(e.role, locale),
      positions: e.positions.map((p) => ({ role: pick(p.role, locale), start_date: p.start_date })),
      start_date: e.start_date,
      end_date: e.end_date,
      current: e.current,
      location_mode: e.location_mode,
      public_location: pickOrNull(e.public_location, locale),
      summary: pick(e.summary, locale),
      // La integridad ya garantiza que un registro público solo apunta a destaques públicos.
      highlights: e.highlight_ids.flatMap((id) => {
        const h = highlights.get(id);
        return h ? [pick(h.statement, locale)] : [];
      }),
      technology_ids: e.technology_ids,
    }));
}

export function selectEducation(c: Canonical, locale: Locale) {
  return c.education
    .filter(isPublic)
    .sort((a, b) => newestFirst(a.start_date, b.start_date, a.id, b.id))
    .map((e) => ({
      id: e.id,
      institution: e.institution,
      program: pick(e.program, locale),
      degree_type: e.degree_type,
      start_date: e.start_date,
      end_date: e.end_date,
      expected_end_date: e.expected_end_date ?? null,
      current: e.current,
    }));
}

export function selectCertifications(c: Canonical, locale: Locale) {
  return c.certifications
    .filter(isPublic)
    .sort((a, b) => newestFirst(a.issue_date ?? "", b.issue_date ?? "", a.id, b.id))
    .map((x) => ({
      id: x.id,
      name: typeof x.name === "string" ? x.name : pick(x.name, locale),
      issuer: x.issuer,
      issue_date: x.issue_date,
      verification_url: x.verification_url ?? null,
      badge_image: x.badge_image ?? null,
      description: pickOrNull(x.description, locale),
    }));
}

// Del más alto al más bajo, en el orden del enum del esquema.
const levelRank = languageSchema.shape.level.options;

export function selectLanguages(c: Canonical, locale: Locale) {
  return c.languages
    .filter(isPublic)
    .sort(
      (a, b) => levelRank.indexOf(a.level) - levelRank.indexOf(b.level) || a.id.localeCompare(b.id),
    )
    .map((l) => ({ id: l.id, name: pick(l.name, locale), level: l.level, cefr: l.cefr ?? null }));
}

export function selectSkills(c: Canonical) {
  return c.skills
    .filter(isPublic)
    .sort((a, b) => a.name.localeCompare(b.name, "en") || a.id.localeCompare(b.id))
    .map(({ id, name, category }) => ({ id, name, category }));
}

export function selectPublicProjects(c: Canonical, locale: Locale) {
  return c.projects
    .filter(isPublic)
    .sort(
      (a, b) =>
        (a.featured_order ?? Infinity) - (b.featured_order ?? Infinity) || a.id.localeCompare(b.id),
    )
    .map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      status: p.status,
      category: p.category,
      client_name: p.client_name,
      copyright_status: p.copyright_status,
      pitch: pick(p.pitch, locale),
      start_date: p.start_date,
      end_date: p.end_date,
      technology_ids: p.technology_ids,
      repository_url: p.repository_url,
      live_url: p.live_url,
    }));
}
