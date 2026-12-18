/** Segundos de desaceleración al final del camino (ease-out cúbico). */
export const HANDOFF_EASE_SEC = 3;

/**
 * Metros extra que recorre la cámara al frenar. Con ease-out cúbico la
 * velocidad inicial es 3·D/T; igualarla a la de marcha evita el tirón.
 */
export function handoffDistance(pathLength: number, walkSec: number): number {
  return ((pathLength / walkSec) * HANDOFF_EASE_SEC) / 3;
}

/** 0..1 → 0..1, ease-out cúbico. */
export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

/** Distancia a la que mira la cámara por delante en el camino (m). */
export const LOOK_AHEAD_M = 7;
/** La mirada cae un poco por debajo del horizonte. */
export const LOOK_HEIGHT_FACTOR = 0.85;
