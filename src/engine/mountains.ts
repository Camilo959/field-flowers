import { smoothstep, createValueNoise2D } from "@/engine/noise";
import { hashString, mulberry32 } from "@/engine/prng";

/**
 * Montañas del fondo (pulido 1, D-084): anillos low-poly de siluetas alrededor
 * de la cámara, en capas cada vez más lejanas y más perdidas en la bruma
 * (perspectiva aérea). Se abren en un valle en V hacia donde va el camino (−Z),
 * como en las refs. 3 y 4: la capa lejana asoma por la escotadura de las cercanas.
 *
 * TS puro: devuelve buffers. El shader (`engine/shading/mountains`) las hace
 * seguir a la cámara con un factor por capa (parallax suave) y las colorea desde
 * la atmósfera viva. Sin sombras.
 */

export interface MountainLayer {
  /** Distancia horizontal a la cámara (m). Por debajo del `far` (220 m). */
  radius: number;
  /** 0–1: cuánto siguen a la cámara en XZ (1 = fijas en el cielo, sin parallax). */
  follow: number;
  /** Elevación aparente (grados) del fondo del valle y de los picos. */
  floorDeg: number;
  peakDeg: number;
  /** Media anchura (grados) de la escotadura del valle. */
  notchDeg: number;
}

export const MOUNTAIN_LAYERS: readonly MountainLayer[] = [
  { radius: 150, follow: 0.86, floorDeg: 0.6, peakDeg: 5.5, notchDeg: 30 },
  { radius: 172, follow: 0.92, floorDeg: 1.4, peakDeg: 8, notchDeg: 19 },
  { radius: 194, follow: 0.97, floorDeg: 2.4, peakDeg: 10.5, notchDeg: 11 },
];

/** Centro del valle: grados desde −Z hacia −X (la convención del sol, `engine/sun`). */
export const VALLEY_AZIMUTH_DEG = 12;
/** Columnas por anillo: ~4 triángulos cada una. */
const SEGMENTS = 96;
/** El pie de cada capa, por debajo del horizonte: lo tapa el terreno. */
const BASE_DEG = -3;

export interface MountainGeometry {
  positions: Float32Array;
  /** Índice de capa (0 = cercana) por vértice. */
  layer: Float32Array;
  /** 0 en el pie, 1 en la cresta: para la bruma del valle y el borde con luz. */
  ridge: Float32Array;
  indices: Uint16Array;
}

const DEG = Math.PI / 180;

/** Diferencia angular en (−180, 180]. */
function wrapDeg(a: number): number {
  return ((((a + 180) % 360) + 360) % 360) - 180;
}

export function buildMountains(
  eyeHeight: number,
  layers: readonly MountainLayer[] = MOUNTAIN_LAYERS,
  seed = "mountains",
): MountainGeometry {
  const rows = 3;
  const perLayer = SEGMENTS * rows;
  const positions = new Float32Array(layers.length * perLayer * 3);
  const layer = new Float32Array(layers.length * perLayer);
  const ridge = new Float32Array(layers.length * perLayer);
  const indices = new Uint16Array(layers.length * SEGMENTS * 4 * 3);
  const base = hashString(seed);
  let v = 0;
  let o = 0;

  layers.forEach((spec, k) => {
    const random = mulberry32(base + k * 101);
    const swell = createValueNoise2D(base + k * 7 + 1);
    const first = v;
    let high = false;
    for (let i = 0; i < SEGMENTS; i++) {
      const az = (i / SEGMENTS) * 360 + (random() - 0.5) * (240 / SEGMENTS);
      const delta = Math.abs(wrapDeg(az - VALLEY_AZIMUTH_DEG));
      // Valle en V hacia el camino; detrás, algo más bajas.
      const open = smoothstep(spec.notchDeg * 0.25, spec.notchDeg * 1.35, delta);
      const back = 1 - 0.3 * smoothstep(110, 170, delta);
      const lump = 0.5 + 0.5 * (0.5 + 0.5 * swell(az / 30, k * 3.1));
      // Picos y collados que tienden a alternarse (70 %): siluetas dentadas, sin
      // mesetas (dos alturas seguidas) ni zigzag regular.
      high = random() < 0.7 ? !high : high;
      const peak = (high ? 0.82 + 0.33 * random() : 0.48 + 0.3 * random()) * lump;
      const top = spec.floorDeg + (spec.peakDeg - spec.floorDeg) * open * back * peak;
      // Fila intermedia con jitter: facetas que se leen con la luz rasante.
      const midShare = 0.38 + 0.24 * random();
      const mid = BASE_DEG + (top - BASE_DEG) * midShare;
      const a = az * DEG;
      const sx = -Math.sin(a);
      const sz = -Math.cos(a);
      const column: [number, number, number][] = [
        [spec.radius * 0.96, BASE_DEG, 0],
        [spec.radius * (0.975 + 0.02 * (random() - 0.5)), mid, midShare],
        [spec.radius, top, 1],
      ];
      for (const [r, elev, h] of column) {
        positions.set([sx * r, eyeHeight + Math.tan(elev * DEG) * r, sz * r], v * 3);
        layer[v] = k;
        ridge[v] = h;
        v++;
      }
    }
    for (let i = 0; i < SEGMENTS; i++) {
      const c0 = first + i * rows;
      const c1 = first + ((i + 1) % SEGMENTS) * rows;
      for (let r = 0; r < rows - 1; r++) {
        indices.set([c0 + r, c1 + r, c1 + r + 1, c0 + r, c1 + r + 1, c0 + r + 1], o);
        o += 6;
      }
    }
  });

  return { positions, layer, ridge, indices };
}
