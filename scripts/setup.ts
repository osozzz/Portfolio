// Monta el entorno local en un paso (#91): pnpm setup. Solo usa la librería estándar de Node,
// así que corre antes de instalar dependencias. Repetirlo da el mismo resultado, pero recrea la
// base local: las filas que hayas agregado a mano se pierden.
import { spawnSync, type SpawnSyncOptions } from "node:child_process";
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
// en ese caso lista los servicios detenidos. supabase start no levanta los que faltan sobre un stack
// que ya corre, así que un stack a medias se apaga y se vuelve a arrancar.
export function stackAction(status: number, output: string): "keep" | "start" | "restart" {
  if (status !== 0) return "start";
  return output.includes("Stopped services") ? "restart" : "keep";
}

// status es null cuando docker info no responde a tiempo (por ejemplo, Docker Desktop arrancando).
export function dockerReady(result: { status: number | null }): boolean {
  return result.status === 0;
}

// La versión real de pnpm viene en npm_config_user_agent ("pnpm/12.23.0 npm/? node/..."); la del
// PATH puede ser otra si pnpm cambió de versión por packageManager.
export function pnpmVersionFrom(userAgent: string | undefined): string | undefined {
  return userAgent?.match(/^pnpm\/(\S+)/)?.[1];
}

// En Windows pnpm y docker son .cmd/.exe que necesitan la shell. Con shell, Node pide una sola línea
// de comando (DEP0190). Unirla es seguro porque aquí todos los argumentos son constantes del script.
export function commandFor(
  platform: NodeJS.Platform,
  command: string,
  args: string[],
): [string, string[]] {
  return platform === "win32" ? [[command, ...args].join(" "), []] : [command, args];
}

function runCommand(command: string, args: string[], options: SpawnSyncOptions = {}) {
  const [file, fileArgs] = commandFor(process.platform, command, args);
  return spawnSync(file, fileArgs, { ...options, shell: process.platform === "win32" });
}

function step(label: string, command: string, args: string[]): void {
  console.log(`\n→ ${label}`);
  if (runCommand(command, args, { stdio: "inherit" }).status !== 0) {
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
  const pnpmVersion =
    pnpmVersionFrom(process.env.npm_config_user_agent) ??
    String(runCommand("pnpm", ["--version"], { encoding: "utf8" }).stdout).trim();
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
  if (!dockerReady(runCommand("docker", ["info"], { stdio: "ignore", timeout: 30_000 }))) {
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

  const status = runCommand("pnpm", ["exec", "supabase", "status"], { encoding: "utf8" });
  const action = stackAction(status.status ?? 1, `${status.stdout}${status.stderr}`);
  if (action === "keep") {
    console.log("\n→ Supabase local ya está corriendo");
  } else {
    if (action === "restart") step("Apagando el stack a medias", "pnpm", ["db:stop"]);
    step("Arrancando Supabase local", "pnpm", ["db:start"]);
  }
  step("Recreando la base local con el seed sintético", "pnpm", ["db:reset"]);
  console.log("\nListo. Corre pnpm dev para abrir el sitio.");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
