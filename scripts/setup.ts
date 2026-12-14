// Monta el entorno local en un paso (#91): pnpm setup. Solo usa la librería estándar de Node,
// así que corre antes de instalar dependencias. Es idempotente: una segunda corrida no cambia nada.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export function checkVersions(
  actual: { node: string; pnpm: string },
  expected: { nodeMajor: string; pnpm: string },
): string[] {
  const errors: string[] = [];
  const nodeMajor = actual.node.replace(/^v/, "").split(".")[0];
  if (nodeMajor !== expected.nodeMajor) {
    errors.push(`Este proyecto usa Node ${expected.nodeMajor} (.nvmrc) y tienes ${actual.node}.`);
  }
  if (actual.pnpm !== expected.pnpm) {
    errors.push(
      `Este proyecto usa pnpm ${expected.pnpm} (packageManager) y tienes ${actual.pnpm || "otro"}.`,
    );
  }
  return errors;
}

export function ensureEnvLocal(root: string): "created" | "kept" {
  const target = join(root, ".env.local");
  if (existsSync(target)) return "kept";
  copyFileSync(join(root, ".env.example"), target);
  return "created";
}

// supabase status sale con 0 aunque solo corra Postgres (db:start:ci o un start que falló a medias);
// en ese caso lista los servicios detenidos.
export function stackRunning(status: number, output: string): boolean {
  return status === 0 && !output.includes("Stopped services");
}

// En Windows pnpm y docker son .cmd/.exe que necesitan la shell para resolverse.
function run(command: string, args: string[], quiet = false): number {
  const result = spawnSync(command, args, {
    stdio: quiet ? "ignore" : "inherit",
    shell: process.platform === "win32",
  });
  return result.status ?? 1;
}

function step(label: string, command: string, args: string[]): void {
  console.log(`\n→ ${label}`);
  if (run(command, args) !== 0) {
    console.error(
      `\nNo pudimos completar: ${label}. Revisa el error de arriba y vuelve a correr pnpm setup.`,
    );
    process.exit(1);
  }
}

function main(): void {
  const root = process.cwd();
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
    packageManager: string;
  };
  const pnpmVersion = spawnSync("pnpm", ["--version"], {
    encoding: "utf8",
    shell: process.platform === "win32",
  }).stdout.trim();
  const errors = checkVersions(
    { node: process.version, pnpm: pnpmVersion },
    {
      nodeMajor: readFileSync(join(root, ".nvmrc"), "utf8").trim(),
      pnpm: pkg.packageManager.replace(/^pnpm@/, ""),
    },
  );
  if (errors.length > 0) {
    errors.forEach((e) => console.error(e));
    process.exit(1);
  }

  // Antes de instalar, para no esperar la descarga de Chromium y enterarse al final.
  const docker = spawnSync("docker", ["info"], {
    stdio: "ignore",
    shell: process.platform === "win32",
    timeout: 30_000,
  });
  if (docker.status !== 0) {
    console.error(
      "\nDocker no está corriendo o no está instalado. Abre Docker Desktop y vuelve a correr pnpm setup.",
    );
    process.exit(1);
  }

  step("Instalando dependencias", "pnpm", ["install", "--frozen-lockfile"]);
  step("Instalando Chromium para Playwright", "pnpm", [
    "exec",
    "playwright",
    "install",
    "chromium",
  ]);
  console.log(
    `\n→ .env.local: ${ensureEnvLocal(root) === "created" ? "creado desde .env.example" : "ya existe, no se toca"}`,
  );

  const status = spawnSync("pnpm", ["exec", "supabase", "status"], {
    encoding: "utf8",
    shell: process.platform === "win32",
  });
  if (stackRunning(status.status ?? 1, `${status.stdout}${status.stderr}`)) {
    console.log("\n→ Supabase local ya está corriendo");
  } else {
    // supabase start no levanta los servicios que faltan en un stack a medias: hay que apagarlo antes.
    if (status.status === 0) step("Apagando el stack a medias", "pnpm", ["db:stop"]);
    step("Arrancando Supabase local", "pnpm", ["db:start"]);
  }
  step("Recreando la base local con el seed sintético", "pnpm", ["db:reset"]);
  console.log("\nListo. Corre pnpm dev para abrir el sitio.");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
