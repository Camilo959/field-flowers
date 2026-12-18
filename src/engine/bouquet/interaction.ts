/**
 * Cómo se toca el ramo (H7). Números compartidos por la UI 2D (que traduce
 * gestos y teclas) y el mundo 3D (que los aplica con amortiguación).
 */
export const BOUQUET_INPUT = {
  /** Mantener presionado más de esto, sin arrastrar, es oler (ms). */
  holdToSmellMs: 260,
  /** Desplazamiento (px) a partir del cual un gesto es arrastre y no toque. */
  dragThresholdPx: 6,
  /** Radianes de giro por ancho de ventana arrastrado. */
  dragYawPerWidth: Math.PI * 0.9,
  dragPitchPerHeight: Math.PI * 0.4,
  /** Giro por pulsación de flecha (rad). */
  keyStep: Math.PI / 12,
  /** Límites del giro (rad): se alcanzan con suavidad (tanh), sin tope seco. */
  yawLimit: (40 * Math.PI) / 180,
  pitchLimit: (12 * Math.PI) / 180,
} as const;

/** Saturación suave: crece lineal cerca de 0 y se acerca a ±límite sin pasarlo. */
export function softLimit(value: number, limit: number): number {
  return limit * Math.tanh(value / limit);
}

/** Lo que la UI deja acumular antes de saturar: más allá no se nota y cuesta volver. */
export function clampTurn(value: number, limit: number): number {
  return Math.max(-limit * 1.6, Math.min(limit * 1.6, value));
}
