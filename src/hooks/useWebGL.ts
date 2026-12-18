import { useSyncExternalStore } from "react";

let cached: boolean | null = null;

function probe(): boolean {
  if (cached === null) {
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
      cached = gl !== null;
      // Solo era una prueba: se libera el contexto para no gastar uno de los pocos que hay.
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      cached = false;
    }
  }
  return cached;
}

const subscribeNever = () => () => {};

/** Si el navegador puede crear un contexto WebGL. En el servidor, `true` (no decide). */
export function useWebGL(): boolean {
  return useSyncExternalStore(subscribeNever, probe, () => true);
}
