import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { assertCanonical, checkAssets, checkIntegrity } from "../../src/lib/content/integrity.ts";
import { loadCanonical, type Canonical } from "../../src/lib/content/schema.ts";

const valid = join(import.meta.dirname, "fixtures", "valid");

// Copia los datos de ejemplo a una carpeta temporal y deja cambiar un archivo.
function withFile(name: string, edit: (text: string) => string): string {
  const dir = mkdtempSync(join(tmpdir(), "canonical-"));
  cpSync(valid, dir, { recursive: true });
  const path = join(dir, `${name}.yaml`);
  writeFileSync(path, edit(readFileSync(path, "utf8")));
  return dir;
}

const fresh = (): Canonical => loadCanonical(valid);

describe("loadCanonical", () => {
  it("parses the valid fixtures", () => {
    const c = fresh();
    expect(c.profile.display_name).toBe("Ada Example");
    expect(c.experience).toHaveLength(3);
    // Las fechas con solo año llegan como texto, no como número.
    expect(c.experience[1]?.start_date).toBe("2023");
  });

  it("rejects an unknown key and names the file", () => {
    const dir = withFile("skills", (t) =>
      t.replace("category: language", "category: language\n  level: 90"),
    );
    expect(() => loadCanonical(dir)).toThrow(/skills\.yaml/);
  });

  it("rejects an empty translation", () => {
    const dir = withFile("highlights", (t) =>
      t.replace("es: Entregó integraciones para varios equipos.", 'es: ""'),
    );
    expect(() => loadCanonical(dir)).toThrow(/highlights\.yaml/);
  });

  it("rejects a date with an impossible month", () => {
    const dir = withFile("education", (t) => t.replace("start_date: 2022", "start_date: 2022-13"));
    expect(() => loadCanonical(dir)).toThrow(/education\.yaml/);
  });

  it("rejects a profile file with more than one entry", () => {
    const dir = withFile("profile", (t) => t + t.replace("id: ada-example", "id: ada-copy"));
    expect(() => loadCanonical(dir)).toThrow(/profile\.yaml/);
  });
});

describe("checkIntegrity", () => {
  it("accepts the valid fixtures", () => {
    expect(checkIntegrity(fresh())).toEqual([]);
  });

  const cases: [string, (c: Canonical) => void, RegExp][] = [
    ["duplicate id", (c) => c.skills.push({ ...c.skills[0]! }), /skill-python/],
    ["unknown skill", (c) => c.projects[0]!.technology_ids.push("skill-nope"), /skill-nope/],
    [
      "public record pointing to a draft",
      (c) => {
        c.highlights[0]!.publication_state = "draft";
      },
      /highlight-integrations/,
    ],
    [
      "current with an end date",
      (c) => {
        c.experience[0]!.end_date = "2026-01";
      },
      /exp-current/,
    ],
    [
      "finished without an end date",
      (c) => {
        c.experience[1]!.end_date = null;
      },
      /exp-past/,
    ],
    [
      "end before start",
      (c) => {
        c.experience[1]!.end_date = "2022";
      },
      /exp-past/,
    ],
    [
      "position before the experience starts",
      (c) => {
        c.experience[0]!.positions[0]!.start_date = "2025-01";
      },
      /exp-current/,
    ],
    [
      "published certification without a date",
      (c) => {
        c.certifications[2]!.publication_state = "published";
      },
      /cert-undated/,
    ],
    ["no contact email", (c) => c.links.splice(0, 1), /contact-email/],
    [
      "public record with a private privacy class",
      (c) => {
        c.languages[1]!.privacy_class = "PRIVATE_NEVER_EXPORT";
      },
      /lang-en/,
    ],
    [
      "public profile with an internal privacy class",
      (c) => {
        c.profile.privacy_class = "INTERNAL_REFERENCE";
      },
      /ada-example/,
    ],
  ];

  it.each(cases)("reports %s", (_name, mutate, pattern) => {
    const c = fresh();
    mutate(c);
    const errors = checkIntegrity(c);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(pattern);
  });
});

describe("credential assets", () => {
  it("accepts a local badge and a local document", () => {
    const dir = withFile("certifications", (t) =>
      t.replace(
        "verification_url: https://example.com/verify/newer",
        "verification_url: /credentials/newer.pdf\n  badge_image: /credentials/newer.svg",
      ),
    );
    const cert = loadCanonical(dir).certifications[0];
    expect(cert?.badge_image).toBe("/credentials/newer.svg");
    expect(cert?.verification_url).toBe("/credentials/newer.pdf");
  });

  it("rejects a local path outside /credentials/", () => {
    const dir = withFile("certifications", (t) =>
      t.replace(
        "verification_url: https://example.com/verify/newer",
        "verification_url: /secret/report.pdf",
      ),
    );
    expect(() => loadCanonical(dir)).toThrow(/certifications\.yaml/);
  });

  it("reports a local asset that does not exist under public/", () => {
    const c = fresh();
    c.certifications[0] = {
      ...c.certifications[0]!,
      badge_image: "/credentials/missing.svg",
      verification_url: "/credentials/here.pdf",
    };
    const errors = checkAssets(c, (path) => path === "/credentials/here.pdf");
    expect(errors).toEqual(["cert-newer: /credentials/missing.svg no existe en public/."]);
  });
});

describe("profile and build guard", () => {
  it("rejects a profile that is not public", () => {
    const c = fresh();
    c.profile = { ...c.profile, publication_state: "draft", visibility: "private" };
    expect(checkIntegrity(c)).toContain(
      "profile ada-example: el perfil tiene que estar publicado y público.",
    );
  });

  it("assertCanonical throws with every integrity error", () => {
    const c = fresh();
    c.profile = { ...c.profile, visibility: "private" };
    expect(() => assertCanonical(c)).toThrow(/el perfil tiene que estar publicado y público/);
    expect(assertCanonical(fresh())).toBeDefined();
  });
});
