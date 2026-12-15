// Catálogos de interfaz por idioma (DOC-42 §50). El contenido profesional vive aparte, en content/.
import en from "../../i18n/en.json" with { type: "json" };
import es from "../../i18n/es.json" with { type: "json" };
import { LOCALES, type Locale } from "./locales.ts";

export type MessageKey = keyof typeof en;
export const CATALOGS: Record<Locale, Record<MessageKey, string>> = { en, es };

export function t(locale: Locale, key: MessageKey): string {
  const message = CATALOGS[locale][key];
  if (!message) throw new Error(`Falta la clave "${key}" en ${locale}.`);
  return message;
}

// Claves que algún idioma tiene y otro no (o tiene vacías): el build no debe mostrar claves crudas.
export function missingKeys(catalogs: Record<Locale, Record<string, string>>) {
  const keys = new Set(LOCALES.flatMap((locale) => Object.keys(catalogs[locale])));
  return LOCALES.flatMap((locale) =>
    [...keys]
      .sort()
      .filter((key) => !catalogs[locale][key]?.trim())
      .map((key) => ({ locale, key })),
  );
}
