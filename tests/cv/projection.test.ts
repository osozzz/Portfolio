import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import {
  checkParity,
  checkSelection,
  monthAbbreviations,
  projectCv as project,
  type CvDocument,
  type CvSelection,
} from "../../src/lib/cv/projection.ts";
import { loadCanonical } from "../../src/lib/server/canonical-file.ts";

const fresh = () => loadCanonical(join(import.meta.dirname, "..", "content", "fixtures", "valid"));
const titles = (d: CvDocument) => Object.keys(d.cv.sections);
const selection: CvSelection = {
  skills: [{ label: { en: "Programming", es: "Programación" }, ids: ["skill-python"] }],
};
const projectCv = (c: ReturnType<typeof fresh>, locale: "en" | "es") =>
  project(c, locale, selection);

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

  it("shows only the selected skills, in the selection's groups", () => {
    const skills = projectCv(fresh(), "en").cv.sections.Skills as Record<string, string>[];
    expect(skills[0]).toEqual({ label: "Programming", details: "Python" });
    expect(JSON.stringify(skills)).not.toContain("Flutter");
  });

  it("reports a selected skill that is missing or not public", () => {
    expect(checkSelection(fresh(), selection)).toEqual([]);
    const bad = { skills: [{ label: { en: "X", es: "X" }, ids: ["skill-nope"] }] };
    expect(checkSelection(fresh(), bad)).toEqual([
      "cv/selection.yaml: skill-nope no es una habilidad pública.",
    ]);
  });

  it("passes year-only dates as years so RenderCV does not invent a month", () => {
    const [edu] = projectCv(fresh(), "en").cv.sections.Education as Record<string, unknown>[];
    expect(edu!.start_date).toBe(2022);
    const projects = projectCv(fresh(), "en").cv.sections.Projects as Record<string, unknown>[];
    expect(projects.map((p) => p.start_date)).toContain(2025);
    expect(projects.map((p) => p.start_date)).toContain("2025-01");
  });

  it("drops a section that has no public entries", () => {
    const c = fresh();
    c.certifications = [];
    expect(titles(projectCv(c, "en"))).not.toContain("Certifications");
  });

  it("states a granted patent", () => {
    const c = fresh();
    c.projects.find((p) => p.patent_status === "pending")!.patent_status = "granted";
    const es = projectCv(c, "es").cv.sections.Proyectos as Record<string, string>[];
    expect(es.some((p) => p.summary!.includes("Patente otorgada."))).toBe(true);
  });

  it("refuses a degree type it cannot translate", () => {
    const c = fresh();
    c.education[0]!.degree_type = "doctorate";
    expect(() => projectCv(c, "en")).toThrow(
      "education: no hay traducción para el título doctorate.",
    );
  });

  it("formats a month-precision expected graduation", () => {
    const c = fresh();
    c.education[0]!.expected_end_date = "2027-06";
    const [edu] = projectCv(c, "es").cv.sections.Educación as Record<string, string>[];
    expect(edu!.summary).toBe("Grado esperado: Jun 2027");
  });

  it("shows only the start of a paused project, never present", () => {
    const c = fresh();
    const p = c.projects.find((x) => x.start_date === "2025-01")!;
    p.status = "paused";
    const [first] = (projectCv(c, "en").cv.sections.Projects as Record<string, unknown>[]).filter(
      (x) => x.id === p.id,
    );
    expect(first).toMatchObject({ date: "2025-01" });
    expect(first).not.toHaveProperty("end_date");
  });

  it("explains a missing public contact email", () => {
    const c = fresh();
    c.links = c.links.filter((x) => x.id !== "contact-email");
    expect(() => projectCv(c, "en")).toThrow("links: falta el correo público (contact-email).");
  });

  it("uses the CV's short summary for a project when the selection has one", () => {
    const c = fresh();
    const id = c.projects[0]!.id;
    const sel: CvSelection = { ...selection, projects: { [id]: { en: "Short.", es: "Corto." } } };
    const es = project(c, "es", sel).cv.sections.Proyectos as Record<string, string>[];
    expect(es.find((p) => p.id === id)!.summary).toMatch(/^Corto\./);
  });

  it("reports a short summary for a project that is not public", () => {
    const sel: CvSelection = { ...selection, projects: { nope: { en: "x", es: "x" } } };
    expect(checkSelection(fresh(), sel)).toEqual([
      "cv/selection.yaml: nope no es un proyecto público.",
    ]);
  });

  it("adds the photo only to the locales that list it", () => {
    const sel: CvSelection = { ...selection, photo: { es: "photo.jpg" } };
    expect(project(fresh(), "es", sel).cv.photo).toBe("photo.jpg");
    expect(project(fresh(), "en", sel).cv).not.toHaveProperty("photo");
  });

  it("leaves the location out of each role", () => {
    const roles = projectCv(fresh(), "en").cv.sections.Experience as Record<string, unknown>[];
    expect(roles.every((r) => !("location" in r))).toBe(true);
  });

  it("uses the localized name of a certification when it has one", () => {
    const c = fresh();
    c.certifications[0]!.name = { en: "Newer Cert EN", es: "Certificado nuevo" };
    const en = projectCv(c, "en").cv.sections.Certifications as Record<string, string>[];
    const es = projectCv(c, "es").cv.sections.Certificaciones as Record<string, string>[];
    expect(en.map((x) => x.label)).toContain("Newer Cert EN");
    expect(es.map((x) => x.label)).toContain("Certificado nuevo");
  });
});

describe("month abbreviations", () => {
  it("match the ones RenderCV is told to use in cv/locale", () => {
    for (const locale of ["en", "es"] as const) {
      const file = parse(readFileSync(`cv/locale/${locale}.yaml`, "utf8"));
      expect(file.locale.month_abbreviations).toEqual(monthAbbreviations[locale]);
    }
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
