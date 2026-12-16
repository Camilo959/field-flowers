import { CatmullRomCurve3, Vector3 } from "three";
import type { Vec3 } from "@/types/journey";

/**
 * Curva del camino parametrizada por longitud de arco: `u` en [0, 1] avanza a
 * velocidad constante en metros, así que `progress` lineal = paso constante.
 */
export interface JourneyPath {
  readonly length: number;
  pointAt(u: number, target: Vector3): Vector3;
  tangentAt(u: number, target: Vector3): Vector3;
  /** Perpendicular unitaria en XZ, hacia la derecha del sentido de avance. */
  sideAt(u: number, target: Vector3): Vector3;
}

/** Divisiones de la tabla de longitudes de arco (three usa 200 por defecto). */
const ARC_LENGTH_DIVISIONS = 1000;

const clamp01 = (u: number) => Math.min(1, Math.max(0, u));

export function createJourneyPath(controlPoints: readonly Vec3[]): JourneyPath {
  const curve = new CatmullRomCurve3(
    controlPoints.map(([x, y, z]) => new Vector3(x, y, z)),
    false,
    "centripetal",
  );
  curve.arcLengthDivisions = ARC_LENGTH_DIVISIONS;
  curve.updateArcLengths();

  return {
    length: curve.getLength(),
    pointAt: (u, target) => curve.getPointAt(clamp01(u), target),
    tangentAt: (u, target) => curve.getTangentAt(clamp01(u), target),
    sideAt: (u, target) => {
      curve.getTangentAt(clamp01(u), target);
      return target.set(-target.z, 0, target.x).normalize();
    },
  };
}

/** Cinta plana a lo largo del camino (y = 0), con caras hacia +Y. */
export function buildRibbon(
  path: JourneyPath,
  halfWidth: number,
  segments: number,
): { positions: Float32Array; indices: Uint32Array } {
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const indices = new Uint32Array(segments * 6);
  const point = new Vector3();
  const side = new Vector3();

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    path.pointAt(u, point);
    path.sideAt(u, side);
    const o = i * 6;
    positions[o] = point.x - side.x * halfWidth;
    positions[o + 2] = point.z - side.z * halfWidth;
    positions[o + 3] = point.x + side.x * halfWidth;
    positions[o + 5] = point.z + side.z * halfWidth;
  }

  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const o = i * 6;
    indices.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], o);
  }

  return { positions, indices };
}
