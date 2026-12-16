/**
 * Orden de `useFrame`. Negativos a propósito: en R3F una prioridad > 0 apaga el
 * render automático. Director → atmósfera → cámara → mano → resto (0).
 */
export const FRAME_ORDER = {
  director: -4,
  atmosphere: -3,
  rig: -2,
  hand: -1,
} as const;

/** Tope de delta: tras una pestaña en segundo plano no se "teletransporta". */
export const MAX_DELTA_SEC = 0.1;
