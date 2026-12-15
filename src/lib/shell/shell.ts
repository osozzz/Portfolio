// Ciclo de vida del shell persistente (#114, DOC-42 §9-10). Un solo dueño para lo que debe
// pasar en cada navegación del ClientRouter:
// - antes del cambio, el documento nuevo recibe la apariencia viva (el router reemplaza los
//   atributos de <html>, y sin esto habría un destello de tema);
// - después del cambio, el foco va al contenido principal (el router anuncia la ruta);
// - la sincronización de apariencia arranca una sola vez por sesión de página.
import { reapplyAppearance, startAppearanceSync } from "../preferences/store.ts";

let stop: (() => void) | undefined;

export function initShell(win: Window = window): () => void {
  if (stop) return stop;
  const doc = win.document;
  const onBeforeSwap = (e: Event) => {
    const next = (e as Event & { newDocument?: Document }).newDocument;
    if (next) reapplyAppearance(next, win);
  };
  const onAfterSwap = () => doc.getElementById("content")?.focus();
  doc.addEventListener("astro:before-swap", onBeforeSwap);
  doc.addEventListener("astro:after-swap", onAfterSwap);
  const stopSync = startAppearanceSync(win);
  stop = () => {
    doc.removeEventListener("astro:before-swap", onBeforeSwap);
    doc.removeEventListener("astro:after-swap", onAfterSwap);
    stopSync();
    stop = undefined;
  };
  return stop;
}
