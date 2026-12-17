import { Color, Matrix4, Vector3, type BufferGeometry, type IUniform, type MeshStandardMaterial } from "three";
import { journey } from "@/content/journey.config";
import { GeometryBuilder, triangleCount } from "@/engine/flowers/builder";
import { tint } from "@/engine/flowers/parts";
import type { ParamRange } from "@/engine/flowers/types";
import { createWorldMaterial, type WorldShading } from "@/engine/shading/worldShading";
import { smoothstep } from "@/engine/noise";
import type { Vec3 } from "@/types/journey";

/*
 * Guante de caricatura procedural (H6, ART_DIRECTION §5). Sin `.glb` ni
 * esqueleto: una carcasa rígida (palma + puño) y una geometría por falange que
 * el componente monta en una jerarquía de grupos (curl por dedo).
 *
 * Convención local (mano izquierda: va a tu derecha y te toma la derecha):
 * origen en la muñeca, +Y hacia los dedos, +Z la palma, −Z el dorso y el
 * pulgar en −X. Cada falange va de su articulación (y = 0) a la siguiente
 * (y = largo), con casquetes redondos: al doblarse se lee como salchichas
 * encadenadas, la silueta del guante de dibujo animado.
 */

export type GloveParams = {
  palmWidth: number;
  palmHeight: number;
  palmThickness: number;
  /** Exponente de la superelipse: 1 = elipse, < 1 almohada más cuadrada. */
  palmSquare: number;
  /** Ancho de la palma junto a la muñeca, fracción del ancho. */
  wristRatio: number;
  palmSides: number;
  palmRings: number;
  fingerLength: number;
  fingerRadius: number;
  /** Punta redonda algo bulbosa: radio de la punta / radio del dedo. */
  tipBulb: number;
  /** Abanico de los dedos (°) entre vecinos. */
  fingerFan: number;
  /** Cuánto baja el dedo del lado del meñique (m). */
  knuckleDrop: number;
  fingerSides: number;
  /** Anillos por casquete (≥ 1). */
  capRings: number;
  thumbLength: number;
  thumbRadius: number;
  /** Apertura del pulgar respecto a los dedos (°). */
  thumbAngle: number;
  cuffLength: number;
  /** Radio de la boca del puño / radio de la muñeca. */
  cuffFlare: number;
  /** Radio del borde doblado. */
  cuffRoll: number;
  /** 0 = campana en marfil del guante, 1 = toda en `cuffColor`. */
  cuffBlend: number;
  cuffSides: number;
  /** Costuras del dorso (0–3). */
  seams: number;
  /** Oscurecimiento falso en la base de cada falange (1 = nada). */
  creaseShade: number;
};

export const GLOVE_DEFAULTS: Readonly<GloveParams> = {
  palmWidth: 0.106,
  palmHeight: 0.095,
  palmThickness: 0.052,
  palmSquare: 0.78,
  wristRatio: 0.78,
  palmSides: 14,
  palmRings: 8,
  fingerLength: 0.08,
  fingerRadius: 0.02,
  tipBulb: 1.14,
  fingerFan: 7,
  knuckleDrop: 0.008,
  fingerSides: 8,
  capRings: 2,
  thumbLength: 0.062,
  thumbRadius: 0.021,
  thumbAngle: 52,
  cuffLength: 0.04,
  cuffFlare: 1.25,
  cuffRoll: 0.012,
  cuffBlend: 1,
  cuffSides: 16,
  seams: 3,
  creaseShade: 0.93,
};

export const GLOVE_RANGES: { readonly [K in keyof GloveParams]: ParamRange } = {
  palmWidth: { min: 0.06, max: 0.14, step: 0.001, label: "ancho palma" },
  palmHeight: { min: 0.06, max: 0.14, step: 0.001, label: "alto palma" },
  palmThickness: { min: 0.03, max: 0.08, step: 0.001, label: "grosor palma" },
  palmSquare: { min: 0.5, max: 1, step: 0.01, label: "palma cuadrada" },
  wristRatio: { min: 0.4, max: 1, step: 0.01, label: "muñeca / palma" },
  palmSides: { min: 8, max: 20, step: 2, label: "lados palma" },
  palmRings: { min: 5, max: 12, step: 1, label: "anillos palma" },
  fingerLength: { min: 0.05, max: 0.12, step: 0.001, label: "largo dedo" },
  fingerRadius: { min: 0.01, max: 0.026, step: 0.0005, label: "radio dedo" },
  tipBulb: { min: 0.9, max: 1.4, step: 0.01, label: "punta bulbosa" },
  fingerFan: { min: 0, max: 16, step: 0.5, label: "abanico °" },
  knuckleDrop: { min: 0, max: 0.02, step: 0.001, label: "caída meñique" },
  fingerSides: { min: 5, max: 12, step: 1, label: "lados dedo" },
  capRings: { min: 1, max: 3, step: 1, label: "anillos casquete" },
  thumbLength: { min: 0.03, max: 0.09, step: 0.001, label: "largo pulgar" },
  thumbRadius: { min: 0.01, max: 0.028, step: 0.0005, label: "radio pulgar" },
  thumbAngle: { min: 20, max: 80, step: 1, label: "apertura pulgar °" },
  cuffLength: { min: 0.02, max: 0.08, step: 0.001, label: "largo puño" },
  cuffFlare: { min: 1, max: 2, step: 0.01, label: "campana puño" },
  cuffRoll: { min: 0.004, max: 0.02, step: 0.0005, label: "borde doblado" },
  cuffBlend: { min: 0, max: 1, step: 0.05, label: "campana → color puño" },
  cuffSides: { min: 10, max: 24, step: 2, label: "lados puño" },
  seams: { min: 0, max: 3, step: 1, label: "costuras dorso" },
  creaseShade: { min: 0.8, max: 1, step: 0.01, label: "sombra pliegue" },
};

export const GLOVE_BUDGET = 3000;

/** Colores del guante. Salen de `journey.glove`; el resto son tintes (D-048). */
export interface GlovePalette {
  glove: Color;
  cuff: Color;
  /** Interior del puño: el color del puño hundido hacia la sombra. */
  inner: Color;
  /** Costura del dorso: marfil hacia el puño, algo más oscuro. */
  seam: Color;
}

/** Cuánto `shadowTint` del final entra en el interior del puño. */
const INNER_SHADE_MIX = 0.62;

export function glovePalette(): GlovePalette {
  const glove = new Color(journey.glove.color);
  const cuff = new Color(journey.glove.cuffColor);
  const shade = new Color(journey.finale.atmosphere.shadowTint);
  return {
    glove,
    cuff,
    inner: tint(cuff, shade, INNER_SHADE_MIX, 0.9),
    seam: tint(glove, cuff, 0.75, 0.86),
  };
}

/** Una falange: su geometría y la distancia a la articulación siguiente. */
export interface GloveSegment {
  geometry: BufferGeometry;
  length: number;
}

/** Un dígito: dónde nace en la palma, su abanico y sus falanges. */
export interface GloveDigit {
  root: Vec3;
  /** Rotación base en Z (rad): + inclina hacia −X (el pulgar). */
  fan: number;
  /** Solo el pulgar: rotación base en Y (rad) hacia la palma. */
  swing: number;
  segments: GloveSegment[];
}

export interface GloveModel {
  /** Palma + puño + costuras: rígido, una malla. */
  shell: BufferGeometry;
  /** Del índice (lado del pulgar) al meñique. */
  fingers: GloveDigit[];
  thumb: GloveDigit;
  /** Puntos de anclaje en el espacio local del guante. */
  sockets: {
    /** Dentro del puño cerrado: por aquí pasa un tallo agarrado. */
    grip: Vec3;
    /** Dentro del puño, contra el dorso: los tallos del manojo se esconden en la campana. */
    bunch: Vec3;
  };
  triangles: number;
  dispose(): void;
}

// ---------------------------------------------------------------------------
// Torno: anillos elípticos (o superelípticos) a lo largo de un perfil.
// ---------------------------------------------------------------------------

interface Ring {
  y: number;
  rx: number;
  rz: number;
  /** Centro del anillo (desplazamiento en X y Z). */
  cx?: number;
  cz?: number;
  /** Exponente de la sección: 1 = elipse. */
  square?: number;
  color: Color;
}

const spow = (value: number, exponent: number): number => Math.sign(value) * Math.abs(value) ** exponent;

function ringPoint(ring: Ring, angle: number, target: Vector3): Vector3 {
  const n = ring.square ?? 1;
  return target.set(
    (ring.cx ?? 0) + ring.rx * spow(Math.cos(angle), n),
    ring.y,
    (ring.cz ?? 0) - ring.rz * spow(Math.sin(angle), n),
  );
}

/**
 * Superficie de revolución. El perfil va de abajo arriba (o, en general, con
 * el exterior a su derecha): así la cara delantera mira hacia fuera. Un anillo
 * de radio 0 es un polo y cierra en abanico.
 */
function addLathe(builder: GeometryBuilder, m: Matrix4, rings: readonly Ring[], sides: number): void {
  const pa = new Vector3();
  const pb = new Vector3();
  const pc = new Vector3();
  const pd = new Vector3();
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[i];
    const b = rings[i + 1];
    const poleA = a.rx === 0 && a.rz === 0;
    const poleB = b.rx === 0 && b.rz === 0;
    if (poleA && poleB) continue;
    for (let j = 0; j < sides; j++) {
      const t0 = (j / sides) * Math.PI * 2;
      const t1 = ((j + 1) / sides) * Math.PI * 2;
      ringPoint(a, t0, pa);
      ringPoint(a, t1, pb);
      ringPoint(b, t1, pc);
      ringPoint(b, t0, pd);
      if (poleA) builder.triangle(m, pa, pc, pd, a.color, b.color, b.color);
      else if (poleB) builder.triangle(m, pa, pb, pc, a.color, a.color, b.color);
      else builder.quad(m, pa, pb, pc, pd, a.color, a.color, b.color, b.color);
    }
  }
}

function latheTriangles(rings: readonly Ring[], sides: number): number {
  let count = 0;
  for (let i = 0; i < rings.length - 1; i++) {
    const poleA = rings[i].rx === 0 && rings[i].rz === 0;
    const poleB = rings[i + 1].rx === 0 && rings[i + 1].rz === 0;
    if (poleA && poleB) continue;
    count += poleA || poleB ? sides : 2 * sides;
  }
  return count;
}

// ---------------------------------------------------------------------------
// Piezas
// ---------------------------------------------------------------------------

/** Sección de los dedos algo aplastada (dorso-palma): se lee "acolchada". */
const FINGER_DEPTH = 0.9;

/**
 * Cápsula de falange: casquete inferior centrado en la articulación (y = 0),
 * cilindro y casquete superior en y = `length`. La punta (`tip`) es más ancha
 * y algo bulbosa.
 */
function capsuleRings(
  length: number,
  radius: number,
  topRadius: number,
  capRings: number,
  color: Color,
  baseColor: Color,
): Ring[] {
  const rings: Ring[] = [{ y: -radius, rx: 0, rz: 0, color: baseColor }];
  for (let k = 1; k <= capRings; k++) {
    const a = (Math.PI / 2) * (1 - k / capRings);
    const r = radius * Math.cos(a);
    rings.push({ y: -radius * Math.sin(a), rx: r, rz: r * FINGER_DEPTH, color: k === capRings ? color : baseColor });
  }
  for (let k = 0; k < capRings; k++) {
    const a = (Math.PI / 2) * (k / capRings);
    const r = topRadius * Math.cos(a);
    rings.push({ y: length + topRadius * Math.sin(a), rx: r, rz: r * FINGER_DEPTH, color });
  }
  rings.push({ y: length + topRadius, rx: 0, rz: 0, color });
  return rings;
}

function buildSegment(
  length: number,
  radius: number,
  topRadius: number,
  p: GloveParams,
  palette: GlovePalette,
): GloveSegment {
  const builder = new GeometryBuilder();
  const crease = palette.glove.clone().multiplyScalar(p.creaseShade);
  addLathe(
    builder,
    new Matrix4(),
    capsuleRings(length, radius, topRadius, Math.round(p.capRings), palette.glove, crease),
    Math.round(p.fingerSides),
  );
  return { geometry: builder.toGeometry(), length };
}

interface PalmFrame {
  centerY: number;
  halfW: number;
  halfH: number;
  halfT: number;
}

function palmFrame(p: GloveParams): PalmFrame {
  return { centerY: p.palmHeight * 0.5 + 0.004, halfW: p.palmWidth / 2, halfH: p.palmHeight / 2, halfT: p.palmThickness / 2 };
}

/** Ancho de la palma a una altura normalizada `s` (−1 abajo, 1 arriba). */
function palmTaper(p: GloveParams, s: number): number {
  return p.wristRatio + (1 - p.wristRatio) * smoothstep(-0.95, 0.25, s);
}

function palmRings(p: GloveParams, f: PalmFrame, palette: GlovePalette): Ring[] {
  const rings: Ring[] = [];
  const count = Math.max(3, Math.round(p.palmRings));
  const n = p.palmSquare;
  const wristShade = palette.glove.clone().multiplyScalar(p.creaseShade);
  for (let k = 0; k <= count; k++) {
    const phi = -Math.PI / 2 + (Math.PI * k) / count;
    const s = spow(Math.sin(phi), n);
    const c = spow(Math.cos(phi), n);
    const taper = palmTaper(p, s);
    rings.push({
      y: f.centerY + f.halfH * s,
      rx: k === 0 || k === count ? 0 : f.halfW * c * taper,
      rz: k === 0 || k === count ? 0 : f.halfT * c * (0.85 + 0.15 * taper),
      square: n,
      color: s < -0.5 ? wristShade : palette.glove,
    });
  }
  return rings;
}

/**
 * El puño: el perfil empieza en un polo hundido dentro (oscuro), baja por el
 * interior, da la vuelta al borde doblado y sube por fuera hasta meterse en la
 * palma. Con el exterior siempre a la derecha del recorrido.
 */
function cuffRings(p: GloveParams, f: PalmFrame, palette: GlovePalette): Ring[] {
  const rw = f.halfW * p.wristRatio * 0.98;
  const depth = (f.halfT / f.halfW) * 1.05;
  const rc = rw * p.cuffFlare;
  const L = p.cuffLength;
  const rr = p.cuffRoll;
  const bell = tint(palette.glove, palette.cuff, p.cuffBlend);
  const sec = (y: number, r: number, color: Color): Ring => ({ y, rx: r, rz: r * depth, color });
  const rings: Ring[] = [
    { y: -L * 0.3, rx: 0, rz: 0, color: palette.inner },
    sec(-L * 0.3, rw * 0.86, palette.inner),
    sec(-L * 0.75, rw * 0.92 + (rc - rr - rw * 0.92) * 0.45, palette.inner),
    sec(-L, rc - rr, palette.inner),
  ];
  // Borde doblado: tres cuartos de vuelta alrededor de (rc, −L), de dentro
  // (180°) por debajo y por fuera hasta arriba (450°).
  const steps = 5;
  for (let k = 1; k <= steps; k++) {
    const a = Math.PI + (k / steps) * Math.PI * 1.5;
    rings.push(sec(-L + rr * Math.sin(a), rc + rr * Math.cos(a), palette.cuff));
  }
  rings.push(sec(-L * 0.45, rw + (rc - rw) * 0.38, bell));
  rings.push(sec(0, rw, bell));
  rings.push(sec(0.014, rw * 0.9, bell));
  return rings;
}

/** Superficie del dorso de la palma en (x, s): z < 0. */
function backPoint(p: GloveParams, f: PalmFrame, x: number, s: number, lift: number, target: Vector3): Vector3 {
  const n = p.palmSquare;
  // Inversa de la superelipse vertical y horizontal: cos φ y cos θ.
  const cphi = Math.abs(1 - Math.abs(s) ** (2 / n)) ** (n / 2);
  const taper = palmTaper(p, s);
  const rx = f.halfW * cphi * taper;
  const rz = f.halfT * cphi * (0.85 + 0.15 * taper);
  const u = Math.min(0.999, Math.abs(x) / Math.max(rx, 1e-6));
  const sinT = Math.abs(1 - u ** (2 / n)) ** (n / 2);
  return target.set(x, f.centerY + f.halfH * s, -(rz * sinT + lift));
}

/**
 * Costuras del dorso: un lomo fino (dos caras) que sigue la superficie desde
 * los nudillos hacia la muñeca. Cada una apunta a la base de un dedo.
 */
function addSeams(builder: GeometryBuilder, p: GloveParams, f: PalmFrame, fingerX: readonly number[], palette: GlovePalette): void {
  const count = Math.min(Math.round(p.seams), fingerX.length);
  if (count <= 0) return;
  const m = new Matrix4();
  const rows = 3;
  const half = 0.0016;
  const lift = 0.0016;
  // Con menos costuras que dedos, las del centro.
  const skip = Math.floor((fingerX.length - count) / 2);
  const order = fingerX.slice(skip, skip + count);
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  const d = new Vector3();
  for (const fx of order) {
    for (let k = 0; k < rows; k++) {
      const s0 = 0.62 - (k / rows) * 0.62;
      const s1 = 0.62 - ((k + 1) / rows) * 0.62;
      const x0 = fx * (0.62 + 0.38 * (s0 / 0.62));
      const x1 = fx * (0.62 + 0.38 * (s1 / 0.62));
      // Dos caras: izquierda (base → lomo) y derecha (lomo → base), vistas desde −Z.
      backPoint(p, f, x0 - half, s0, 0, a);
      backPoint(p, f, x0, s0, lift, b);
      backPoint(p, f, x1, s1, lift, c);
      backPoint(p, f, x1 - half, s1, 0, d);
      orientedQuad(builder, m, a, b, c, d, palette.seam);
      backPoint(p, f, x0, s0, lift, a);
      backPoint(p, f, x0 + half, s0, 0, b);
      backPoint(p, f, x1 + half, s1, 0, c);
      backPoint(p, f, x1, s1, lift, d);
      orientedQuad(builder, m, a, b, c, d, palette.seam);
    }
  }
}

const OUTWARD_BACK = new Vector3(0, 0, -1);
const e1 = new Vector3();
const e2 = new Vector3();

/** Cuadrilátero cuya cara delantera mira a −Z (el dorso), sea cual sea el orden dado. */
function orientedQuad(builder: GeometryBuilder, m: Matrix4, a: Vector3, b: Vector3, c: Vector3, d: Vector3, color: Color): void {
  e1.subVectors(b, a);
  e2.subVectors(d, a);
  const facing = e1.cross(e2).dot(OUTWARD_BACK);
  if (facing >= 0) builder.quad(m, a, b, c, d, color, color, color, color);
  else builder.quad(m, a, d, c, b, color, color, color, color);
}

// ---------------------------------------------------------------------------
// Guante
// ---------------------------------------------------------------------------

/** Largo relativo de cada dedo, del índice al meñique. */
const FINGER_LENGTHS: Record<3 | 4, readonly number[]> = {
  3: [0.95, 1, 0.86],
  4: [0.93, 1, 0.95, 0.78],
};
/** Reparto del largo entre las 3 falanges. */
const PHALANX_SPLIT = [0.4, 0.32, 0.28] as const;

export function buildGlove(params: GloveParams, palette: GlovePalette, fingerCount: 3 | 4 = journey.glove.fingerCount): GloveModel {
  const p = params;
  const f = palmFrame(p);
  const shellBuilder = new GeometryBuilder();
  const identity = new Matrix4();
  addLathe(shellBuilder, identity, palmRings(p, f, palette), Math.round(p.palmSides));
  addLathe(shellBuilder, identity, cuffRings(p, f, palette), Math.round(p.cuffSides));

  // Nudillos repartidos en el borde superior, desplazados hacia el meñique: el
  // pulgar ocupa el lado −X.
  const lengths = FINGER_LENGTHS[fingerCount];
  const knuckleY = f.centerY + f.halfH * 0.62;
  const spanX = f.halfW * (fingerCount === 3 ? 0.56 : 0.66);
  const fingerX: number[] = [];
  const fingers: GloveDigit[] = [];
  const mid = (fingerCount - 1) / 2;
  for (let i = 0; i < fingerCount; i++) {
    const t = i / (fingerCount - 1);
    const x = -spanX + 2 * spanX * t + f.halfW * 0.06;
    fingerX.push(x);
    const total = p.fingerLength * lengths[i];
    const r = p.fingerRadius * (i === fingerCount - 1 ? 0.94 : 1);
    const segments = PHALANX_SPLIT.map((share, k) => {
      const last = k === PHALANX_SPLIT.length - 1;
      return buildSegment(total * share, r, last ? r * p.tipBulb : r, p, palette);
    });
    fingers.push({
      root: [x, knuckleY - p.knuckleDrop * t ** 1.5, 0],
      fan: ((mid - i) * p.fingerFan * Math.PI) / 180,
      swing: 0,
      segments,
    });
  }
  addSeams(shellBuilder, p, f, fingerX, palette);

  const thumb: GloveDigit = {
    root: [-f.halfW * 0.78, f.centerY - f.halfH * 0.12, f.halfT * 0.3],
    fan: (p.thumbAngle * Math.PI) / 180,
    swing: 0,
    segments: [
      buildSegment(p.thumbLength * 0.52, p.thumbRadius, p.thumbRadius, p, palette),
      buildSegment(p.thumbLength * 0.48, p.thumbRadius, p.thumbRadius * p.tipBulb, p, palette),
    ],
  };

  const shell = shellBuilder.toGeometry();
  const all = [shell, ...fingers.flatMap((d) => d.segments.map((s) => s.geometry)), ...thumb.segments.map((s) => s.geometry)];
  const rw = f.halfW * p.wristRatio;
  return {
    shell,
    fingers,
    thumb,
    sockets: {
      grip: [f.halfW * 0.05, knuckleY + p.fingerLength * 0.12, f.halfT + p.fingerRadius * 0.9],
      bunch: [rw * 0.1, -p.cuffLength * 0.35, -rw * (f.halfT / f.halfW) * 0.45],
    },
    triangles: all.reduce((sum, g) => sum + triangleCount(g), 0),
    dispose: () => all.forEach((g) => g.dispose()),
  };
}

/** Triángulos sin construir (para razonar el presupuesto). */
export function gloveTriangles(p: GloveParams, fingerCount: 3 | 4 = journey.glove.fingerCount): number {
  const f = palmFrame(p);
  const palette = glovePalette();
  const segment = latheTriangles(capsuleRings(1, 1, 1, Math.round(p.capRings), palette.glove, palette.glove), Math.round(p.fingerSides));
  const seams = Math.min(Math.round(p.seams), fingerCount) * 3 * 4;
  return (
    latheTriangles(palmRings(p, f, palette), Math.round(p.palmSides)) +
    latheTriangles(cuffRings(p, f, palette), Math.round(p.cuffSides)) +
    segment * (fingerCount * 3 + 2) +
    seams
  );
}

// ---------------------------------------------------------------------------
// Material
// ---------------------------------------------------------------------------

/** Mate como las flores (ART_DIRECTION §2), sin `DoubleSide`: el guante es cerrado. */
export const GLOVE_MATERIAL_PARAMS = {
  vertexColors: true,
  flatShading: true,
  roughness: 0.9,
  metalness: 0,
} as const;

/** `color × lift` de autoiluminación (ver `WorldPatchOptions.lift`). Afinado en `/lab`. */
export const GLOVE_LIFT = 0.35;

/** Material del guante con su `lift` propio, para poder afinarlo en caliente (lab). */
export interface GloveMaterialHandle {
  material: MeshStandardMaterial;
  lift: IUniform<number>;
}

export function createGloveMaterial(shading: WorldShading, lift = GLOVE_LIFT): GloveMaterialHandle {
  const uniform: IUniform<number> = { value: lift };
  return { material: createWorldMaterial(shading, GLOVE_MATERIAL_PARAMS, { lift: uniform }), lift: uniform };
}

export function setGloveLift(handle: GloveMaterialHandle, lift: number): void {
  handle.lift.value = lift;
}
