import { Matrix4, Vector3 } from "three";
import type { JourneyPath } from "@/engine/pathCurve";
import type { Chapter, FlowerType, JourneyStage } from "@/types/journey";

/*
 * Coreografía de la mano en el recorrido (H6). TS puro: dónde está la flor de
 * cada campo, cuándo se recoge y cómo se sostiene. Todo se deriva de la
 * distancia recorrida por la cámara, así que la pausa, el reinicio y los saltos
 * de `?debug&at=` dan siempre la misma imagen.
 *
 * Elegido por el autor (H6): la flor del borde del camino se desprende y vuela
 * hacia el guante; el guante te suelta, la atrapa con la palma arriba, la mete
 * en el borde doblado del puño y te vuelve a tomar la mano.
 */

/** Fracción del capítulo donde crece su flor héroe: antes de la ráfaga de la transición. */
export const PICKUP_AT = 0.72;
/** Distancia al eje del camino (m), hacia la derecha: justo fuera del borde y la franja (0.8 + 0.4). */
export const PICKUP_SIDE_M = 1.35;

/**
 * Ventanas de la recogida en metros de cámara respecto a la flor (negativo =
 * la flor aún está delante). La timeline de GSAP usa estas mismas unidades:
 * 1 "segundo" de timeline = 1 m de camino (~0.46 s a paso normal).
 */
export const PICKUP_WINDOW = {
  start: -8,
  /** El guante te suelta y gira la palma arriba. */
  release: [-8, -6.4],
  /** La flor salta del suelo… */
  lift: [-6.8, -6.1],
  /** …y vuela hasta la palma. */
  fly: [-6.1, -3.1],
  /** Los dedos se cierran sobre el tallo. */
  close: [-3.4, -2.6],
  /** La lleva al borde doblado del puño. */
  tuck: [-2.6, -0.9],
  /** Te vuelve a tomar la mano. */
  regrip: [-1.2, 0.6],
  end: 0.6,
} as const;

export interface PickupSpot {
  chapter: number;
  flower: FlowerType;
  /** `progress` de la flor sobre la curva. */
  progress: number;
}

export function pickupSpots(chapters: readonly Chapter[]): PickupSpot[] {
  return chapters.map((chapter, index) => ({
    chapter: index,
    flower: chapter.flower,
    progress: chapter.range[0] + (chapter.range[1] - chapter.range[0]) * PICKUP_AT,
  }));
}

/**
 * La flor héroe plantada destaca sobre las del campo (H7, pendiente de H6): más
 * grande que sus vecinas. La margarita es la que más lo necesita (el campo es
 * de margaritas casi del mismo tamaño).
 */
export const PLANT_SCALE: Record<FlowerType, number> = {
  sunflower: 1.15,
  daisy: 2.1,
  tulip: 1.6,
};

const plantPoint = new Vector3();
const plantSide = new Vector3();
const plantBack = new Vector3();

/**
 * Dónde crece la flor héroe de un capítulo (mundo): a la derecha del camino,
 * con la cara (+Z de la receta) hacia quien llega, a su escala de plantada.
 */
export function plantedMatrix(
  spot: PickupSpot,
  path: JourneyPath,
  heightAt: (x: number, z: number) => number,
  out: Matrix4 = new Matrix4(),
): Matrix4 {
  path.pointAt(spot.progress, plantPoint);
  path.sideAt(spot.progress, plantSide);
  plantPoint.addScaledVector(plantSide, PICKUP_SIDE_M);
  plantPoint.y = heightAt(plantPoint.x, plantPoint.z);
  path.pointAt(spot.progress - 8 / path.length, plantBack);
  const yaw = Math.atan2(plantBack.x - plantPoint.x, plantBack.z - plantPoint.z);
  const k = PLANT_SCALE[spot.flower];
  return out.makeRotationY(yaw).scale(plantBack.set(k, k, k)).setPosition(plantPoint);
}

/** Momento de una flor: plantada, en el aire o ya en el manojo. */
export type PickupPhase = "planted" | "moving" | "held";

/** `d` = distancia de la cámara menos la de la flor (m). */
export function pickupPhase(d: number): PickupPhase {
  if (d < PICKUP_WINDOW.start) return "planted";
  if (d > PICKUP_WINDOW.end) return "held";
  return "moving";
}

/** Flores en el puño en este momento (0–3). En la entrega, todas. */
export function collectedAt(stage: JourneyStage, distance: number, spots: readonly PickupSpot[], pathLength: number): number {
  if (stage === "handoff" || stage === "bouquet") return spots.length;
  if (stage !== "walking") return 0;
  return spots.filter((spot) => distance - spot.progress * pathLength > PICKUP_WINDOW.tuck[1]).length;
}

/**
 * Cómo se sostiene cada flor: escala sobre la receta héroe (que es a tamaño
 * real: un girasol de 1.55 m) y a qué altura de su tallo se agarra (fracción).
 * La cabeza queda de un tamaño parecido en las tres, como un ramo.
 */
export const HELD_LOOK: Record<FlowerType, { scale: number; grab: number; tuck: number }> = {
  sunflower: { scale: 0.17, grab: 0.62, tuck: 0.3 },
  daisy: { scale: 0.5, grab: 0.55, tuck: 0.3 },
  tulip: { scale: 0.42, grab: 0.55, tuck: 0.3 },
};

/**
 * Huecos del manojo en el puño: giro en Z (abanico, rad), inclinación hacia
 * fuera en X (rad) y desplazamiento lateral (m). La primera flor va al centro.
 */
/** En el puño las flores van algo más pequeñas: el guante no debe quedar tapado. */
export const BUNCH_SCALE = 0.72;

export const BUNCH_SLOTS: readonly { fan: number; tilt: number; x: number }[] = [
  { fan: 0.05, tilt: 0.12, x: 0 },
  { fan: -0.3, tilt: 0.2, x: 0.012 },
  { fan: 0.34, tilt: 0.16, x: -0.012 },
];

/**
 * Giro de la flor sobre su tallo en el puño (rad). Con 0 la cara mira hacia
 * los nudillos; en las poses de atrapar y ofrecer el dorso mira a la cámara,
 * así que la cara se gira ~60° para mirarte.
 */
export const FIST_FACE_TURN = 1.05;

/** Altura del arco de la flor en vuelo (m), sobre la línea recta. */
export const FLIGHT_ARC_M = 0.9;
export const FLIGHT_ARC_REDUCED_M = 0.25;

/**
 * Entrega (`handoff`, segundos de etapa): el guante te suelta, va al centro y
 * saca el manojo del puño; las tres flores recogidas suben a su hueco del ramo
 * y el resto **brota** del puño (H7). Después, el mensaje.
 */
export const OFFER_WINDOW = {
  release: [0.4, 1.6],
  present: [0.9, 3.2],
  bunch: [1.6, 3.6],
  bloom: [3.0, 6.2],
} as const;

/** Segundo de `handoff` en el que empieza a escribirse el mensaje en el cielo. */
export const MESSAGE_START_SEC = 6.4;

const local = (...steps: Matrix4[]) => steps.reduce((acc, m) => acc.multiply(m), new Matrix4());

/**
 * Matrices locales de una flor respecto a los anclajes del guante:
 *
 * - `held` (anclaje `grip`): el tallo cruza el puño en X y la cabeza sale por
 *   el lado del pulgar (−X), con la cara hacia los nudillos (+Y).
 * - `bunch` (anclaje `bunch`, dorso del puño): la flor apunta hacia el brazo
 *   (−Y), con la cara hacia fuera (−Z), como metida en la manga.
 *
 * `geometryHeight` permite colocar en el mismo sitio otra geometría de la misma
 * flor con otro tallo (la del ramo, H7): la cabeza queda donde estaba y el
 * tallo sobrante se esconde en la manga.
 */
export function holdMatrices(type: FlowerType, height: number, index: number): { held: Matrix4; bunch: Matrix4 } {
  const look = HELD_LOOK[type];
  return {
    held: local(
      new Matrix4().makeRotationZ(Math.PI / 2),
      new Matrix4().makeRotationY(Math.PI / 2 + FIST_FACE_TURN),
      new Matrix4().makeScale(look.scale, look.scale, look.scale),
      new Matrix4().makeTranslation(0, -look.grab * height, 0),
    ),
    bunch: bunchMatrix(type, height, index),
  };
}

export function bunchMatrix(type: FlowerType, height: number, index: number, geometryHeight = height): Matrix4 {
  const look = HELD_LOOK[type];
  const slot = BUNCH_SLOTS[index % BUNCH_SLOTS.length];
  const k = look.scale * BUNCH_SCALE;
  return local(
    new Matrix4().makeTranslation(slot.x, 0, 0),
    new Matrix4().makeRotationX(Math.PI),
    new Matrix4().makeRotationZ(slot.fan),
    new Matrix4().makeRotationX(slot.tilt),
    new Matrix4().makeScale(k, k, k),
    new Matrix4().makeTranslation(0, -(geometryHeight - (1 - look.tuck) * height), 0),
  );
}
