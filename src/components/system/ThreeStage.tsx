// Escena 3D de fondo (ADR-006, #114). Decorativa: no la leen los lectores de pantalla ni recibe
// el foco. three llega en un chunk aparte, después del primer pintado. Con movimiento reducido
// (preferencia del sitio, o del sistema cuando es "automático") queda un cuadro quieto.
import { Component, lazy, type ReactNode, Suspense, useSyncExternalStore } from "react";

import { $appearance } from "../../lib/preferences/store";

const ThreeScene = lazy(() => import("./ThreeScene"));
const subscribe = (cb: () => void) => $appearance.listen(cb);

// Sin WebGL (o si el chunk no carga) la escena desaparece en silencio: es decorativa (ADR-006 §5).
class Quiet extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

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
      <Quiet>
        <Suspense fallback={null}>
          <ThreeScene animate={animate} />
        </Suspense>
      </Quiet>
    </div>
  );
}
