import type { BirdFlock, BirdsConfig, QualityTier } from "@/types/journey";
import { hashString, mulberry32 } from "./prng";

/**
 * Pájaros lejanos (Pulido 4): lógica pura, sin three ni React.
 *
 * - Cada pájaro es una «V» de 2 triángulos que comparten un cuerpo mínimo y
 *   abren un ala a cada lado, en un plano que mira a la cámara. El aleteo y el vuelo van en el vertex
 *   shader (`engine/shading/birds.ts`).
 * - Las bandadas cruzan por turnos en un horario cíclico determinista: una
 *   ranura por bandada, con un hueco entre ranuras. Nunca dos a la vez.
 * - La formación (V suelta), la fase y el retraso de cada pájaro salen de un
 *   PRNG con semilla.
 */

export const BIRD_TRIANGLES_PER_BIRD = 2;
/** Presupuesto total (PERFORMANCE.md): menos de 100 triángulos. */
export const BIRD_TRIANGLE_BUDGET = 100;
/** Tamaño de los arrays de uniforms del shader. */
export const MAX_FLOCKS = 3;
export const FLOCK_MIN_BIRDS = 3;
export const FLOCK_MAX_BIRDS = 7;

/**
 * Vértices de un pájaro en su plano (x = ala, y = arriba), en unidades de
 * envergadura. El plano mira a la cámara: de lejos un pájaro se lee por la
 * «V» de las alas, no por el perfil (ronda 3: de perfil, las alas alzadas
 * parecían velitas). `wing`: 0 en el cuerpo, ±1 en la punta (el signo dice el
 * lado).
 */
export interface BirdShape {
  positions: Float32Array;
  wing: Float32Array;
  indices: Uint16Array;
}

export function createBirdShape(): BirdShape {
  // Cuerpo mínimo (arriba y abajo) y una punta por ala.
  const positions = new Float32Array([0, 0.05, 0, 0, -0.05, 0, -0.5, 0, 0, 0.5, 0, 0]);
  const wing = new Float32Array([0, 0, -1, 1]);
  // Un ala por triángulo (el material es de dos caras).
  const indices = new Uint16Array([0, 1, 2, 0, 3, 1]);
  return { positions, wing, indices };
}

/** Una bandada con su ranura en el ciclo. */
export interface ScheduledFlock {
  flock: BirdFlock;
  /** Segundo del ciclo en que empieza a cruzar (ya con el factor de velocidad). */
  start: number;
  /** Segundos que dura el cruce (ya con el factor de velocidad). */
  duration: number;
}

export interface BirdSchedule {
  flocks: ScheduledFlock[];
  /** Duración del ciclo: todas las ranuras y sus huecos. */
  cycle: number;
}

/** Las bandadas de ese tier, en orden de config. */
export function flocksForTier(config: BirdsConfig, tier: QualityTier): BirdFlock[] {
  return config.flocks.filter((flock) => flock.tiers.includes(tier)).slice(0, MAX_FLOCKS);
}

/**
 * Ranuras seguidas: `firstSec`, cruce, hueco, cruce, hueco… El ciclo se repite
 * con el reloj del viento, que sigue en pausa (regla 7). `speed` < 1 alarga los
 * cruces (`prefers-reduced-motion`).
 */
export function scheduleFlocks(flocks: readonly BirdFlock[], config: BirdsConfig, speed = 1): BirdSchedule {
  let at = config.firstSec;
  const scheduled = flocks.map((flock) => {
    const duration = flock.crossSec / speed;
    const slot = { flock, start: at, duration };
    at += duration + config.gapSec;
    return slot;
  });
  // El primer cruce del ciclo siguiente cae `firstSec` después del último hueco.
  return { flocks: scheduled, cycle: Math.max(at, 1) };
}

/** Atributos por instancia, listos para `InstancedBufferAttribute`. */
export interface BirdLayout {
  count: number;
  /** vec4: índice de bandada, semilla de fase (0–1), retraso en el grupo (s), escala. */
  bird: Float32Array;
  /** vec3: desfase en la formación (m): lado, arriba, atrás. */
  form: Float32Array;
}

/** Retraso máximo de un pájaro respecto a su grupo (s): la bandada no va rígida. */
const MAX_DELAY_SEC = 1.2;

export function layoutBirds(flocks: readonly BirdFlock[], config: BirdsConfig, seed = hashString("birds")): BirdLayout {
  const random = mulberry32(seed);
  const count = flocks.reduce((sum, flock) => sum + flock.count, 0);
  const bird = new Float32Array(count * 4);
  const form = new Float32Array(count * 3);
  let i = 0;
  flocks.forEach((flock, f) => {
    for (let k = 0; k < flock.count; k++, i++) {
      // V suelta: el primero delante; los demás alternan de lado y se quedan atrás.
      const rank = Math.ceil(k / 2);
      const side = k === 0 ? 0 : k % 2 === 1 ? 1 : -1;
      const jitter = () => (random() - 0.5) * config.spacing * 0.6;
      form[i * 3] = side * rank * config.spacing * 0.85 + jitter();
      form[i * 3 + 1] = (random() - 0.5) * config.spacing * 0.5;
      form[i * 3 + 2] = rank * config.spacing * 0.7 + jitter();
      bird[i * 4] = f;
      bird[i * 4 + 1] = random();
      bird[i * 4 + 2] = random() * MAX_DELAY_SEC;
      bird[i * 4 + 3] = 0.85 + 0.3 * random();
    }
  });
  return { count, bird, form };
}

export function birdTriangles(flocks: readonly BirdFlock[]): number {
  return flocks.reduce((sum, flock) => sum + flock.count, 0) * BIRD_TRIANGLES_PER_BIRD;
}
