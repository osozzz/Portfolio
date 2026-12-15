// Contenido de la escena (#114): un solo Canvas para toda la sesión, que solo dibuja cuando hace
// falta (frameloop "demand"). El presupuesto real de la escena es #115.
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import type { Mesh } from "three";

function Shape({ animate }: { animate: boolean }) {
  const mesh = useRef<Mesh>(null);
  const invalidate = useThree((s) => s.invalidate);
  // Con "demand" el bucle se detiene solo; al volver a animar hay que pedir el primer cuadro.
  useEffect(() => {
    if (animate) invalidate();
  }, [animate, invalidate]);
  useFrame((state, delta) => {
    if (!animate || !mesh.current) return;
    mesh.current.rotation.y += delta * 0.15;
    mesh.current.rotation.x += delta * 0.05;
    state.invalidate();
  });
  return (
    <mesh ref={mesh} rotation={[0.4, 0.6, 0]}>
      <icosahedronGeometry args={[1.4, 0]} />
      <meshStandardMaterial color="#5fa8a0" flatShading />
    </mesh>
  );
}

export default function ThreeScene({ animate }: { animate: boolean }) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 5] }}
      // R3F pone pointer-events:auto en línea; la escena es decorativa y no debe recibir punteros.
      style={{ pointerEvents: "none" }}
    >
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 4, 5]} intensity={1.2} />
      <Shape animate={animate} />
    </Canvas>
  );
}
