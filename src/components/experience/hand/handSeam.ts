import type { Group } from "three";

/**
 * Costura entre la mano (H6) y el ramo (H7). La escribe `JourneyHand` cada
 * frame; H7 cuelga el ramo de `gripSocket` cuando `offered` llega a 1 y lee
 * qué flores trae el guante en `collected`.
 */
export interface HandSeam {
  /** Muñeca del guante (espacio del mundo, sigue a la cámara). */
  gloveRoot: Group | null;
  /** Dentro del puño: donde se agarra un tallo y donde se ofrece el ramo. */
  gripSocket: Group | null;
  /** Borde doblado del puño: el manojo durante el camino. */
  bunchSocket: Group | null;
  /** Flores recogidas (0 → número de capítulos). */
  collected: number;
  /** 0–1: cuánto ha llegado el guante a la pose de ofrecer. */
  offered: number;
}

export function createHandSeam(): HandSeam {
  return { gloveRoot: null, gripSocket: null, bunchSocket: null, collected: 0, offered: 0 };
}
