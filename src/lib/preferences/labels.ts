// Textos de los controles del shell: se resuelven en el servidor y viajan como props a la isla,
// así el catálogo completo no llega al navegador.
import { t } from "../i18n/messages.ts";
import type { Locale } from "../i18n/locales.ts";

function labelsFor<K extends string>(locale: Locale, prefix: string, keys: readonly K[]) {
  return Object.fromEntries(keys.map((k) => [k, t(locale, `${prefix}.${k}` as never)])) as Record<
    K,
    string
  >;
}

const APPEARANCE = [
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
const AUDIO = ["prompt", "yes", "no", "control", "playing", "paused", "off"] as const;

export const appearanceLabels = (locale: Locale) => labelsFor(locale, "appearance", APPEARANCE);
export const audioLabels = (locale: Locale) => labelsFor(locale, "audio", AUDIO);
