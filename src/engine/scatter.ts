import { Vector3 } from "three";
import type { JourneyPath } from "@/engine/pathCurve";
import { mulberry32 } from "@/engine/prng";

export interface ExclusionCircle {
  x: number;
  z: number;
  radius: number;
}

export interface ScatterOptions {
  /** Tramo del camino, en progreso [0, 1]. */
  range: readonly [number, number];
  count: number;
  /** Distancia lateral al eje del camino: el corredor `< min` queda libre. */
  spread: { min: number; max: number };
  seed: number;
  exclude?: readonly ExclusionCircle[];
}

/** Cada flor ocupa 5 floats: x, z, escala, rotación Y, progreso `u` en el camino. */
export const SCATTER_STRIDE = 5;

/** Ruido de escala por flor (ART_PROPOSAL regla 10: ±18 %). */
export const SCATTER_SCALE_JITTER = 0.18;

/**
 * Dispersión determinista a ambos lados del camino. Devuelve un buffer
 * empaquetado (sin objetos por flor) listo para llenar un InstancedMesh.
 */
export function scatterAlongPath(path: JourneyPath, options: ScatterOptions): Float32Array {
  const { range, count, spread, seed, exclude = [] } = options;
  const random = mulberry32(seed);
  const out = new Float32Array(count * SCATTER_STRIDE);
  const point = new Vector3();
  const side = new Vector3();
  const maxAttempts = count * 8;
  let placed = 0;

  for (let attempt = 0; placed < count && attempt < maxAttempts; attempt++) {
    const u = range[0] + (range[1] - range[0]) * random();
    const direction = random() < 0.5 ? -1 : 1;
    const lateral = spread.min + (spread.max - spread.min) * random();
    const scale = 1 + (random() * 2 - 1) * SCATTER_SCALE_JITTER;
    const rotation = random() * Math.PI * 2;

    path.pointAt(u, point);
    path.sideAt(u, side);
    const x = point.x + side.x * lateral * direction;
    const z = point.z + side.z * lateral * direction;

    if (exclude.some((c) => (x - c.x) ** 2 + (z - c.z) ** 2 < c.radius ** 2)) {
      continue;
    }

    const o = placed * SCATTER_STRIDE;
    out[o] = x;
    out[o + 1] = z;
    out[o + 2] = scale;
    out[o + 3] = rotation;
    out[o + 4] = u;
    placed++;
  }

  return out.subarray(0, placed * SCATTER_STRIDE);
}
