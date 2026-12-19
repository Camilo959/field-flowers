"use client";

import { useFrame } from "@react-three/fiber";
import { useRef, type RefObject } from "react";
import { advanceWind, setWindEye, setWindGust, type WindUniforms } from "@/engine/flowers/wind";
import { smoothstep } from "@/engine/noise";
import type { JourneyRuntime } from "@/hooks/useJourney";
import { MAX_DELTA_SEC } from "./frameOrder";

/** La ráfaga sube en este tiempo y se apaga en lo que queda de la transición. */
const GUST_RISE_SEC = 0.6;

interface Props {
  wind: WindUniforms;
  /** Sin él (el `/lab`), no hay ráfagas de transición. */
  runtimeRef?: RefObject<JourneyRuntime>;
  /** `timing.transitionSec`: la ráfaga dura lo mismo que el cambio de atmósfera. */
  gustSec?: number;
}

/**
 * Hace correr el uniform de tiempo del viento con el delta real (sigue en pausa)
 * y dispara la ráfaga al cambiar de capítulo (ART_DIRECTION §8, D-053). También
 * deja la posición de la cámara en `uEye` para los fundidos por distancia. Sin
 * render ni estado de React.
 */
export function WindClock({ wind, runtimeRef, gustSec = 3 }: Props) {
  const seen = useRef({ chapter: 0, reset: -1, since: Infinity });

  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, MAX_DELTA_SEC);
    advanceWind(wind, dt);
    // Después del rig (prioridad 0 > −2): la cámara ya está en su sitio de este frame.
    setWindEye(wind, camera.position);
    const r = runtimeRef?.current;
    if (!r) return;
    const s = seen.current;
    if (r.resetCount !== s.reset) {
      // Reinicio o salto de debug: sin ráfaga.
      s.reset = r.resetCount;
      s.chapter = r.chapterIndex;
      s.since = Infinity;
    } else if (r.chapterIndex !== s.chapter) {
      s.chapter = r.chapterIndex;
      s.since = 0;
    }
    s.since += dt;
    setWindGust(wind, smoothstep(0, GUST_RISE_SEC, s.since) * (1 - smoothstep(GUST_RISE_SEC, gustSec, s.since)));
  });
  return null;
}
