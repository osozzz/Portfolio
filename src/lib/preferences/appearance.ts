// Repositorio de preferencias de apariencia (DOC-42 §28, §82). Es el único código que conoce la
// llave de almacenamiento; los componentes usan el store, nunca localStorage.

export const THEMES = ["system", "light", "dark"] as const;
export const TRANSPARENCIES = ["automatic", "full", "reduced", "off"] as const;
export const MOTIONS = ["automatic", "full", "reduced"] as const;

export type Appearance = {
  theme: (typeof THEMES)[number];
  transparency: (typeof TRANSPARENCIES)[number];
  motion: (typeof MOTIONS)[number];
};

export const APPEARANCE_KEY = "portfolio.appearance.v1";
const VERSION = 1;

export const DEFAULT_APPEARANCE: Appearance = Object.freeze({
  theme: "system",
  transparency: "automatic",
  motion: "automatic",
});

function pick<T extends string>(allowed: readonly T[], value: unknown, fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

// Otra versión, JSON inválido o algo que no es objeto → valores por defecto. Un campo inválido
// vuelve a su valor por defecto sin tocar los demás.
export function parseAppearance(raw: string | null): Appearance {
  let data: unknown;
  try {
    data = raw === null ? null : JSON.parse(raw);
  } catch {
    return { ...DEFAULT_APPEARANCE };
  }
  if (typeof data !== "object" || data === null || (data as { v?: unknown }).v !== VERSION) {
    return { ...DEFAULT_APPEARANCE };
  }
  const d = data as Record<string, unknown>;
  return {
    theme: pick(THEMES, d.theme, DEFAULT_APPEARANCE.theme),
    transparency: pick(TRANSPARENCIES, d.transparency, DEFAULT_APPEARANCE.transparency),
    motion: pick(MOTIONS, d.motion, DEFAULT_APPEARANCE.motion),
  };
}

// Modo privado de Safari o cookies bloqueadas: acceder a localStorage lanza; se sigue con los
// valores por defecto.
export function readAppearance(storage?: Pick<Storage, "getItem">): Appearance {
  try {
    return parseAppearance(storage ? storage.getItem(APPEARANCE_KEY) : null);
  } catch {
    return { ...DEFAULT_APPEARANCE };
  }
}

// Si no se puede guardar (cuota, modo privado), el cambio vale solo para esta sesión.
export function writeAppearance(value: Appearance, storage?: Pick<Storage, "setItem">): void {
  try {
    storage?.setItem(APPEARANCE_KEY, JSON.stringify({ v: VERSION, ...value }));
  } catch {
    // sin almacenamiento: nada que hacer
  }
}

export function resolveTheme(theme: Appearance["theme"], prefersDark: boolean): "light" | "dark" {
  return theme === "system" ? (prefersDark ? "dark" : "light") : theme;
}
