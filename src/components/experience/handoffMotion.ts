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
