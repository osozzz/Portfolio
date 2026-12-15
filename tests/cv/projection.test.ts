import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parse, stringify } from "yaml";
import { checkParity, projectCv, type CvDocument } from "../../src/lib/cv/projection.ts";
import { loadCanonical } from "../../src/lib/server/canonical-file.ts";

const fresh = () => loadCanonical(join(import.meta.dirname, "..", "content", "fixtures", "valid"));
const titles = (d: CvDocument) => Object.keys(d.cv.sections);

describe("projectCv", () => {
  it("puts the sections in a fixed order with each locale's standard titles", () => {
    expect(titles(projectCv(fresh(), "en"))).toEqual([
      "Summary",
      "Experience",
      "Education",
      "Projects",
      "Certifications",
      "Skills",
    ]);
    expect(titles(projectCv(fresh(), "es"))).toEqual([
      "Perfil",
      "Experiencia",
      "Educación",
      "Proyectos",
      "Certificaciones",
      "Habilidades",
    ]);
  });

  it("uses only public records and never a phone", () => {
    const d = projectCv(fresh(), "en");
    const ids = d.cv.sections.Experience!.map((e) => (e as { id: string }).id);
    expect(ids).toEqual(["exp-current", "exp-past"]);
    expect(d.cv).not.toHaveProperty("phone");
    expect(d.cv.email).toBe("hello@example.com");
  });

  it("shows the current role and the first-position start date", () => {
    const [current] = projectCv(fresh(), "es").cv.sections.Experiencia! as Record<
      string,
      unknown
    >[];
    expect(current).toMatchObject({
      company: "Example Co",
      position: "Desarrolladora",
      start_date: "2025-06",
      end_date: "present",
    });
  });

  it("writes certifications as one-line entries with issuer and month", () => {
    const certs = projectCv(fresh(), "en").cv.sections.Certifications as Record<string, string>[];
    expect(certs[0]).toMatchObject({ label: "Newer Cert", details: "Example Issuer, Feb 2025" });
    const es = projectCv(fresh(), "es").cv.sections.Certificaciones as Record<string, string>[];
    expect(es[0]!.details).toBe("Example Issuer, Feb 2025");
  });

  it("groups skills under localized labels", () => {
    const skills = projectCv(fresh(), "es").cv.sections.Habilidades as Record<string, string>[];
    expect(skills).toContainEqual({ label: "Programación", details: "Python" });
  });

  it("ends the skills with one localized line of spoken languages", () => {
    const en = projectCv(fresh(), "en").cv.sections.Skills as Record<string, string>[];
    expect(en.at(-1)).toEqual({
      id: "languages",
      label: "Languages",
      details: "Spanish (Native), English (Full professional, C1)",
    });
    const es = projectCv(fresh(), "es").cv.sections.Habilidades as Record<string, string>[];
    expect(es.at(-1)!.details).toBe("Español (Nativo), Inglés (Profesional completo, C1)");
  });

  it("puts each project's stack in its summary, with no bullet", () => {
    const projects = projectCv(fresh(), "es").cv.sections.Proyectos as Record<string, unknown>[];
    const pending = projects.find(
      (p) => p.summary === "Un producto ficticio. Patente en trámite. Tecnologías: Flutter.",
    );
    expect(pending).toBeDefined();
    expect(projects.every((p) => !("highlights" in p))).toBe(true);
  });

  it("survives a YAML round trip with colons and accents", () => {
    const c = fresh();
    c.profile.summary.es = "Ingeniería: backend, integración y diseño de señales ñ.";
    const d = projectCv(c, "es");
    expect(parse(stringify(d))).toEqual(JSON.parse(JSON.stringify(d)));
  });
});

describe("checkParity", () => {
  it("accepts the two locales of the same content", () => {
    expect(checkParity(projectCv(fresh(), "en"), projectCv(fresh(), "es"))).toEqual([]);
  });

  it("reports a record that exists in one locale only", () => {
    const en = projectCv(fresh(), "en");
    const es = projectCv(fresh(), "es");
    (es.cv.sections.Experiencia as unknown[]).pop();
    expect(checkParity(en, es)).toEqual(["Experience/Experiencia: los registros no coinciden."]);
  });

  it("reports a date that differs between locales", () => {
    const en = projectCv(fresh(), "en");
    const es = projectCv(fresh(), "es");
    (es.cv.sections.Experiencia![0] as Record<string, string>).start_date = "2024-01";
    expect(checkParity(en, es)).toEqual([
      "Experience/Experiencia: exp-current tiene fechas distintas.",
    ]);
  });
});
