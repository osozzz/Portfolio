// Escena 3D de fondo (ADR-006, #114). Decorativa: no la leen los lectores de pantalla ni recibe
// el foco. three llega en un chunk aparte, después del primer pintado. Con movimiento reducido
// (preferencia del sitio, o del sistema cuando es "automático") queda un cuadro quieto.
import {
  Component,
  lazy,
  type ReactNode,
  Suspense,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";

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

const REDUCE = "(prefers-reduced-motion: reduce)";
const subscribeSystem = (cb: () => void) => {
  const mq = window.matchMedia(REDUCE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

export function ThreeStage() {
  const motion = useSyncExternalStore(
    subscribe,
    () => $appearance.get().motion,
    () => "automatic",
  );
  const systemReduce = useSyncExternalStore(
    subscribeSystem,
    () => window.matchMedia(REDUCE).matches,
    () => true,
  );
  // El lienzo solo se crea en el cliente: en el HTML del servidor quedaría con style en línea (CSP)
  // y obligaría a cargar three en el servidor.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const animate = motion === "full" || (motion === "automatic" && !systemReduce);
  return (
    <div className="three-stage" aria-hidden="true">
      {mounted && (
        <Quiet>
          <Suspense fallback={null}>
            <ThreeScene animate={animate} />
          </Suspense>
        </Quiet>
      )}
    </div>
  );
}
