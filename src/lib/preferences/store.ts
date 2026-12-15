// Estado vivo de la apariencia en el cliente (ADR-004: nanostores). Lee y guarda solo a través
// del repositorio, aplica los atributos de <html> con las mismas reglas del bootstrap y se
// sincroniza con otras pestañas y con el tema del sistema.
import { atom } from "nanostores";

import {
  APPEARANCE_KEY,
  type Appearance,
  DEFAULT_APPEARANCE,
  parseAppearance,
  readAppearance,
  resolveTheme,
  writeAppearance,
} from "./appearance.ts";

export const $appearance = atom<Appearance>({ ...DEFAULT_APPEARANCE });

const DARK = "(prefers-color-scheme: dark)";

function storageOf(win: Window): Storage | undefined {
  try {
    return win.localStorage;
  } catch {
    return undefined;
  }
}

function apply(value: Appearance, win: Window): void {
  const el = win.document.documentElement;
  el.setAttribute("data-theme", resolveTheme(value.theme, win.matchMedia?.(DARK).matches ?? false));
  for (const key of ["transparency", "motion"] as const) {
    if (value[key] === "automatic") el.removeAttribute(`data-${key}`);
    else el.setAttribute(`data-${key}`, value[key]);
  }
}

export function setAppearance(patch: Partial<Appearance>, win: Window = window): void {
  const next = { ...$appearance.get(), ...patch };
  $appearance.set(next);
  // Si el almacenamiento falla, el cambio vale para esta sesión.
  writeAppearance(next, storageOf(win));
  apply(next, win);
}

export function startAppearanceSync(win: Window = window): () => void {
  $appearance.set(readAppearance(storageOf(win)));
  const onStorage = (e: StorageEvent) => {
    if (e.key !== APPEARANCE_KEY && e.key !== null) return;
    const value = parseAppearance(e.newValue);
    $appearance.set(value);
    apply(value, win);
  };
  const onScheme = () => {
    if ($appearance.get().theme === "system") apply($appearance.get(), win);
  };
  const mq = win.matchMedia?.(DARK);
  win.addEventListener("storage", onStorage);
  mq?.addEventListener("change", onScheme);
  return () => {
    win.removeEventListener("storage", onStorage);
    mq?.removeEventListener("change", onScheme);
  };
}
