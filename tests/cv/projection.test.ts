import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import {
  checkParity,
  checkSelection,
  CV_VARIANTS,
  cvSelectionSchema,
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
      "Projects",
      "Skills",
      "Education",
      "Certifications and Languages",
    ]);
    expect(titles(projectCv(fresh(), "es"))).toEqual([
      "Perfil",
      "Experiencia",
      "Proyectos",
      "Habilidades",
      "Educación",
      "Certificaciones e idiomas",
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
    const certs = projectCv(fresh(), "en").cv.sections["Certifications and Languages"] as Record<
      string,
      string
    >[];
    expect(certs[0]).toMatchObject({ label: "Newer Cert", details: "Example Issuer, Feb 2025" });
    const es = projectCv(fresh(), "es").cv.sections["Certificaciones e idiomas"] as Record<
      string,
      string
    >[];
    expect(es[0]!.details).toBe("Example Issuer, Feb 2025");
  });

  it("ends the certifications with one localized line of spoken languages", () => {
    const en = projectCv(fresh(), "en").cv.sections["Certifications and Languages"] as Record<
      string,
      string
    >[];
    expect(en.at(-1)).toEqual({
      id: "languages",
      label: "Languages",
      details: "Spanish (native) | English (C1)",
    });
    const es = projectCv(fresh(), "es").cv.sections["Certificaciones e idiomas"] as Record<
      string,
      string
    >[];
    expect(es.at(-1)!.details).toBe("Español (nativo) | Inglés (C1)");
  });

  it("shows bullets instead of the summary, four at most", () => {
    const c = fresh();
    const role = c.experience.find((e) => e.id === "exp-current")!;
    const base = c.highlights[0]!;
    const five = [1, 2, 3, 4, 5].map((n) => ({
      ...base,
      id: `hl-${n}`,
      statement: { en: `Bullet ${n}`, es: `Viñeta ${n}` },
    }));
    c.highlights.push(...five);
    role.highlight_ids = five.map((h) => h.id);
    const roles = projectCv(c, "en").cv.sections.Experience as Record<string, unknown>[];
    const current = roles.find((e) => e.id === "exp-current")!;
    expect(current.highlights).toEqual(["Bullet 1", "Bullet 2", "Bullet 3", "Bullet 4"]);
    expect(current).not.toHaveProperty("summary");
    role.highlight_ids = [];
    const [bare] = projectCv(c, "en").cv.sections.Experience as Record<string, unknown>[];
    expect(bare!.summary).toBeTruthy();
  });

  it("lists only the selected projects, in the selection's order", () => {
    const text = { en: "x", es: "x" };
    const sel = { ...selection, projects: { "project-beta": text, "project-alpha": text } };
    const ids = (s: CvSelection) =>
      (project(fresh(), "en", s).cv.sections.Projects as { id: string }[]).map((p) => p.id);
    expect(ids(sel)).toEqual(["project-beta", "project-alpha"]);
    expect(ids({ ...selection, projects: { "project-beta": text } })).toEqual(["project-beta"]);
  });

  it("links a project's name to its public repository", () => {
    const c = fresh();
    c.projects[0]!.repository_url = "https://github.com/example/alpha";
    const [first] = projectCv(c, "en").cv.sections.Projects as Record<string, string>[];
    expect(first!.name).toBe("[Alpha](https://github.com/example/alpha)");
  });

  it("lists only the selected certifications and reports an unknown one", () => {
    const c = fresh();
    const id = c.certifications.find((x) => x.name === "Newer Cert")!.id;
    const certs = project(c, "en", { ...selection, certifications: [id] }).cv.sections[
      "Certifications and Languages"
    ] as { id: string }[];
    expect(certs.map((x) => x.id)).toEqual([id, "languages"]);
    expect(checkSelection(c, { ...selection, certifications: ["nope"] })).toEqual([
      "cv/selection.yaml: nope no es una certificación pública.",
    ]);
  });

  it("adds a localized note after a group of skills", () => {
    const [group] = selection.skills;
    const sel = { skills: [{ ...group!, note: { en: "with review", es: "con revisión" } }] };
    const skills = project(fresh(), "es", sel).cv.sections.Habilidades as { details: string }[];
    expect(skills[0]!.details).toBe("Python, con revisión");
  });

  it("puts each project's stack in its summary, with no bullet", () => {
    const projects = projectCv(fresh(), "es").cv.sections.Proyectos as Record<string, unknown>[];
    const pending = projects.find(
      (p) =>
        p.summary ===
        "Un producto ficticio. Registro de derechos de autor en trámite. Tecnologías: Flutter.",
    );
    expect(pending).toBeDefined();
    expect(projects.every((p) => !("highlights" in p))).toBe(true);
  });

  it("shows only the selected skills, in the selection's groups", () => {
    const skills = projectCv(fresh(), "en").cv.sections.Skills as Record<string, string>[];
    expect(skills[0]).toMatchObject({ label: "Programming", details: "Python" });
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
    c.languages = [];
    expect(titles(projectCv(c, "en"))).not.toContain("Certifications and Languages");
  });

  it("states a registered copyright", () => {
    const c = fresh();
    c.projects.find((p) => p.copyright_status === "pending")!.copyright_status = "registered";
    const es = projectCv(c, "es").cv.sections.Proyectos as Record<string, string>[];
    expect(es.some((p) => p.summary!.includes("Derechos de autor registrados."))).toBe(true);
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

  it("adds the photo only when the variant asks for it", () => {
    const sel: CvSelection = { ...selection, photo: "photo.jpg" };
    for (const locale of ["en", "es"] as const) {
      expect(project(fresh(), locale, sel, { photo: true }).cv.photo).toBe("photo.jpg");
      expect(project(fresh(), locale, sel).cv).not.toHaveProperty("photo");
    }
  });

  it("defines four CV variants: each locale with and without photo", () => {
    expect(CV_VARIANTS.map((v) => [v.locale, v.photo, v.yaml, v.pdf])).toEqual([
      ["en", false, "cv.en", "Alejandro-Osorno-CV-EN"],
      ["en", true, "cv.en.photo", "Alejandro-Osorno-CV-EN-Photo"],
      ["es", false, "cv.es", "Alejandro-Osorno-CV-ES"],
      ["es", true, "cv.es.photo", "Alejandro-Osorno-CV-ES-Photo"],
    ]);
  });

  it("leaves the location out of each role", () => {
    const roles = projectCv(fresh(), "en").cv.sections.Experience as Record<string, unknown>[];
    expect(roles.every((r) => !("location" in r))).toBe(true);
  });

  it("uses the localized name of a certification when it has one", () => {
    const c = fresh();
    c.certifications[0]!.name = { en: "Newer Cert EN", es: "Certificado nuevo" };
    const en = projectCv(c, "en").cv.sections["Certifications and Languages"] as Record<
      string,
      string
    >[];
    const es = projectCv(c, "es").cv.sections["Certificaciones e idiomas"] as Record<
      string,
      string
    >[];
    expect(en.map((x) => x.label)).toContain("Newer Cert EN");
    expect(es.map((x) => x.label)).toContain("Certificado nuevo");
  });
});

describe("cvSelectionSchema", () => {
  const file = () => parse(readFileSync("cv/selection.yaml", "utf8"));

  it("accepts cv/selection.yaml", () => {
    expect(cvSelectionSchema.safeParse(file()).success).toBe(true);
  });

  it("rejects a missing translation, a missing photo and an unknown key", () => {
    const noNote = file();
    delete noNote.skills.find((g: { note?: unknown }) => g.note).note.es;
    const noSummary = file();
    delete noSummary.projects.domus.es;
    const { photo, ...noPhoto } = file();
    for (const bad of [noNote, noSummary, noPhoto, { ...noPhoto, foto: photo }])
      expect(cvSelectionSchema.safeParse(bad).success).toBe(false);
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
