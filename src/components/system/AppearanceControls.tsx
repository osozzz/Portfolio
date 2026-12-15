// Control mínimo de apariencia en el encabezado (#106). Su diseño final llega con Settings.
// En el servidor y en el primer render del cliente muestra los valores por defecto
// (getServerSnapshot), así la hidratación no choca; después se sincroniza con lo guardado.
import { useEffect, useState, useSyncExternalStore } from "react";

import {
  type Appearance,
  DEFAULT_APPEARANCE,
  MOTIONS,
  THEMES,
  TRANSPARENCIES,
} from "../../lib/preferences/appearance";
import type { appearanceLabels } from "../../lib/preferences/labels";
import { $appearance, setAppearance } from "../../lib/preferences/store";

export type AppearanceLabels = ReturnType<typeof appearanceLabels>;

const subscribe = (cb: () => void) => $appearance.listen(cb);
const fields = [
  ["theme", THEMES],
  ["transparency", TRANSPARENCIES],
  ["motion", MOTIONS],
] as const;

export function AppearanceControls({ labels }: { labels: AppearanceLabels }) {
  const value = useSyncExternalStore(subscribe, $appearance.get, () => DEFAULT_APPEARANCE);
  // Deshabilitado hasta hidratar: sin JavaScript no parece que funcione.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // La sincronización la arranca el shell (src/lib/shell/shell.ts), una vez por sesión.
    setReady(true);
  }, []);

  return (
    <fieldset disabled={!ready}>
      <legend>{labels.group}</legend>
      {fields.map(([key, options]) => (
        <label key={key}>
          {labels[key]}{" "}
          <select
            value={value[key]}
            onChange={(e) => setAppearance({ [key]: e.target.value } as Partial<Appearance>)}
          >
            {options.map((o) => (
              <option key={o} value={o}>
                {labels[o]}
              </option>
            ))}
          </select>
        </label>
      ))}
    </fieldset>
  );
}
