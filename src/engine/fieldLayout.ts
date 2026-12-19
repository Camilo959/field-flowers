import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import type { JourneyPath } from "@/engine/pathCurve";
import { hashString, mulberry32 } from "@/engine/prng";
import { SCATTER_SCALE_JITTER, SCATTER_STRIDE, scatterAlongPath, type ExclusionCircle } from "@/engine/scatter";
import type { Chapter, FlowerType } from "@/types/journey";

/** Largo de camino que cubre un chunk: un `InstancedMesh` cada ~12 m para que el culling sirva. */
export const FIELD_CHUNK_M = 12;

interface FieldOrientation {
  /**
   * `true`: la cara (+Z de la receta) mira a un punto del camino por detrás de la
   * flor, hacia quien llega (P-6, D-040). `false`: guiñada libre.
   */
  facePath: boolean;
  /** ± rad alrededor de la dirección al camino (solo con `facePath`). */
  yawJitter: number;
  /** ± rad de cabeceo (X local) y alabeo (Z local). */
  pitch: number;
  roll: number;
}

export const FIELD_ORIENTATION: Record<FlowerType, FieldOrientation> = {
  sunflower: { facePath: true, yawJitter: 0.5, pitch: 0.12, roll: 0.08 },
  daisy: { facePath: false, yawJitter: 0, pitch: 0.06, roll: 0.06 },
  tulip: { facePath: false, yawJitter: 0, pitch: 0.06, roll: 0.06 },
};

/** Distancia por detrás de la flor, sobre el camino, a la que miran los girasoles. */
const FACE_BEHIND_M = 8;
/**
 * Brillo por instancia: escalar que multiplica el color por vértice. Solo baja:
 * subir no cambia el blanco de la margarita y saturaría el resto.
 */
const TINT_MIN = 0.9;

export interface FieldChunk {
  count: number;
  /** 16 floats por instancia (column-major), listos para `instanceMatrix`. */
  matrices: Float32Array;
  /** 3 floats por instancia, listos para `instanceColor`. */
  colors: Float32Array;
}

export interface FieldLayoutOptions {
  /** Multiplicador del tier sobre `chapter.count`. */
  multiplier: number;
  exclude: readonly ExclusionCircle[];
  chunkM?: number;
}

/**
 * Reparto en chunks de un tramo del camino: `ceil(largo / chunkM)` chunks
 * iguales en `u`. Flores y relleno usan el mismo, así caen en los mismos chunks.
 */
export function chunkPartition(
  path: JourneyPath,
  range: readonly [number, number],
  chunkM: number = FIELD_CHUNK_M,
): { chunkCount: number; chunkOf(u: number): number } {
  const [u0, u1] = range;
  const span = u1 - u0;
  const chunkCount = Math.max(1, Math.ceil((span * path.length) / chunkM));
  return {
    chunkCount,
    chunkOf: (u) => Math.min(chunkCount - 1, Math.max(0, Math.floor(((u - u0) / span) * chunkCount))),
  };
}

/** Buffers vacíos por chunk, a partir del quinto campo de cada elemento (`u` o cubo). */
function allocateChunks(layout: Float32Array, chunkCount: number, chunkOf: (u: number) => number): FieldChunk[] {
  const counts = new Array<number>(chunkCount).fill(0);
  for (let i = 0; i < layout.length / SCATTER_STRIDE; i++) counts[chunkOf(layout[i * SCATTER_STRIDE + 4])]++;
  return counts.map((count) => ({
    count,
    matrices: new Float32Array(count * 16),
    colors: new Float32Array(count * 3),
  }));
}

/** Lado del camino (0 izquierda, 1 derecha) de un punto, respecto al punto del camino en `u`. */
function sideOf(path: JourneyPath, u: number, x: number, z: number, point: Vector3, side: Vector3): 0 | 1 {
  path.pointAt(u, point);
  path.sideAt(u, side);
  return (x - point.x) * side.x + (z - point.z) * side.z >= 0 ? 1 : 0;
}

/** La dispersión de las flores 3D de un capítulo. La reusa la capa plana: mismas posiciones. */
function scatterField(path: JourneyPath, chapter: Chapter, multiplier: number, exclude: readonly ExclusionCircle[]): Float32Array {
  return scatterAlongPath(path, {
    range: chapter.range,
    count: Math.max(1, Math.round(chapter.count * multiplier)),
    spread: chapter.spread,
    seed: hashString(chapter.id),
    exclude,
  });
}

/** Buffers vacíos por cubo, a partir del cubo de cada elemento. */
function allocateBuckets(buckets: ArrayLike<number>, bucketCount: number): FieldChunk[] {
  const counts = new Array<number>(bucketCount).fill(0);
  for (let i = 0; i < buckets.length; i++) counts[buckets[i]]++;
  return counts.map((count) => ({
    count,
    matrices: new Float32Array(count * 16),
    colors: new Float32Array(count * 3),
  }));
}

/**
 * Campo de un capítulo repartido en chunks a lo largo del camino y, desde
 * Pulido 2, partidos por lado: una esfera de culling de ~8 m en vez de ~15 m,
 * para que el corte por distancia (LOD) y el de sombras recorten de verdad.
 * Determinista: la dispersión usa la semilla del capítulo y la variación
 * (orientación, tinte) otra semilla derivada. Sin objetos por flor.
 */
export function layoutField(path: JourneyPath, chapter: Chapter, options: FieldLayoutOptions): FieldChunk[] {
  const { multiplier, exclude, chunkM = FIELD_CHUNK_M } = options;
  const layout = scatterField(path, chapter, multiplier, exclude);
  const total = layout.length / SCATTER_STRIDE;
  const partition = chunkPartition(path, chapter.range, chunkM);
  const chunkCount = partition.chunkCount * 2;
  const point = new Vector3();
  const sideVector = new Vector3();
  const bucketOf = (o: number) =>
    partition.chunkOf(layout[o + 4]) * 2 + sideOf(path, layout[o + 4], layout[o], layout[o + 1], point, sideVector);
  const buckets = new Uint16Array(total);
  for (let i = 0; i < total; i++) buckets[i] = bucketOf(i * SCATTER_STRIDE);
  const chunks = allocateBuckets(buckets, chunkCount);
  const chunkOf = (i: number) => buckets[i];
  const filled = new Array<number>(chunkCount).fill(0);

  const orientation = FIELD_ORIENTATION[chapter.flower];
  const random = mulberry32(hashString(`${chapter.id}:variation`));
  const signed = () => random() * 2 - 1;
  const behindU = FACE_BEHIND_M / path.length;
  const target = new Vector3();
  const position = new Vector3();
  const scale = new Vector3();
  const euler = new Euler(0, 0, 0, "YXZ");
  const quaternion = new Quaternion();
  const matrix = new Matrix4();

  for (let i = 0; i < total; i++) {
    const o = i * SCATTER_STRIDE;
    const x = layout[o];
    const z = layout[o + 1];
    const u = layout[o + 4];

    let yaw = layout[o + 3];
    if (orientation.facePath) {
      path.pointAt(u - behindU, target);
      // Girar +Z sobre Y un ángulo `yaw` da (sin yaw, 0, cos yaw).
      yaw = Math.atan2(target.x - x, target.z - z) + signed() * orientation.yawJitter;
    }
    euler.set(signed() * orientation.pitch, yaw, signed() * orientation.roll);
    quaternion.setFromEuler(euler);
    position.set(x, 0, z);
    scale.setScalar(layout[o + 2]);
    matrix.compose(position, quaternion, scale);

    const brightness = TINT_MIN + random() * (1 - TINT_MIN);
    const c = chunkOf(i);
    const chunk = chunks[c];
    const k = filled[c]++;
    matrix.toArray(chunk.matrices, k * 16);
    chunk.colors.fill(brightness, k * 3, k * 3 + 3);
  }

  return chunks.filter((chunk) => chunk.count > 0);
}

// ---------------------------------------------------------------------------
// Relleno (H5, D-052): matas baratas en los mismos chunks que las flores.
// ---------------------------------------------------------------------------

/**
 * Bandas del relleno, con matas por m² en `high`: más denso junto al camino,
 * donde se mira de cerca; la banda lejana sube por la ladera del valle.
 */
export const COVER_BANDS: readonly { spread: { min: number; max: number }; density: number }[] = [
  { spread: { min: 1.15, max: 6.5 }, density: 3.2 },
  { spread: { min: 6.5, max: 24 }, density: 1.1 },
];
/**
 * Más allá del final del camino no hay "a los lados": el último capítulo cierra
 * el campo con un semidisco delante del claro, en sectores (un chunk cada uno)
 * para que el culling siga sirviendo. Mismas bandas por distancia al final.
 */
const COVER_END_SECTORS = 4;
/** ± rad de inclinación de cada mata. */
const COVER_TILT = 0.14;
/** Brillo por instancia del relleno: un poco más de rango que las flores. */
const COVER_TINT_MIN = 0.8;

export interface CoverLayoutOptions extends FieldLayoutOptions {
  /** Altura del suelo dibujado (`Terrain.heightAt`): la mata no flota en la ladera. */
  heightAt(x: number, z: number): number;
}

/**
 * Semidisco delante del final del camino, por bandas de distancia al final, con el
 * mismo empaquetado que `scatterAlongPath`, con el sector en lugar de `u`.
 */
function scatterBeyondEnd(
  path: JourneyPath,
  seed: number,
  multiplier: number,
  exclude: readonly ExclusionCircle[],
  bands: readonly { spread: { min: number; max: number }; density: number }[] = COVER_BANDS,
): Float32Array {
  const end = path.pointAt(1, new Vector3());
  const forward = path.tangentAt(1, new Vector3()).setY(0).normalize();
  const side = new Vector3(-forward.z, 0, forward.x);
  const random = mulberry32(seed);
  const parts: number[] = [];
  for (const band of bands) {
    const { min, max } = band.spread;
    const count = Math.round(((Math.PI * (max * max - min * min)) / 2) * band.density * multiplier);
    for (let i = 0; i < count; i++) {
      // Uniforme en área dentro del anillo; ángulo en el semiplano de delante.
      const radius = Math.sqrt(min * min + random() * (max * max - min * min));
      const angle = (random() - 0.5) * Math.PI;
      const scale = 1 + (random() * 2 - 1) * SCATTER_SCALE_JITTER;
      const rotation = random() * Math.PI * 2;
      const along = Math.cos(angle) * radius;
      const across = Math.sin(angle) * radius;
      const x = end.x + forward.x * along + side.x * across;
      const z = end.z + forward.z * along + side.z * across;
      if (exclude.some((c) => (x - c.x) ** 2 + (z - c.z) ** 2 < c.radius ** 2)) continue;
      const sector = Math.min(COVER_END_SECTORS - 1, Math.floor((angle / Math.PI + 0.5) * COVER_END_SECTORS));
      parts.push(x, z, scale, rotation, sector);
    }
  }
  return Float32Array.from(parts);
}

/**
 * Subchunks del relleno por chunk del camino: la banda cercana entera y la lejana
 * partida por lados. Una esfera de culling de ~25 m (chunk de 12 m × 48 m de
 * ancho) casi nunca quedaba fuera; partida, el culling y `drawWithin` sí recortan.
 */
const COVER_SUBCHUNKS = 3;

export function layoutCover(path: JourneyPath, chapter: Chapter, options: CoverLayoutOptions): FieldChunk[] {
  const { multiplier, exclude, heightAt, chunkM = FIELD_CHUNK_M } = options;
  const length = (chapter.range[1] - chapter.range[0]) * path.length;
  const partition = chunkPartition(path, chapter.range, chunkM);
  const closesField = chapter.range[1] >= 1;
  const bucketCount = partition.chunkCount * COVER_SUBCHUNKS + (closesField ? COVER_END_SECTORS : 0);

  // Cada mata con su subchunk: (x, z, escala, giro, cubo).
  const point = new Vector3();
  const side = new Vector3();
  const items: Float32Array[] = COVER_BANDS.map((band, b) => {
    const layout = scatterAlongPath(path, {
      range: chapter.range,
      count: Math.max(1, Math.round(length * 2 * (band.spread.max - band.spread.min) * band.density * multiplier)),
      spread: band.spread,
      seed: hashString(`${chapter.id}:cover:${b}`),
      exclude,
    });
    for (let o = 0; o < layout.length; o += SCATTER_STRIDE) {
      const u = layout[o + 4];
      let sub = 0;
      if (b > 0) {
        path.pointAt(u, point);
        path.sideAt(u, side);
        sub = (layout[o] - point.x) * side.x + (layout[o + 1] - point.z) * side.z >= 0 ? 2 : 1;
      }
      layout[o + 4] = partition.chunkOf(u) * COVER_SUBCHUNKS + sub;
    }
    return layout;
  });
  if (closesField) {
    // Los sectores del semidisco van detrás de los subchunks del camino.
    const end = scatterBeyondEnd(path, hashString(`${chapter.id}:cover:end`), multiplier, exclude);
    for (let o = 0; o < end.length; o += SCATTER_STRIDE) end[o + 4] = partition.chunkCount * COVER_SUBCHUNKS + end[o + 4];
    items.push(end);
  }
  const layout = new Float32Array(items.reduce((sum, band) => sum + band.length, 0));
  items.reduce((offset, band) => {
    layout.set(band, offset);
    return offset + band.length;
  }, 0);

  const total = layout.length / SCATTER_STRIDE;
  const chunks = allocateChunks(layout, bucketCount, (bucket) => bucket);
  const filled = new Array<number>(bucketCount).fill(0);
  const random = mulberry32(hashString(`${chapter.id}:cover:variation`));
  const signed = () => random() * 2 - 1;
  const position = new Vector3();
  const scale = new Vector3();
  const euler = new Euler(0, 0, 0, "YXZ");
  const quaternion = new Quaternion();
  const matrix = new Matrix4();

  for (let i = 0; i < total; i++) {
    const o = i * SCATTER_STRIDE;
    const x = layout[o];
    const z = layout[o + 1];
    euler.set(signed() * COVER_TILT, layout[o + 3], signed() * COVER_TILT);
    quaternion.setFromEuler(euler);
    position.set(x, heightAt(x, z), z);
    scale.setScalar(layout[o + 2]);
    matrix.compose(position, quaternion, scale);

    const c = layout[o + 4];
    const chunk = chunks[c];
    const k = filled[c]++;
    matrix.toArray(chunk.matrices, k * 16);
    chunk.colors.fill(COVER_TINT_MIN + random() * (1 - COVER_TINT_MIN), k * 3, k * 3 + 3);
  }

  return chunks.filter((chunk) => chunk.count > 0);
}

// ---------------------------------------------------------------------------
// Flores planas (Pulido 2): la versión lejana del campo y el mar de flores.
// ---------------------------------------------------------------------------

/**
 * Mar de flores planas, con tarjetas por m² en `high` (× multiplicador del tier).
 * Del borde del camino a la ladera: solo aparece de lejos (`FF_FADE_IN`), así que
 * cerca del camino no estorba y de lejos llena el valle, como en las refs. 3 y 4.
 */
export const FLAT_SEA = {
  spread: { min: 1.6, max: 40 },
  density: 2.4,
  /** Metros en los que el mar va apareciendo más allá del LOD, tarjeta a tarjeta. */
  ramp: 10,
} as const;
/** Brillo por instancia del mar. */
const FLAT_TINT_MIN = 0.82;

export interface FlatLayoutOptions extends CoverLayoutOptions {
  /** Tarjetas por m² del mar en `high` (antes del multiplicador del tier). */
  seaDensity?: number;
}

/** Capa plana de un capítulo: sustitutas y mar, en mallas aparte (fundidos distintos). */
export interface FlatLayout {
  replacements: FieldChunk[];
  sea: FieldChunk[];
}

/**
 * Capa plana de un capítulo, en un chunk por lado del camino (más dos delante
 * del final en el último capítulo, solo mar). Cada tarjeta cuesta 4 triángulos:
 * aquí pesa más el draw call que el culling fino (con un chunk por tramo y lado,
 * medium en móvil llegaba a 74 de 80 draw calls).
 *
 * - **sustitutas**: las mismas posiciones, escalas y tintes que las flores 3D
 *   (`scatterField` con la misma semilla), para que el cambio de detalle no
 *   mueva nada;
 * - **mar**: tarjetas extra con su propia semilla, posadas en la ladera (`heightAt`).
 *
 * Matrices sin giro: la tarjeta se orienta hacia la cámara en el shader.
 */
export function layoutFlat(path: JourneyPath, chapter: Chapter, options: FlatLayoutOptions): FlatLayout {
  const { multiplier, exclude, heightAt, seaDensity = FLAT_SEA.density } = options;
  const closesField = chapter.range[1] >= 1;
  // Cubos: 0–1 sustitutas por lado; 2–3 mar por lado; 4–5 mar delante del final.
  const bucketCount = 4 + (closesField ? 2 : 0);
  const length = (chapter.range[1] - chapter.range[0]) * path.length;

  const field = scatterField(path, chapter, multiplier, exclude);
  const fieldCount = field.length / SCATTER_STRIDE;
  // Mismo orden de números aleatorios que `layoutField`: mismo tinte por flor.
  const fieldTint = new Float32Array(fieldCount);
  {
    const random = mulberry32(hashString(`${chapter.id}:variation`));
    const facePath = FIELD_ORIENTATION[chapter.flower].facePath;
    for (let i = 0; i < fieldCount; i++) {
      if (facePath) random();
      random();
      random();
      fieldTint[i] = TINT_MIN + random() * (1 - TINT_MIN);
    }
  }
  const sea = scatterAlongPath(path, {
    range: chapter.range,
    count: Math.max(1, Math.round(length * 2 * (FLAT_SEA.spread.max - FLAT_SEA.spread.min) * seaDensity * multiplier)),
    spread: FLAT_SEA.spread,
    seed: hashString(`${chapter.id}:flat`),
    exclude,
  });
  const end = closesField
    ? scatterBeyondEnd(path, hashString(`${chapter.id}:flat:end`), multiplier, exclude, [{ spread: FLAT_SEA.spread, density: seaDensity }])
    : new Float32Array(0);

  const parts = [field, sea, end];
  const total = parts.reduce((sum, part) => sum + part.length / SCATTER_STRIDE, 0);
  const buckets = new Uint16Array(total);
  const point = new Vector3();
  const sideVector = new Vector3();
  let n = 0;
  [field, sea].forEach((part, p) => {
    for (let o = 0; o < part.length; o += SCATTER_STRIDE) {
      buckets[n++] = p * 2 + sideOf(path, part[o + 4], part[o], part[o + 1], point, sideVector);
    }
  });
  // Semidisco del final: sus 4 sectores, en dos mitades.
  for (let o = 0; o < end.length; o += SCATTER_STRIDE) buckets[n++] = 4 + (end[o + 4] < COVER_END_SECTORS / 2 ? 0 : 1);

  const chunks = allocateBuckets(buckets, bucketCount);
  const filled = new Array<number>(bucketCount).fill(0);
  const random = mulberry32(hashString(`${chapter.id}:flat:variation`));
  const position = new Vector3();
  const scale = new Vector3();
  const quaternion = new Quaternion();
  const matrix = new Matrix4();
  n = 0;
  parts.forEach((part, p) => {
    for (let o = 0; o < part.length; o += SCATTER_STRIDE, n++) {
      const x = part[o];
      const z = part[o + 1];
      // Las sustitutas, a ras de suelo como las 3D (el corredor es llano).
      position.set(x, p === 0 ? 0 : heightAt(x, z), z);
      scale.setScalar(part[o + 2]);
      matrix.compose(position, quaternion, scale);
      const c = buckets[n];
      const chunk = chunks[c];
      const k = filled[c]++;
      matrix.toArray(chunk.matrices, k * 16);
      const brightness = p === 0 ? fieldTint[o / SCATTER_STRIDE] : FLAT_TINT_MIN + random() * (1 - FLAT_TINT_MIN);
      chunk.colors.fill(brightness, k * 3, k * 3 + 3);
    }
  });

  const nonEmpty = (list: FieldChunk[]) => list.filter((chunk) => chunk.count > 0);
  return { replacements: nonEmpty(chunks.slice(0, 2)), sea: nonEmpty(chunks.slice(2)) };
}
