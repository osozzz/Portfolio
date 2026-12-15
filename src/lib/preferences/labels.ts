// Textos del control de apariencia: se resuelven en el servidor y viajan como props a la isla,
// así el catálogo completo no llega al navegador.
import { t } from "../i18n/messages.ts";
import type { Locale } from "../i18n/locales.ts";

export function appearanceLabels(locale: Locale) {
  const keys = [
    "group",
    "theme",
    "transparency",
    "motion",
    "system",
    "light",
    "dark",
    "automatic",
    "full",
    "reduced",
    "off",
  ] as const;
  return Object.fromEntries(keys.map((k) => [k, t(locale, `appearance.${k}`)])) as Record<
    (typeof keys)[number],
    string
  >;
}

export function audioLabels(locale: Locale) {
  const keys = ["prompt", "yes", "no", "control"] as const;
  return Object.fromEntries(keys.map((k) => [k, t(locale, `audio.${k}`)])) as Record<
    (typeof keys)[number],
    string
  >;
}
