import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadCanonical } from "../../src/lib/server/canonical-file.ts";
import {
  selectCertifications,
  selectEducation,
  selectExperience,
  selectLanguages,
  selectLinks,
  selectProfile,
  selectPublicProjects,
  selectSkills,
} from "../../src/lib/content/select.ts";

const fresh = () => loadCanonical(join(import.meta.dirname, "fixtures", "valid"));

describe("content selectors", () => {
  it("flattens the profile to one locale", () => {
    const p = selectProfile(fresh(), "es");
    expect(p.professional_headline).toBe("Ingeniera de ejemplo");
    expect(p.location_public).toBe("Ciudad Ejemplo");
  });

  it("returns only published and public experience, newest first", () => {
    const roles = selectExperience(fresh(), "es").map((e) => e.role);
    expect(roles).toEqual(["Desarrolladora", "Asistente"]);
  });

  it("keeps the positions of an experience in the chosen locale", () => {
    const [current] = selectExperience(fresh(), "en");
    expect(current?.positions.map((p) => p.role)).toEqual(["Intern", "Developer"]);
    expect(current?.highlights).toEqual(["Shipped integrations for several teams."]);
  });

  it("excludes private records", () => {
    const c = fresh();
    c.experience[1]!.visibility = "private";
    expect(selectExperience(c, "en").map((e) => e.id)).toEqual(["exp-current"]);
  });

  it("excludes records whose privacy class is not public", () => {
    const c = fresh();
    c.skills[0]!.privacy_class = "INTERNAL_REFERENCE";
    expect(selectSkills(c).map((s) => s.name)).toEqual(["Flutter"]);
  });

  it("breaks date ties by id", () => {
    const c = fresh();
    c.certifications[0]!.issue_date = "2024-06";
    const ids = selectCertifications(c, "en").map((x) => x.id);
    expect(ids).toEqual(["cert-newer", "cert-older"]);
  });

  it("orders certifications newest first and hides drafts", () => {
    const ids = selectCertifications(fresh(), "en").map((x) => x.id);
    expect(ids).toEqual(["cert-newer", "cert-older"]);
  });

  it("passes the badge image through, or null when there is none", () => {
    const c = fresh();
    c.certifications[0] = { ...c.certifications[0]!, badge_image: "/credentials/newer.svg" };
    const badges = selectCertifications(c, "en").map((x) => x.badge_image);
    expect(badges).toEqual(["/credentials/newer.svg", null]);
  });

  it("orders projects by featured_order", () => {
    const names = selectPublicProjects(fresh(), "en").map((p) => p.name);
    expect(names).toEqual(["Alpha", "Beta"]);
  });

  it("returns education, languages, skills and links in one locale", () => {
    const c = fresh();
    expect(selectEducation(c, "es")[0]?.program).toBe("Ingeniería de Sistemas");
    expect(selectLanguages(c, "es").map((l) => l.name)).toEqual(["Español", "Inglés"]);
    expect(selectSkills(c).map((s) => s.name)).toEqual(["Flutter", "Python"]);
    expect(selectLinks(c).map((l) => l.id)).toEqual(["contact-email", "github"]);
  });
});
