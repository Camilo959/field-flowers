"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Object3D } from "three";

/** Cuánto se espera al atlas del mensaje (troika) antes de precompilar sin él. */
const TEXT_WAIT_SEC = 3;

interface Saved {
  object: Object3D;
  visible: boolean;
  frustumCulled: boolean;
  castShadow: boolean;
}

/** Un `Text` de troika que todavía no tiene glifos no se dibuja, y entonces no se compila. */
function textPending(object: Object3D): boolean {
  const text = object as Object3D & { isTroikaText?: boolean; textRenderInfo?: unknown };
  return text.isTroikaText === true && !text.textRenderInfo;
}

interface Props {
  /** Si hay sombras: las piezas que solo proyectan en algún momento (flor plantada) se compilan también en el pase de profundidad. */
  shadows: boolean;
  /** Se llama una vez, cuando todos los programas están listos. */
  onReady?: () => void;
}

/**
 * Precompilación de todos los programas (H9, D-077). `gl.compile` solo recorre
 * lo visible, y el ramo, el polen del final, el mensaje y la sombra de la flor
 * plantada pasan casi todo el recorrido ocultos: sus programas se compilaban la
 * primera vez que aparecían, con tirones de 50–117 ms en el primer ciclo.
 *
 * Aquí, una sola vez, se dibuja la escena entera con todo visible y sin culling
 * dentro de una tijera de 1 px: compila los programas (también los del pase de
 * sombras) y sube los buffers a la GPU sin que se vea. Luego se restaura todo y
 * el frame normal sigue igual. Va al final del árbol: corre tras los demás
 * `useFrame` de prioridad 0.
 */
export function Precompile({ shadows, onReady }: Props) {
  const done = useRef(false);
  const waited = useRef(0);

  useFrame(({ gl, scene, camera, size }, delta) => {
    if (done.current) return;
    waited.current += delta;
    let pending = false;
    scene.traverse((object) => {
      if (textPending(object)) pending = true;
    });
    if (pending && waited.current < TEXT_WAIT_SEC) return;
    done.current = true;

    const saved: Saved[] = [];
    scene.traverse((object) => {
      saved.push({
        object,
        visible: object.visible,
        frustumCulled: object.frustumCulled,
        castShadow: object.castShadow,
      });
      object.visible = true;
      object.frustumCulled = false;
      if (shadows && object.userData.precompileShadow === true) object.castShadow = true;
    });

    const autoClear = gl.autoClear;
    gl.autoClear = false;
    gl.setScissorTest(true);
    gl.setScissor(0, size.height - 1, 1, 1);
    gl.shadowMap.needsUpdate = true;
    gl.render(scene, camera);
    gl.setScissorTest(false);
    gl.setScissor(0, 0, size.width, size.height);
    gl.autoClear = autoClear;

    for (const s of saved) {
      s.object.visible = s.visible;
      s.object.frustumCulled = s.frustumCulled;
      s.object.castShadow = s.castShadow;
    }
    onReady?.();
  });

  return null;
}
