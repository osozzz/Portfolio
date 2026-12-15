// Aplica la apariencia guardada a <html> antes del primer pintado (DOC-42 §29, DOC-34 §51).
// Se inyecta en línea con su propio código fuente (Function.prototype.toString), así que debe ser
// autocontenida: sin imports ni variables externas. Las reglas son las de appearance.ts, y una
// prueba de paridad evita que se separen. Lo compila el bundle del servidor, que no pasa por la
// guarda del piso de navegadores (browser-floor.mjs): la prueba de humo ejecuta el script emitido
// por sí solo para atrapar helpers inyectados o sintaxis que el piso no soporte.
export function applyAppearance(doc: Document, win: Window): void {
  let saved: Record<string, unknown> | null = null;
  try {
    const raw = win.localStorage.getItem("portfolio.appearance.v1");
    const data: unknown = raw === null ? null : JSON.parse(raw);
    if (typeof data === "object" && data !== null && (data as { v?: unknown }).v === 1) {
      saved = data as Record<string, unknown>;
    }
  } catch {
    saved = null;
  }
  const get = (key: string, allowed: string[]): string => {
    const value = saved ? saved[key] : undefined;
    return typeof value === "string" && allowed.indexOf(value) !== -1
      ? value
      : (allowed[0] as string);
  };
  const el = doc.documentElement;
  const theme = get("theme", ["system", "light", "dark"]);
  const prefersDark = !!win.matchMedia && win.matchMedia("(prefers-color-scheme: dark)").matches;
  el.setAttribute("data-theme", theme === "system" ? (prefersDark ? "dark" : "light") : theme);
  // "automatic" deja el atributo sin poner: el CSS de tokens.css sigue a prefers-*.
  const optional: [string, string[]][] = [
    ["transparency", ["automatic", "full", "reduced", "off"]],
    ["motion", ["automatic", "full", "reduced"]],
  ];
  for (const [key, allowed] of optional) {
    const value = get(key, allowed);
    if (value === "automatic") el.removeAttribute("data-" + key);
    else el.setAttribute("data-" + key, value);
  }
}
