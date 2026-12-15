// Escena 3D de fondo (ADR-006, #114). Decorativa: no la leen los lectores de pantalla ni recibe
// el foco. three llega en un chunk aparte, después del primer pintado. Con movimiento reducido
// (preferencia del sitio, o del sistema cuando es "automático") queda un cuadro quieto.
import { lazy, Suspense, useSyncExternalStore } from "react";

import { $appearance } from "../../lib/preferences/store";

const ThreeScene = lazy(() => import("./ThreeScene"));
const subscribe = (cb: () => void) => $appearance.listen(cb);

export function ThreeStage() {
  const motion = useSyncExternalStore(
    subscribe,
    () => $appearance.get().motion,
    () => "automatic",
  );
  const animate =
    motion === "full" ||
    (motion === "automatic" &&
      // En el servidor no hay window; ahí solo se pinta el contenedor vacío.
      typeof window !== "undefined" &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  return (
    <div className="three-stage" aria-hidden="true">
      <Suspense fallback={null}>
        <ThreeScene animate={animate} />
      </Suspense>
    </div>
  );
}
