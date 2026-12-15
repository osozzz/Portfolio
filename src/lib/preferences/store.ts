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

function apply(value: Appearance, win: Window, doc: Document = win.document): void {
  const el = doc.documentElement;
  el.setAttribute("data-theme", resolveTheme(value.theme, win.matchMedia?.(DARK).matches ?? false));
  for (const key of ["transparency", "motion"] as const) {
    if (value[key] === "automatic") el.removeAttribute(`data-${key}`);
    else el.setAttribute(`data-${key}`, value[key]);
  }
}

export function setAppearance(patch: Partial<Appearance>, win: Window = window): void {
  // Se fusiona sobre lo guardado ahora, no sobre la memoria: si otra pestaña cambió algo y su
  // evento no llegó, no se pisa su elección. Sin almacenamiento, la memoria es la fuente.
  const storage = storageOf(win);
  const base = storage ? readAppearance(storage) : $appearance.get();
  const next = { ...base, ...patch };
  $appearance.set(next);
  writeAppearance(next, storage);
  apply(next, win);
}

// Vuelve a aplicar el valor vivo a otro documento. El ClientRouter (#114) reemplaza los atributos de
// <html> al navegar: debe llamarlo en astro:before-swap con event.newDocument.
export function reapplyAppearance(doc: Document, win: Window = window): void {
  apply($appearance.get(), win, doc);
}

export function startAppearanceSync(win: Window = window): () => void {
  // Aplica lo leído: el almacenamiento pudo cambiar entre el bootstrap y la hidratación.
  const initial = readAppearance(storageOf(win));
  $appearance.set(initial);
  apply(initial, win);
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
