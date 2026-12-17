import { Color, Vector3 } from "three";
import { createValueNoise2D, smoothstep } from "@/engine/noise";
import type { JourneyPath } from "@/engine/pathCurve";
import { hashString } from "@/engine/prng";

/**
 * Terreno del recorrido (H5, D-050): rejilla no uniforme alineada al mundo,
 * densa cerca del camino y gruesa lejos, con
 *
 * - **valle**: llano hasta `flatRadius` del camino (todas las flores viven ahí) y
 *   una subida suave más allá, como el valle de la ref. 3; alrededor del final se
 *   cierra en circo y el claro queda llano;
 * - **color por vértice** como *multiplicador* sobre `live.ground`: así la
 *   transición de atmósfera lo sigue tiñendo. Manchas de brillo, zonas hacia
 *   `leaf`, calvas hacia `path` y, de lejos, un velo hacia el pétalo del capítulo
 *   (campo lleno en la distancia, refs. 3 y 4).
 *
 * TS puro: devuelve buffers y `heightAt`, que interpola el triángulo exacto de la
 * rejilla (lo que se dibuja), para posar el relleno sin que flote.
 */

export interface TerrainShape {
  /** Corredor llano a cada lado del camino (m). `spread.max` de los capítulos es 14. */
  flatRadius: number;
  /** Metros que tarda la ladera cercana en subir del todo. */
  ramp: number;
  /** Altura de la ladera cercana (m). */
  rise: number;
  /** Altura extra de las laderas lejanas (m), entre `farFrom` y `farTo`. */
  farRise: number;
  farFrom: number;
  farTo: number;
  /** ± fracción de la altura que varía con el ruido (lomas). */
  roll: number;
  /** Escala de las lomas (m). */
  rollScale: number;
}

export const TERRAIN_SHAPE: TerrainShape = {
  flatRadius: 16,
  ramp: 60,
  rise: 4.5,
  farRise: 9,
  farFrom: 70,
  farTo: 170,
  roll: 0.4,
  rollScale: 32,
};

export interface TerrainTintLook {
  /** ± brillo de las manchas grandes y del grano fino. */
  patch: number;
  grain: number;
  /** Peso máximo de las zonas hacia `leaf`. */
  leaf: number;
  /** Peso máximo de las calvas hacia `path`. */
  dry: number;
  /** Peso máximo del velo de pétalo lejano y dónde empieza y llega al máximo (m del camino). */
  haze: number;
  hazeFrom: number;
  hazeTo: number;
  /** Más allá de aquí el velo se apaga: las laderas lejanas vuelven a ser hierba. */
  hazeFadeFrom: number;
  hazeFadeTo: number;
  /** Peso del pétalo en la alfombra lejana (`carpet`), dentro del valle. */
  carpet: number;
}

export const TERRAIN_TINT: TerrainTintLook = {
  patch: 0.07,
  grain: 0.03,
  leaf: 0.35,
  dry: 0.18,
  haze: 0.15,
  hazeFrom: 7,
  hazeTo: 28,
  hazeFadeFrom: 60,
  hazeFadeTo: 120,
  carpet: 0.6,
};

/** Tramo del camino con su pétalo (para el velo lejano). */
export interface TerrainRegion {
  range: readonly [number, number];
  petal: Color;
}

export interface TerrainOptions {
  path: JourneyPath;
  /** Centro del claro final: el corredor llano se alarga hasta él. */
  clearing: { x: number; z: number };
  /** Tokens (lineales) de referencia: el multiplicador es token / `ground`. */
  ground: Color;
  leaf: Color;
  dry: Color;
  regions: readonly TerrainRegion[];
  seed?: string;
  shape?: TerrainShape;
  tint?: TerrainTintLook;
}

export interface Terrain {
  positions: Float32Array;
  /** Multiplicadores por vértice sobre el color del material (`live.ground`). */
  colors: Float32Array;
  /**
   * Multiplicadores del mismo suelo visto de lejos: girado hacia el pétalo del
   * capítulo, como un campo lleno. El shader mezcla `colors → carpet` según la
   * distancia a la cámara.
   */
  carpet: Float32Array;
  indices: Uint32Array;
  /** Altura de la superficie dibujada en (x, z). Fuera de la rejilla, 0. */
  heightAt(x: number, z: number): number;
  /** Multiplicador de color en (x, z), mismo cálculo que los vértices. */
  tintAt(x: number, z: number, target: Color): Color;
}

/** Ejes de la rejilla: tramos [hasta, paso]. Densa cerca del camino. */
const X_STEPS: readonly (readonly [number, number])[] = [
  [26, 2],
  [70, 4],
  [130, 10],
  [230, 25],
];
const Z_START = 60;
const Z_STEPS: readonly (readonly [number, number])[] = [
  [20, 10],
  [-140, 2],
  [-200, 4],
  [-345, 14.5],
];

function symmetricAxis(steps: readonly (readonly [number, number])[]): number[] {
  const half: number[] = [0];
  let x = 0;
  for (const [limit, step] of steps) {
    while (x + step <= limit + 1e-6) {
      x += step;
      half.push(x);
    }
  }
  return [...half.slice(1).reverse().map((v) => -v), ...half];
}

function descendingAxis(start: number, steps: readonly (readonly [number, number])[]): number[] {
  const out = [start];
  let z = start;
  for (const [limit, step] of steps) {
    while (z - step >= limit - 1e-6) {
      z -= step;
      out.push(z);
    }
  }
  return out;
}

/** Índice `i` con axis[i] ≤ v < axis[i+1] en un eje ordenado (ascendente o descendente). */
function cellIndex(axis: readonly number[], v: number): number {
  const ascending = axis[axis.length - 1] > axis[0];
  let lo = 0;
  let hi = axis.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (ascending ? axis[mid] <= v : axis[mid] >= v) lo = mid;
    else hi = mid;
  }
  return lo;
}

const POLYLINE_SAMPLES = 240;

export function createTerrain(options: TerrainOptions): Terrain {
  const shape = options.shape ?? TERRAIN_SHAPE;
  const look = options.tint ?? TERRAIN_TINT;
  const seed = hashString(options.seed ?? "terrain");
  const roll = createValueNoise2D(seed);
  const patchNoise = createValueNoise2D(seed + 1);
  const grainNoise = createValueNoise2D(seed + 2);
  const leafNoise = createValueNoise2D(seed + 3);
  const dryNoise = createValueNoise2D(seed + 4);
  const hazeNoise = createValueNoise2D(seed + 5);

  // Polilínea del camino + tramo hasta el claro, con su `u` (el claro cuenta como u = 1).
  const px: number[] = [];
  const pz: number[] = [];
  const pu: number[] = [];
  const point = new Vector3();
  for (let i = 0; i <= POLYLINE_SAMPLES; i++) {
    const u = i / POLYLINE_SAMPLES;
    options.path.pointAt(u, point);
    px.push(point.x);
    pz.push(point.z);
    pu.push(u);
  }
  px.push(options.clearing.x);
  pz.push(options.clearing.z);
  pu.push(1);

  /** Distancia horizontal a la polilínea y `u` del punto más cercano. */
  const nearest = (x: number, z: number): { d: number; u: number } => {
    let best = Infinity;
    let bestU = 0;
    for (let i = 0; i < px.length - 1; i++) {
      const ax = px[i];
      const az = pz[i];
      const dx = px[i + 1] - ax;
      const dz = pz[i + 1] - az;
      const len2 = dx * dx + dz * dz || 1e-9;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / len2));
      const ex = ax + dx * t - x;
      const ez = az + dz * t - z;
      const d2 = ex * ex + ez * ez;
      if (d2 < best) {
        best = d2;
        bestU = pu[i] + (pu[i + 1] - pu[i]) * t;
      }
    }
    return { d: Math.sqrt(best), u: bestU };
  };

  const heightFor = (x: number, z: number, d: number): number => {
    const near = shape.rise * smoothstep(shape.flatRadius, shape.flatRadius + shape.ramp, d);
    const far = shape.farRise * smoothstep(shape.farFrom, shape.farTo, d);
    const lumps = 1 + shape.roll * roll(x / shape.rollScale, z / shape.rollScale);
    return (near + far) * lumps;
  };

  // Multiplicadores: token / ground, por canal (lineal).
  const ratio = (c: Color) =>
    new Color(c.r / Math.max(options.ground.r, 1e-4), c.g / Math.max(options.ground.g, 1e-4), c.b / Math.max(options.ground.b, 1e-4));
  const leafRatio = ratio(options.leaf);
  const dryRatio = ratio(options.dry);
  const petalRatios = options.regions.map((region) => ratio(region.petal));
  const regionEdge = 4 / Math.max(options.path.length, 1);
  const weights = new Array<number>(options.regions.length).fill(0);
  const petal = new Color();
  const scratch = new Color();

  const tintFor = (x: number, z: number, d: number, u: number, target: Color, carpetTarget?: Color): Color => {
    const brightness = 1 + look.patch * patchNoise(x / 11, z / 11) + look.grain * grainNoise(x / 2.5, z / 2.5);
    target.setRGB(brightness, brightness, brightness);
    const leafW = look.leaf * smoothstep(0.05, 0.65, leafNoise(x / 15, z / 15));
    target.lerp(scratch.copy(leafRatio).multiplyScalar(brightness), leafW);
    const dryW = look.dry * smoothstep(0.45, 0.85, dryNoise(x / 9, z / 9));
    target.lerp(scratch.copy(dryRatio).multiplyScalar(brightness), dryW);

    // Velo de pétalo: mezcla de las regiones según `u`, con bordes suaves.
    let total = 0;
    options.regions.forEach((region, k) => {
      const [r0, r1] = region.range;
      const enter = k === 0 ? 1 : smoothstep(r0 - regionEdge, r0 + regionEdge, u);
      const leave = k === options.regions.length - 1 ? 1 : 1 - smoothstep(r1 - regionEdge, r1 + regionEdge, u);
      weights[k] = enter * leave;
      total += weights[k];
    });
    petal.setRGB(0, 0, 0);
    petalRatios.forEach((r, k) => petal.add(scratch.copy(r).multiplyScalar(weights[k] / (total || 1))));
    const inValley = (1 - smoothstep(look.hazeFadeFrom, look.hazeFadeTo, d)) * (0.55 + 0.45 * hazeNoise(x / 6, z / 6));
    target.lerp(petal, look.haze * smoothstep(look.hazeFrom, look.hazeTo, d) * inValley);
    if (carpetTarget) carpetTarget.copy(target).lerp(petal, look.carpet * inValley);
    return target;
  };

  const xs = symmetricAxis(X_STEPS);
  const zs = descendingAxis(Z_START, Z_STEPS);
  const nx = xs.length;
  const nz = zs.length;
  const positions = new Float32Array(nx * nz * 3);
  const colors = new Float32Array(nx * nz * 3);
  const carpet = new Float32Array(nx * nz * 3);
  const heights = new Float32Array(nx * nz);
  const tint = new Color();
  const far = new Color();

  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const x = xs[i];
      const z = zs[j];
      const { d, u } = nearest(x, z);
      const h = heightFor(x, z, d);
      const v = j * nx + i;
      heights[v] = h;
      positions.set([x, h, z], v * 3);
      tintFor(x, z, d, u, tint, far);
      colors.set([tint.r, tint.g, tint.b], v * 3);
      carpet.set([far.r, far.g, far.b], v * 3);
    }
  }

  // Cuadro (i, j)–(i+1, j+1) partido por la diagonal (i, j)–(i+1, j+1). Las
  // filas avanzan hacia −Z, así que (a, b, c) en este orden mira a +Y.
  const indices = new Uint32Array((nx - 1) * (nz - 1) * 6);
  let o = 0;
  for (let j = 0; j < nz - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i;
      const b = a + 1;
      const c = a + nx + 1;
      const e = a + nx;
      indices.set([a, b, c, a, c, e], o);
      o += 6;
    }
  }

  const heightAt = (x: number, z: number): number => {
    if (x < xs[0] || x > xs[nx - 1] || z > zs[0] || z < zs[nz - 1]) return 0;
    const i = Math.min(nx - 2, cellIndex(xs, x));
    const j = Math.min(nz - 2, cellIndex(zs, z));
    const fx = (x - xs[i]) / (xs[i + 1] - xs[i]);
    const fz = (z - zs[j]) / (zs[j + 1] - zs[j]);
    const h00 = heights[j * nx + i];
    const h10 = heights[j * nx + i + 1];
    const h11 = heights[(j + 1) * nx + i + 1];
    const h01 = heights[(j + 1) * nx + i];
    // Mismos triángulos que `indices`: (a, b, c) si fx ≥ fz, (a, c, e) si no.
    return fx >= fz ? h00 + fx * (h10 - h00) + fz * (h11 - h10) : h00 + fz * (h01 - h00) + fx * (h11 - h01);
  };

  const tintAt = (x: number, z: number, target: Color): Color => {
    const { d, u } = nearest(x, z);
    return tintFor(x, z, d, u, target);
  };

  return { positions, colors, carpet, indices, heightAt, tintAt };
}
