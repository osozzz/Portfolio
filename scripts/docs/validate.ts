// pnpm docs:validate — revisa la documentación canónica y que MANIFEST.json esté al día (DOC-51 §28).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { checkDocs, statusProblems } from "./checks.ts";
import { filesUnder, manifestProblems, type Manifest } from "./manifest.ts";

const root = process.cwd();
const paths = filesUnder(root, "docs", [".md"])
  .concat(["README.md", "CONTRIBUTING.md", "SECURITY.md"].filter((p) => existsSync(join(root, p))))
  .sort();

const files = paths.map((path) => ({ path, text: readFileSync(join(root, path), "utf8") }));
const manifest = JSON.parse(readFileSync(join(root, "MANIFEST.json"), "utf8")) as Manifest;
// Día en UTC: el mismo en CI y en local salvo cerca de la medianoche, sin efecto en un margen de 30 días.
const today = new Date().toISOString().slice(0, 10);
const problems = [...checkDocs(files), ...statusProblems(files, today), ...manifestProblems(root, manifest)];

for (const { file, message } of problems) console.error(`${file}: ${message}`);
console.log(problems.length === 0 ? `docs: ${files.length} files OK` : `docs: ${problems.length} problem(s)`);
process.exitCode = problems.length === 0 ? 0 : 1;
