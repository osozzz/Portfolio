// Integridad entre colecciones (DOC-36 §37–38). reference() de Astro no revisa nada al compilar:
// un id roto solo aparece como undefined al consultar, así que la revisión es nuestra.
import type { Canonical } from "./schema.ts";

type Axes = { id: string; publication_state: string; visibility: string; privacy_class: string };
// Las clases que pueden salir al sitio (DOC-36 §23). PUBLIC_REDACTED ya trae el texto redactado.
const exportable = new Set(["PUBLIC", "PUBLIC_REDACTED"]);
const wantsPublic = (r: Axes) => r.publication_state === "published" && r.visibility === "public";
// Público = los tres ejes de acuerdo; ninguno basta solo.
export const isPublic = (r: Axes) => wantsPublic(r) && exportable.has(r.privacy_class);

// Compara fechas de distinta precisión por el prefijo común: "2025" y "2025-06" no se contradicen.
function before(a: string, b: string): boolean {
  const n = Math.min(a.length, b.length);
  return a.slice(0, n) < b.slice(0, n);
}

export function checkIntegrity(c: Canonical): string[] {
  const errors: string[] = [];
  const collections = {
    links: c.links,
    experience: c.experience,
    highlights: c.highlights,
    education: c.education,
    certifications: c.certifications,
    languages: c.languages,
    skills: c.skills,
    projects: c.projects,
  };

  // Un registro publicado y público con una clase privada es un error de edición, no algo que se
  // esconda en silencio.
  for (const r of [c.profile, ...Object.values(collections).flat()]) {
    // El repositorio es público: lo que nunca se debe exportar no puede vivir en content/.
    if (r.privacy_class === "PRIVATE_NEVER_EXPORT")
      errors.push(
        `${r.id}: es PRIVATE_NEVER_EXPORT y el repositorio es público; ese dato no va en content/.`,
      );
    else if (wantsPublic(r) && !exportable.has(r.privacy_class))
      errors.push(`${r.id}: está publicado y público pero su privacy_class es ${r.privacy_class}.`);
  }

  // El perfil es único y obligatorio: si no es público, la validación falla en vez de esconderlo
  // (la clase privada ya la reporta la regla de arriba).
  if (!wantsPublic(c.profile))
    errors.push(`profile ${c.profile.id}: el perfil tiene que estar publicado y público.`);

  for (const [name, records] of Object.entries(collections)) {
    const seen = new Set<string>();
    for (const r of records) {
      if (seen.has(r.id)) errors.push(`${name}: el id ${r.id} está repetido.`);
      seen.add(r.id);
    }
  }

  // Referencias: el destino existe y, si el origen es público, el destino también lo es.
  const byId = (records: Axes[]) => new Map(records.map((r) => [r.id, r]));
  const targets = {
    highlights: byId(c.highlights),
    skills: byId(c.skills),
    projects: byId(c.projects),
    experience: byId(c.experience),
  };
  const refs = (from: Axes, ids: string[], to: keyof typeof targets) => {
    for (const ref of ids) {
      const target = targets[to].get(ref);
      if (!target) errors.push(`${from.id}: apunta a ${ref}, que no existe en ${to}.`);
      else if (isPublic(from) && !isPublic(target))
        errors.push(
          `${from.id}: es público y apunta a ${ref}, que no está publicado o es privado.`,
        );
    }
  };
  for (const e of c.experience) {
    refs(e, e.highlight_ids, "highlights");
    refs(e, e.technology_ids, "skills");
    refs(e, e.related_project_ids, "projects");
  }
  for (const h of c.highlights) {
    refs(h, h.related_experience_ids, "experience");
    refs(h, h.related_project_ids, "projects");
  }
  for (const e of c.education) refs(e, e.related_project_ids, "projects");
  for (const cert of c.certifications) refs(cert, cert.skill_ids, "skills");
  for (const p of c.projects) {
    refs(p, p.technology_ids, "skills");
    refs(p, p.related_experience_ids, "experience");
  }

  // Fechas coherentes en experiencia y educación (DOC-36 §9).
  for (const r of [...c.experience, ...c.education]) {
    if (r.current && r.end_date) errors.push(`${r.id}: es actual pero tiene end_date.`);
    if (!r.current && !r.end_date) errors.push(`${r.id}: no es actual y le falta end_date.`);
    if (r.end_date && before(r.end_date, r.start_date))
      errors.push(`${r.id}: end_date es anterior a start_date.`);
  }
  for (const e of c.experience) {
    if (e.positions.length === 0) continue;
    const starts = e.positions.map((p) => p.start_date);
    const last = e.positions.at(-1)!;
    if (starts[0] !== e.start_date)
      errors.push(`${e.id}: el primer cargo tiene que empezar en start_date.`);
    if (starts.some((s, i) => i > 0 && before(s, starts[i - 1]!)))
      errors.push(`${e.id}: los cargos tienen que ir en orden.`);
    if (e.end_date && starts.some((s) => before(e.end_date!, s)))
      errors.push(`${e.id}: hay un cargo que empieza después de end_date.`);
    if (last.role.en !== e.role.en || last.role.es !== e.role.es)
      errors.push(`${e.id}: role tiene que ser el último cargo de positions.`);
  }
  for (const ed of c.education) {
    if (!ed.expected_end_date) continue;
    if (!ed.current) errors.push(`${ed.id}: expected_end_date solo aplica a un programa actual.`);
    else if (before(ed.expected_end_date, ed.start_date))
      errors.push(`${ed.id}: expected_end_date es anterior a start_date.`);
  }

  for (const cert of c.certifications) {
    if (isPublic(cert) && !cert.issue_date)
      errors.push(`${cert.id}: está publicada y le falta issue_date.`);
  }

  // El único correo público es el de Contacto (DOC-36 §8, ADR-009).
  const emails = c.links.filter((l) => l.kind === "email" && isPublic(l));
  if (emails.length !== 1 || emails[0]!.id !== "contact-email")
    errors.push("links: debe haber un solo correo público y su id debe ser contact-email.");

  return errors;
}

// Los archivos locales que nombran las certificaciones tienen que existir en public/, y todo archivo
// servido desde public/credentials/ tiene que ser de una certificación pública (DOC-36 §53.5).
export function checkAssets(
  c: Canonical,
  exists: (path: string) => boolean,
  served: string[],
): string[] {
  const local = (cert: Canonical["certifications"][number]) =>
    [cert.badge_image, cert.verification_url].filter(
      (p): p is string => typeof p === "string" && p.startsWith("/"),
    );
  const missing = c.certifications.flatMap((cert) =>
    local(cert)
      .filter((p) => !exists(p))
      .map((p) => `${cert.id}: ${p} no existe en public/.`),
  );
  const used = new Set(c.certifications.filter(isPublic).flatMap(local));
  const orphans = served
    .filter((p) => !used.has(p))
    .map((p) => `public${p}: ninguna certificación pública lo usa; se serviría igual.`);
  return [...missing, ...orphans];
}

// Control del build: las páginas solo leen contenido íntegro, aunque un deploy se salte el CI.
export function assertCanonical(c: Canonical): Canonical {
  const errors = checkIntegrity(c);
  if (errors.length > 0)
    throw new Error(
      `El contenido canónico tiene errores:\n${errors.map((e) => `- ${e}`).join("\n")}`,
    );
  return c;
}
