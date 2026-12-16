import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import type { JourneyPath } from "@/engine/pathCurve";
import { hashString, mulberry32 } from "@/engine/prng";
import { SCATTER_STRIDE, scatterAlongPath, type ExclusionCircle } from "@/engine/scatter";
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
 * Campo de un capítulo repartido en chunks a lo largo del camino. Determinista:
 * la dispersión usa la semilla del capítulo y la variación (orientación, tinte)
 * otra semilla derivada. Sin objetos por flor: solo buffers empaquetados.
 */
export function layoutField(path: JourneyPath, chapter: Chapter, options: FieldLayoutOptions): FieldChunk[] {
  const { multiplier, exclude, chunkM = FIELD_CHUNK_M } = options;
  const [u0, u1] = chapter.range;
  const span = u1 - u0;
  const layout = scatterAlongPath(path, {
    range: chapter.range,
    count: Math.max(1, Math.round(chapter.count * multiplier)),
    spread: chapter.spread,
    seed: hashString(chapter.id),
    exclude,
  });
  const total = layout.length / SCATTER_STRIDE;

  const chunkCount = Math.max(1, Math.ceil((span * path.length) / chunkM));
  const chunkOf = (u: number) => Math.min(chunkCount - 1, Math.max(0, Math.floor(((u - u0) / span) * chunkCount)));

  const counts = new Array<number>(chunkCount).fill(0);
  for (let i = 0; i < total; i++) counts[chunkOf(layout[i * SCATTER_STRIDE + 4])]++;
  const chunks: FieldChunk[] = counts.map((count) => ({
    count,
    matrices: new Float32Array(count * 16),
    colors: new Float32Array(count * 3),
  }));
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
    const c = chunkOf(u);
    const chunk = chunks[c];
    const k = filled[c]++;
    matrix.toArray(chunk.matrices, k * 16);
    chunk.colors.fill(brightness, k * 3, k * 3 + 3);
  }

  return chunks.filter((chunk) => chunk.count > 0);
}
