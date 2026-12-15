// Registro de idiomas y negociación de la raíz (DOC-10 §2 y §3A, DOC-42 §51).
export const LOCALES = ["en", "es"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

// Cookie explícita → mejor coincidencia de Accept-Language por q → inglés. Nunca refleja la entrada.
export function negotiateLocale(cookie: string | undefined, acceptLanguage: string | null): Locale {
  if (isLocale(cookie)) return cookie;
  let best: { locale: Locale; q: number } | undefined;
  for (const part of (acceptLanguage ?? "").split(",")) {
    const [tag = "", ...params] = part.trim().split(";");
    const base = tag.trim().toLowerCase().split("-")[0];
    const qParam = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
    const q = qParam ? Number(qParam.slice(2)) : 1;
    if (!isLocale(base) || !Number.isFinite(q) || q <= 0) continue;
    if (!best || q > best.q) best = { locale: base, q };
  }
  return best?.locale ?? DEFAULT_LOCALE;
}

// Misma ruta, consulta y fragmento en el otro idioma; los segmentos técnicos no se traducen.
export function switchLocalePath(path: string, target: Locale): string {
  const match = /^\/([^/?#]*)(.*)$/.exec(path);
  const [first = "", rest = ""] = match ? [match[1], match[2]] : ["", path];
  if (isLocale(first)) return `/${target}${rest}`;
  const tail = `/${first}${rest}`;
  return tail === "/" ? `/${target}/` : `/${target}${tail}`;
}
