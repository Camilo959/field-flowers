import { Vector3, type Group } from "three";

/**
 * Costura entre la mano (H6), el ramo y el polen (H7). `JourneyHand` escribe
 * los anclajes cada frame; `Bouquet` los lee y devuelve cómo se está tocando el
 * ramo; `Pollen` lee dónde está el ramo y cuánto suelta.
 */
export interface HandSeam {
  /** Muñeca del guante (espacio del mundo, sigue a la cámara). */
  gloveRoot: Group | null;
  /** Dentro del puño: donde se agarra un tallo y donde se ata el ramo. */
  gripSocket: Group | null;
  /** Borde doblado del puño: el manojo durante el camino. */
  bunchSocket: Group | null;
  /** Flores recogidas (0 → número de capítulos). */
  collected: number;
  /** 0–1: cuánto ha llegado el guante a la pose de ofrecer. */
  offered: number;
  /** 0–1, amortiguado: oler (el guante acerca el ramo). Lo escribe `Bouquet`. */
  smell: number;
  /** Giro del ramo ya limitado (rad): el guante acompaña con la muñeca. */
  turnYaw: number;
  /** Centro de la cúpula del ramo (mundo). Lo escribe `Bouquet`. */
  bouquetCenter: Vector3;
  /** 0–1: cuánto polen suelta el ramo ahora (brote + oler). */
  pollenBurst: number;
}

export function createHandSeam(): HandSeam {
  return {
    gloveRoot: null,
    gripSocket: null,
    bunchSocket: null,
    collected: 0,
    offered: 0,
    smell: 0,
    turnYaw: 0,
    bouquetCenter: new Vector3(),
    pollenBurst: 0,
  };
}
