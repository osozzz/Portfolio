// @ts-check
import { isDeepStrictEqual } from "node:util";

// Piso de navegadores de DOC-50 §31: el baseline-widely-available de Vite 8.
export const BROWSER_FLOOR = ["chrome111", "edge111", "firefox114", "safari16.4", "ios16.4"];

/**
 * Plugin de Vite: Astro 7 compila el bundle del cliente con target "esnext"; esto lo baja al piso
 * documentado y hace fallar el build si el target efectivo del cliente se desvía de él.
 * @returns {import("vite").Plugin}
 */
export function browserFloor() {
  return {
    name: "browser-floor",
    configEnvironment(name, config, env) {
      // Se reemplaza en sitio: devolverlo haría que Vite lo fusionara con el "esnext" de Astro.
      if (name === "client" && env.command === "build") {
        config.build ??= {};
        config.build.target = BROWSER_FLOOR;
      }
    },
    configResolved(config) {
      const target = config.environments.client?.build.target;
      if (target !== undefined && !isDeepStrictEqual(target, BROWSER_FLOOR)) {
        throw new Error(
          `El target del cliente es ${JSON.stringify(target)} y DOC-50 §31 fija ${BROWSER_FLOOR.join(", ")}.`,
        );
      }
    },
  };
}
