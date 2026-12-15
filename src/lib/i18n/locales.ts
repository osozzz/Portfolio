// Registro de idiomas y negociación de la raíz (DOC-10 §2 y §3A, DOC-42 §51).
export const LOCALES = ["en", "es"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

// Cookie explícita → mejor coincidencia de Accept-Language por q (RFC 9110) → inglés. Nunca refleja la entrada.
export function negotiateLocale(cookie: string | undefined, acceptLanguage: string | null): Locale {
  if (isLocale(cookie)) return cookie;
  let best: { locale: Locale; q: number } | undefined;
  for (const part of (acceptLanguage ?? "").split(",")) {
    const [tag = "", ...params] = part.trim().split(";");
    const base = tag.trim().toLowerCase().split("-")[0];
    // El comodín acepta cualquier idioma: equivale al predeterminado.
    const locale = base === "*" ? DEFAULT_LOCALE : base;
    const qParam = params.map((p) => p.trim().toLowerCase()).find((p) => p.startsWith("q="));
    const q = qParam ? Number(qParam.slice(2)) : 1;
    if (!isLocale(locale) || !Number.isFinite(q) || q <= 0 || q > 1) continue;
    if (!best || q > best.q) best = { locale, q };
  }
  return best?.locale ?? DEFAULT_LOCALE;
}

// Misma ruta, consulta y fragmento en el otro idioma; los segmentos técnicos no se traducen.
export function switchLocalePath(path: string, target: Locale): string {
  const [, first = "", rest = ""] = /^\/([^/?#]*)(.*)$/.exec(path) ?? [];
  return isLocale(first) ? `/${target}${rest}` : path;
}
