import { CatmullRomCurve3, Color, Vector3 } from "three";
import { createValueNoise2D } from "@/engine/noise";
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

/** Multiplicador de color que casa la franja exterior con el suelo en (x, z). */
export type FringeTint = (x: number, z: number, target: Color) => Color;

export interface PathStripLook {
  /** Medio ancho del camino (m). ART_PROPOSAL §4.11: 1.6 m de ancho. */
  halfWidth: number;
  /** ± metros de borde irregular. */
  edgeJitter: number;
  /** Franja exterior que se funde con el suelo (m). */
  fringe: number;
  /** Multiplicadores de color: centro pisado (más claro) y borde (más oscuro). */
  center: number;
  edge: number;
  /** ± variación de tono a lo largo. */
  grain: number;
}

export const PATH_STRIP_LOOK: PathStripLook = {
  halfWidth: 0.8,
  edgeJitter: 0.2,
  fringe: 0.4,
  center: 1.06,
  edge: 0.9,
  grain: 0.05,
};

export interface StripGeometry {
  positions: Float32Array;
  /** Multiplicadores por vértice sobre `live.path`. */
  colors: Float32Array;
  indices: Uint32Array;
}

/**
 * Camino de tierra (H5, D-051): 6 vértices a lo ancho — franja, borde,
 * centro, centro, borde, franja —, borde irregular con ruido con semilla y
 * franja exterior del color del suelo, para que no haya un corte limpio.
 */
export function buildPathStrip(
  path: JourneyPath,
  segments: number,
  seed: number,
  fringeTint: FringeTint,
  look: PathStripLook = PATH_STRIP_LOOK,
): StripGeometry {
  const noise = createValueNoise2D(seed);
  const columns = 6;
  const positions = new Float32Array((segments + 1) * columns * 3);
  const colors = new Float32Array((segments + 1) * columns * 3);
  const indices = new Uint32Array(segments * (columns - 1) * 6);
  const point = new Vector3();
  const side = new Vector3();
  const tint = new Color();

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const along = (u * path.length) / 1.8;
    path.pointAt(u, point);
    path.sideAt(u, side);
    const left = look.halfWidth + look.edgeJitter * noise(along, 3.1);
    const right = look.halfWidth + look.edgeJitter * noise(along, 7.7);
    const offsets = [-(left + look.fringe), -left, -left * 0.35, right * 0.35, right, right + look.fringe];
    const grain = 1 + look.grain * noise(along * 2.3, 11.3);
    for (let c = 0; c < columns; c++) {
      const v = i * columns + c;
      const x = point.x + side.x * offsets[c];
      const z = point.z + side.z * offsets[c];
      positions.set([x, 0, z], v * 3);
      if (c === 0 || c === columns - 1) fringeTint(x, z, tint);
      else {
        const k = (c === 1 || c === columns - 2 ? look.edge : look.center) * grain;
        tint.setRGB(k, k, k);
      }
      colors.set([tint.r, tint.g, tint.b], v * 3);
    }
  }

  let o = 0;
  for (let i = 0; i < segments; i++) {
    for (let c = 0; c < columns - 1; c++) {
      const a = i * columns + c;
      const next = a + columns;
      indices.set([a, a + 1, next, a + 1, next + 1, next], o);
      o += 6;
    }
  }
  return { positions, colors, indices };
}

/** Claro final: disco de contorno irregular con la misma franja que el camino. */
export function buildClearingDisc(
  center: { x: number; z: number },
  radius: number,
  sides: number,
  seed: number,
  fringeTint: FringeTint,
  look: PathStripLook = PATH_STRIP_LOOK,
): StripGeometry {
  const noise = createValueNoise2D(seed);
  const count = 1 + sides * 2;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const indices = new Uint32Array(sides * 9);
  const tint = new Color();

  positions.set([center.x, 0, center.z], 0);
  colors.set([look.center, look.center, look.center], 0);
  for (let k = 0; k < sides; k++) {
    const angle = (k / sides) * Math.PI * 2;
    const r = radius + look.edgeJitter * 2 * noise(k * 0.45, 5.3);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const inner = 1 + k;
    const outer = 1 + sides + k;
    positions.set([center.x + cos * r, 0, center.z + sin * r], inner * 3);
    colors.set([look.edge, look.edge, look.edge], inner * 3);
    const ox = center.x + cos * (r + look.fringe * 1.5);
    const oz = center.z + sin * (r + look.fringe * 1.5);
    positions.set([ox, 0, oz], outer * 3);
    fringeTint(ox, oz, tint);
    colors.set([tint.r, tint.g, tint.b], outer * 3);
  }
  for (let k = 0; k < sides; k++) {
    const n = (k + 1) % sides;
    const p = 1 + k;
    const pn = 1 + n;
    const q = 1 + sides + k;
    const qn = 1 + sides + n;
    // Ángulo creciente de +X hacia +Z: este orden mira a +Y.
    indices.set([0, pn, p, p, pn, q, pn, qn, q], k * 9);
  }
  return { positions, colors, indices };
}
