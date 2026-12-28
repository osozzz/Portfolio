// Corre cv/scripts/verify.py (Python de cv/uv.lock) contra PDFs armados en una carpeta temporal.
// Necesita uv: corre en el job `cv` de CI y en local; en un entorno sin uv se salta y lo dice.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { parse, stringify } from "yaml";
import { CV_VARIANTS, projectCv, type CvSelection } from "../../src/lib/cv/projection.ts";
import { loadCanonical } from "../../src/lib/server/canonical-file.ts";

const hasUv = spawnSync("uv", ["--version"]).status === 0;
const env = { ...process.env, PYTHONUTF8: "1", PYTHONIOENCODING: "utf-8" };
const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

const python = (code: string, ...args: string[]) =>
  spawnSync("uv", ["run", "--project", "cv", "python", "-I", "-c", code, ...args], { env });

// Arma una carpeta con la proyección mínima de un idioma y un PDF de `pages` páginas en blanco.
function workspace(pages: number) {
  const dir = mkdtempSync(join(tmpdir(), "cv-verify-"));
  dirs.push(dir);
  mkdirSync(join(dir, "pdf"));
  const doc = {
    cv: {
      name: "Ada Example",
      email: "hello@example.com",
      sections: {
        Summary: ["x"],
        Experience: [{ company: "Example Co", highlights: ["Cut errors by 95+"] }],
        Projects: [{ name: "[Alpha](https://example.com/alpha)", summary: "Ada's app" }],
      },
    },
    settings: { current_date: "2026-01-02" },
  };
  for (const v of CV_VARIANTS) {
    writeFileSync(join(dir, `${v.yaml}.yaml`), stringify(doc));
    python(
      "import sys; from pypdf import PdfWriter; w=PdfWriter(); [w.add_blank_page(595,842) for _ in range(int(sys.argv[2]))]; w.write(sys.argv[1])",
      join(dir, "pdf", `${v.pdf}.pdf`),
      String(pages),
    );
  }
  return dir;
}

const verify = (dir: string) =>
  spawnSync(
    "uv",
    [
      "run",
      "--project",
      "cv",
      "python",
      "-I",
      "cv/scripts/verify.py",
      "--yaml-dir",
      dir,
      "--pdf-dir",
      join(dir, "pdf"),
      "--meta",
      join(dir, "meta.json"),
    ],
    { env, encoding: "utf8" },
  );

// Cada prueba lanza uv y Python; con toda la suite en paralelo el primer arranque supera los 5 s por defecto.
describe.skipIf(!hasUv)("cv/scripts/verify.py", { timeout: 60_000 }, () => {
  it("rejects a CV longer than one page", () => {
    const run = verify(workspace(2));
    expect(run.status).toBe(1);
    // Todas las variantes de TypeScript se revisan también en Python.
    for (const v of CV_VARIANTS) expect(run.stderr).toContain(`${v.pdf}.pdf tiene 2 páginas`);
  });

  it("rejects a PDF that does not contain the projected text", () => {
    const run = verify(workspace(1));
    expect(run.status).toBe(1);
    expect(run.stderr).toContain("no aparece: Ada Example");
    expect(run.stderr).toContain("no aparece: Example Co");
    // También viñetas, proyectos y resúmenes: un PDF viejo no puede pasar por nuevo.
    expect(run.stderr).toContain("no aparece: Cut errors by 95+");
    expect(run.stderr).toContain("no aparece: Alpha");
    expect(run.stderr).toContain("no aparece: Ada's app");
  });

  it("rejects a photo in the wrong variant and a photo variant without one", () => {
    const dir = workspace(1);
    python(
      `import sys
from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject as N, NumberObject as I
w = PdfWriter()
page = w.add_blank_page(595, 842)
img = DecodedStreamObject()
img.set_data(bytes(3))
img.update({N("/Type"): N("/XObject"), N("/Subtype"): N("/Image"), N("/Width"): I(1), N("/Height"): I(1), N("/ColorSpace"): N("/DeviceRGB"), N("/BitsPerComponent"): I(8)})
page[N("/Resources")] = DictionaryObject({N("/XObject"): DictionaryObject({N("/Im0"): w._add_object(img)})})
w.write(sys.argv[1])`,
      join(dir, "pdf", "Alejandro-Osorno-CV-ES.pdf"),
    );
    const run = verify(dir);
    expect(run.status).toBe(1);
    expect(run.stderr).toContain("CV-ES.pdf: lleva foto y no debería");
    expect(run.stderr).toContain("CV-EN-Photo.pdf: le falta la foto");
    expect(run.stderr).not.toContain("CV-EN.pdf: lleva foto");
  });

  it("recognizes common phone formats and leaves dates alone", () => {
    const run = python(
      "import sys,json; sys.path.insert(0, 'cv/scripts'); from verify import PHONE; print(json.dumps([bool(PHONE.search(s)) for s in sys.argv[1:]]))",
      "(202) 555-0123",
      "+57 300 555 0123",
      "300-555-0123",
      "Jan 2022 – present",
      "Jun 2025 – Dec 2026",
    );
    expect(JSON.parse(run.stdout.toString())).toEqual([true, true, true, false, false]);
  });

  it("flags any email other than the public contact", () => {
    const run = python(
      "import sys,json; sys.path.insert(0, 'cv/scripts'); from verify import stray_emails; print(json.dumps(stray_emails(sys.argv[1], 'hello@example.com')))",
      "Write to hello@example.com or ada.personal@gmail.com.",
    );
    expect(JSON.parse(run.stdout.toString())).toEqual(["ada.personal@gmail.com"]);
  });

  it("reads the projected YAML the same way RenderCV's parser does", () => {
    const c = loadCanonical("content/canonical");
    const selection = parse(readFileSync("cv/selection.yaml", "utf8")) as CvSelection;
    for (const locale of ["en", "es"] as const) {
      const doc = projectCv(c, locale, selection);
      const ruamel = spawnSync(
        "uv",
        [
          "run",
          "--project",
          "cv",
          "python",
          "-I",
          "-c",
          "import sys,json; from ruamel.yaml import YAML; sys.stdout.reconfigure(encoding='utf-8'); sys.stdin.reconfigure(encoding='utf-8'); print(json.dumps(YAML(typ='safe').load(sys.stdin.read()), ensure_ascii=False, default=str))",
        ],
        { env, input: stringify(doc), encoding: "utf8" },
      );
      expect(JSON.parse(ruamel.stdout)).toEqual(JSON.parse(JSON.stringify(doc)));
    }
  });

  it("rejects a missing PDF", () => {
    const dir = workspace(1);
    rmSync(join(dir, "pdf", "Alejandro-Osorno-CV-EN-Photo.pdf"));
    const run = verify(dir);
    expect(run.status).toBe(1);
    expect(run.stderr).toContain("No existe");
    expect(run.stderr).toContain("Alejandro-Osorno-CV-EN-Photo.pdf");
  });
});

it.runIf(!hasUv)("skips the PDF verifier because uv is not installed", () => {
  expect(hasUv).toBe(false);
});
