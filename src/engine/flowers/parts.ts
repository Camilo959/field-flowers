import { Color, Matrix4, Vector3 } from "three";
import type { GeometryBuilder } from "./builder";

/*
 * Piezas compartidas por las recetas. Cada pieza se construye en su espacio
 * local y una `Matrix4` la coloca. Todas cuentan sus triángulos de forma
 * cerrada (ver cada función) para que el presupuesto se pueda razonar.
 */

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);

export const deg = (degrees: number): number => (degrees * Math.PI) / 180;

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/** `compose(A, B, C)` = A·B·C: se aplica primero C. */
export function compose(...matrices: Matrix4[]): Matrix4 {
  const out = new Matrix4();
  for (const m of matrices) out.multiply(m);
  return out;
}

export const translate = (x: number, y: number, z: number): Matrix4 => new Matrix4().makeTranslation(x, y, z);
export const rotateX = (radians: number): Matrix4 => new Matrix4().makeRotationX(radians);
export const rotateY = (radians: number): Matrix4 => new Matrix4().makeRotationY(radians);
export const rotateZ = (radians: number): Matrix4 => new Matrix4().makeRotationZ(radians);

/** Mezcla sin tocar los originales: `a` → `b` en `t`, escalado por `scale`. */
export function tint(a: Color, b: Color, t: number, scale = 1): Color {
  return a.clone().lerp(b, t).multiplyScalar(scale);
}

/**
 * Matriz que lleva una lámina (largo +Y, ancho X, normal +Z) a `origin`,
 * apuntando su largo a `direction`. `normalHint` decide hacia dónde mira la
 * cara: la normal resultante es la componente de `normalHint` perpendicular
 * a `direction`.
 */
export function orientBlade(origin: Vector3, direction: Vector3, normalHint: Vector3 = Y): Matrix4 {
  const along = direction.clone().normalize();
  const across = new Vector3().crossVectors(along, normalHint);
  if (across.lengthSq() < 1e-8) across.crossVectors(along, Z);
  across.normalize();
  const normal = new Vector3().crossVectors(across, along).normalize();
  return new Matrix4().makeBasis(across, along, normal).setPosition(origin);
}

/** Matriz que lleva +Y a `axis` y el origen a `origin`. */
export function alignY(origin: Vector3, axis: Vector3): Matrix4 {
  const along = axis.clone().normalize();
  const across = new Vector3().crossVectors(along, Z);
  if (across.lengthSq() < 1e-8) across.crossVectors(along, X);
  across.normalize();
  const forward = new Vector3().crossVectors(across, along).normalize();
  return new Matrix4().makeBasis(across, along, forward).setPosition(origin);
}

// ---------------------------------------------------------------------------
// Lámina: pétalo u hoja
// ---------------------------------------------------------------------------

export interface BladeShape {
  length: number;
  /** Ancho máximo. */
  width: number;
  /** Tramos a lo largo (≥ 2). */
  rows: number;
  /** Tramos a lo ancho (≥ 1). Con 2 hay nervio central y la lámina se pliega. */
  cols: number;
  /** Posición del ancho máximo (0–1). */
  peak: number;
  /** Exponente del contorno: < 1 redondea la punta, > 1 la afila. */
  fullness: number;
  /** Ancho en la base como fracción de `width`; 0 cierra la base en un punto. */
  baseWidth: number;
  /** Desplaza los bordes según la normal (fracción del medio ancho): + cuchara, − lomo. */
  cup: number;
  /** Curvatura a lo largo, t² (fracción del largo): + hacia la normal, − hacia atrás. */
  curl: number;
  /** Panza a lo largo, sin(πt) (fracción del largo). */
  belly: number;
  /** Punta que se abre, t⁶ (fracción del largo). */
  flare: number;
  /** Volumen "almohada" (m). 0 = una sola cara, se ve con `DoubleSide`. */
  thickness: number;
  /** Reparto de las filas: < 1 las acerca a la punta (más redonda). */
  rowBias: number;
}

export interface BladeColors {
  base: Color;
  tip: Color;
}

/** Triángulos de una lámina con esta forma, sin construirla. */
export function bladeTriangles(shape: Pick<BladeShape, "rows" | "cols" | "baseWidth" | "thickness">): number {
  const rows = Math.max(2, Math.round(shape.rows));
  const cols = Math.max(1, Math.round(shape.cols));
  const first = shape.baseWidth > 0 ? 2 * cols : cols;
  const perSurface = first + (rows - 2) * 2 * cols + cols;
  return shape.thickness > 0 ? 2 * perSurface : perSurface;
}

export function addBlade(builder: GeometryBuilder, m: Matrix4, shape: BladeShape, colors: BladeColors): void {
  const rows = Math.max(2, Math.round(shape.rows));
  const cols = Math.max(1, Math.round(shape.cols));
  const exponent = Math.log(0.5) / Math.log(clamp(shape.peak, 0.05, 0.95));
  const fullness = Math.max(0.05, shape.fullness);
  const collapsedBase = shape.baseWidth <= 0;

  const halfWidth = (t: number): number => {
    if (t >= 1) return 0;
    const outline = Math.pow(Math.sin(Math.PI * Math.pow(t, exponent)), fullness);
    return 0.5 * shape.width * Math.max(outline, shape.baseWidth * (1 - t));
  };

  const ts: number[] = [];
  for (let i = 0; i <= rows; i++) ts.push(Math.pow(i / rows, Math.max(0.2, shape.rowBias)));

  const surfaces = shape.thickness > 0 ? [1, -1] : [1];
  for (const side of surfaces) {
    const grid: Vector3[][] = [];
    const rowColors: Color[] = [];
    for (let i = 0; i <= rows; i++) {
      const t = ts[i];
      const hw = halfWidth(t);
      const bend = (shape.curl * t * t + shape.belly * Math.sin(Math.PI * t) + shape.flare * Math.pow(t, 6)) * shape.length;
      const collapsed = i === rows || (i === 0 && collapsedBase);
      const row: Vector3[] = [];
      const count = collapsed ? 1 : cols + 1;
      for (let j = 0; j < count; j++) {
        const u = collapsed ? 0 : -1 + (2 * j) / cols;
        const puff = shape.thickness * (1 - u * u) * Math.pow(Math.sin(Math.PI * t), 0.6);
        row.push(new Vector3(u * hw, t * shape.length, shape.cup * u * u * hw + bend + side * puff));
      }
      grid.push(row);
      const shade = side > 0 ? 1 : 0.85;
      rowColors.push(tint(colors.base, colors.tip, Math.pow(t, 0.8), shade));
    }

    for (let i = 0; i < rows; i++) {
      const lower = grid[i];
      const upper = grid[i + 1];
      const cl = rowColors[i];
      const cu = rowColors[i + 1];
      for (let j = 0; j < cols; j++) {
        if (lower.length === 1) {
          // Abanico desde la base.
          if (side > 0) builder.triangle(m, lower[0], upper[j + 1], upper[j], cl, cu, cu);
          else builder.triangle(m, lower[0], upper[j], upper[j + 1], cl, cu, cu);
        } else if (upper.length === 1) {
          // Abanico hacia la punta.
          if (side > 0) builder.triangle(m, lower[j], lower[j + 1], upper[0], cl, cl, cu);
          else builder.triangle(m, lower[j], upper[0], lower[j + 1], cl, cu, cl);
        } else if (side > 0) {
          builder.quad(m, lower[j], lower[j + 1], upper[j + 1], upper[j], cl, cl, cu, cu);
        } else {
          builder.quad(m, lower[j], upper[j], upper[j + 1], lower[j + 1], cl, cu, cu, cl);
        }
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Disco: centro en cúpula con bisel y dorso en cono. Mira a +Z.
// ---------------------------------------------------------------------------

export interface DiscShape {
  radius: number;
  /** Lados (≥ 3). */
  segments: number;
  /** Anillos delanteros contando el borde (≥ 1). */
  rings: number;
  /** Altura de la cúpula sobre la meseta (m). */
  dome: number;
  /** Altura de la meseta, antes del bisel (m). */
  plateau: number;
  /** Fracción del radio que ocupa el bisel exterior. */
  bevel: number;
  /** Profundidad del dorso detrás del borde (m). */
  backDepth: number;
  /** Anillos del dorso (≥ 1). */
  backRings: number;
  /**
   * Radio del dorso respecto al disco. > 1 lo convierte en cáliz: asoma entre
   * las bases de los pétalos y tapa los huecos sin añadir triángulos.
   */
  backFlare: number;
  /**
   * Giro de cada anillo en fracciones de lado: facetas en zigzag. Con 2 anillos
   * o menos deja triángulos casi de canto (astillas oscuras): usar 0.
   */
  twist: number;
}

export interface DiscColors {
  inner: Color;
  outer: Color;
  rim: Color;
  back: Color;
  backTip: Color;
}

/** Triángulos: S + 2S(rings − 1) delante, S + 2S(backRings − 1) detrás. */
export function discTriangles(shape: Pick<DiscShape, "segments" | "rings" | "backRings">): number {
  const s = Math.max(3, Math.round(shape.segments));
  const rings = Math.max(1, Math.round(shape.rings));
  const backRings = Math.max(1, Math.round(shape.backRings));
  return s + 2 * s * (rings - 1) + s + 2 * s * (backRings - 1);
}

export function addDisc(builder: GeometryBuilder, m: Matrix4, shape: DiscShape, colors: DiscColors): void {
  const segments = Math.max(3, Math.round(shape.segments));
  const rings = Math.max(1, Math.round(shape.rings));
  const backRings = Math.max(1, Math.round(shape.backRings));
  const step = (Math.PI * 2) / segments;
  const inner = 1 - clamp(shape.bevel, 0, 0.9);

  const ring = (rho: number, z: number, offset: number): Vector3[] => {
    const out: Vector3[] = [];
    for (let s = 0; s < segments; s++) {
      const a = (s + offset) * step;
      out.push(new Vector3(Math.cos(a) * rho * shape.radius, Math.sin(a) * rho * shape.radius, z));
    }
    return out;
  };

  // Delante: centro → anillos de la cúpula → meseta → borde.
  const center = new Vector3(0, 0, shape.plateau + shape.dome);
  const front: { points: Vector3[]; color: Color }[] = [];
  for (let k = 1; k <= rings; k++) {
    if (k === rings) {
      front.push({ points: ring(1, 0, k * shape.twist), color: colors.rim });
    } else {
      const f = k / (rings - 1);
      const rho = inner * f;
      front.push({
        points: ring(rho, shape.plateau + shape.dome * (1 - f * f), k * shape.twist),
        color: tint(colors.inner, colors.outer, f),
      });
    }
  }
  const first = front[0];
  for (let s = 0; s < segments; s++) {
    const n = (s + 1) % segments;
    builder.triangle(m, center, first.points[s], first.points[n], colors.inner, first.color, first.color);
  }
  for (let k = 0; k < front.length - 1; k++) {
    const a = front[k];
    const b = front[k + 1];
    for (let s = 0; s < segments; s++) {
      const n = (s + 1) % segments;
      builder.quad(m, a.points[s], b.points[s], b.points[n], a.points[n], a.color, b.color, b.color, a.color);
    }
  }

  // Detrás: borde (o cáliz más ancho) → cono hasta el ápice.
  const flare = Math.max(0.5, shape.backFlare);
  const back: { points: Vector3[]; color: Color }[] = [
    {
      points: flare === 1 ? front[front.length - 1].points : ring(flare, -shape.backDepth * 0.1, rings * shape.twist),
      color: colors.back,
    },
  ];
  for (let j = 1; j < backRings; j++) {
    const f = j / backRings;
    const rho = 1 - f;
    back.push({
      points: ring(rho * flare, -shape.backDepth * (1 - rho * rho), (rings + j) * shape.twist),
      color: tint(colors.back, colors.backTip, f),
    });
  }
  for (let k = 0; k < back.length - 1; k++) {
    const outer = back[k];
    const innerRing = back[k + 1];
    for (let s = 0; s < segments; s++) {
      const n = (s + 1) % segments;
      builder.quad(
        m,
        innerRing.points[s],
        innerRing.points[n],
        outer.points[n],
        outer.points[s],
        innerRing.color,
        innerRing.color,
        outer.color,
        outer.color,
      );
    }
  }
  const apex = new Vector3(0, 0, -shape.backDepth);
  const last = back[back.length - 1];
  for (let s = 0; s < segments; s++) {
    const n = (s + 1) % segments;
    builder.triangle(m, apex, last.points[n], last.points[s], colors.backTip, last.color, last.color);
  }
}

// ---------------------------------------------------------------------------
// Tallo: prisma sin tapas sobre una Bézier cuadrática, de y = 0 a y = height.
// ---------------------------------------------------------------------------

export interface StemShape {
  height: number;
  radius: number;
  topRadius: number;
  /** Lados (≥ 3). */
  sides: number;
  /** Tramos (≥ 1). */
  segments: number;
  /** Desplazamiento de la punta (m): el tallo se curva hacia ahí. */
  bendX: number;
  bendZ: number;
}

export interface StemColors {
  base: Color;
  top: Color;
}

export interface StemTip {
  position: Vector3;
  tangent: Vector3;
}

export function stemTriangles(shape: Pick<StemShape, "sides" | "segments">): number {
  return 2 * Math.max(3, Math.round(shape.sides)) * Math.max(1, Math.round(shape.segments));
}

/** Punto y tangente del tallo en `t` (0 = suelo, 1 = punta). */
export function stemFrame(shape: StemShape, t: number): StemTip {
  const p1y = shape.height * 0.55;
  const u = 1 - t;
  const position = new Vector3(t * t * shape.bendX, 2 * u * t * p1y + t * t * shape.height, t * t * shape.bendZ);
  const tangent = new Vector3(2 * t * shape.bendX, 2 * u * p1y + 2 * t * (shape.height - p1y), 2 * t * shape.bendZ);
  return { position, tangent: tangent.normalize() };
}

export function addStem(builder: GeometryBuilder, m: Matrix4, shape: StemShape, colors: StemColors): StemTip {
  const sides = Math.max(3, Math.round(shape.sides));
  const segments = Math.max(1, Math.round(shape.segments));
  const rings: { points: Vector3[]; color: Color }[] = [];
  for (let k = 0; k <= segments; k++) {
    const t = k / segments;
    const { position, tangent } = stemFrame(shape, t);
    const e1 = new Vector3().crossVectors(X, tangent);
    if (e1.lengthSq() < 1e-8) e1.crossVectors(Z, tangent);
    e1.normalize();
    const e2 = new Vector3().crossVectors(tangent, e1).normalize();
    const radius = shape.radius + (shape.topRadius - shape.radius) * t;
    const points: Vector3[] = [];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      points.push(
        position
          .clone()
          .addScaledVector(e1, Math.cos(a) * radius)
          .addScaledVector(e2, Math.sin(a) * radius),
      );
    }
    rings.push({ points, color: tint(colors.base, colors.top, Math.pow(t, 0.6)) });
  }
  for (let k = 0; k < segments; k++) {
    const a = rings[k];
    const b = rings[k + 1];
    for (let s = 0; s < sides; s++) {
      const n = (s + 1) % sides;
      builder.quad(m, a.points[s], a.points[n], b.points[n], b.points[s], a.color, a.color, b.color, b.color);
    }
  }
  return stemFrame(shape, 1);
}
