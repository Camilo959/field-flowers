import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import type { Vec3 } from "@/types/journey";

/**
 * Pose del guante (H6). Datos puros: el componente los aplica a la jerarquía de
 * grupos y GSAP solo anima los pesos que los mezclan.
 *
 * Todo en el espacio de la cámara: +X derecha, +Y arriba, +Z hacia quien mira.
 *
 * - `fingers`: hacia dónde apuntan los dedos estirados (el +Y del guante).
 * - `palm`: hacia dónde mira la palma (el +Z del guante). Se ortogonaliza con
 *   `fingers`; el pulgar queda en el −X resultante.
 * - `twist`: giro extra pequeño (rad, XYZ local) para vaivenes y ajustes.
 * - `curl` por dedo, del índice al meñique (0 = estirado, 1 = puño), repartido
 *   entre las 3 falanges con `CURL_MAX_DEG`.
 *
 * Se piensa en direcciones y no en ángulos de Euler: "palma arriba, dedos a la
 * izquierda" se escribe tal cual y se mezcla sin saltos.
 */
export interface GlovePose {
  curl: [number, number, number, number];
  /** Multiplicador del abanico de la receta. */
  spread: number;
  thumbCurl: number;
  /** 0 = pulgar abierto al lado, 1 = cruzado delante de la palma. */
  thumbOpp: number;
  fingers: Vec3;
  palm: Vec3;
  twist: Vec3;
  offset: Vec3;
}

/** Grados máximos por falange con `curl` = 1 (proximal, media, distal). */
export const CURL_MAX_DEG = [78, 92, 64] as const;
export const THUMB_CURL_MAX_DEG = [30, 58] as const;
/** Giro del pulgar hacia la palma con `thumbOpp` = 1. */
export const THUMB_OPP_MAX_DEG = 62;

export type GlovePoseName = "float" | "beckon" | "open" | "shake" | "grip" | "catch" | "hold" | "offer";

interface PoseSpec {
  curl: number | [number, number, number, number];
  spread: number;
  thumbCurl: number;
  thumbOpp: number;
  fingers: Vec3;
  palm: Vec3;
  offset: Vec3;
}

const pose = (spec: PoseSpec): GlovePose => ({
  curl: typeof spec.curl === "number" ? [spec.curl, spec.curl, spec.curl, spec.curl] : spec.curl,
  spread: spec.spread,
  thumbCurl: spec.thumbCurl,
  thumbOpp: spec.thumbOpp,
  fingers: spec.fingers,
  palm: spec.palm,
  twist: [0, 0, 0],
  offset: spec.offset,
});

/**
 * Poses con nombre, afinadas en `/lab` (vista "guante"). `float` queda detrás
 * del botón de la intro: a 1.1 m y 0.11 m por debajo, con fov 55, cae al ~59.6 % del alto.
 */
export const GLOVE_POSES: Record<GlovePoseName, GlovePose> = {
  // Intro: la mano en alto, palma hacia ti y algo inclinada hacia ti: "¿me das la mano?".
  float: pose({
    curl: [0.12, 0.16, 0.22, 0.28],
    spread: 1,
    thumbCurl: 0.08,
    thumbOpp: 0.1,
    fingers: [-0.14, 0.9, 0.4],
    palm: [0.04, -0.4, 0.92],
    offset: [0, -0.11, -1.1],
  }),
  // Hover/foco: se inclina hacia ti y los dedos llaman.
  beckon: pose({
    curl: [0.3, 0.36, 0.42, 0.48],
    spread: 1.15,
    thumbCurl: 0.16,
    thumbOpp: 0.12,
    fingers: [-0.1, 0.78, 0.62],
    palm: [0.02, -0.62, 0.78],
    offset: [0, -0.095, -1.02],
  }),
  // Abierta para tomarte: como un apretón de manos, pulgar arriba, dedos hacia
  // tu mano (abajo a la izquierda, hacia ti).
  open: pose({
    curl: 0.1,
    spread: 1.25,
    thumbCurl: 0.0,
    thumbOpp: 0.0,
    fingers: [-0.45, -0.25, 0.86],
    palm: [-0.85, 0.2, -0.45],
    offset: [0.13, -0.22, -0.8],
  }),
  // Te toma la mano: el apretón. Los dedos se cierran a medias, dejando el
  // hueco de una mano que no se ve; cerrados del todo se leía "me gusta".
  shake: pose({
    curl: [0.42, 0.46, 0.5, 0.54],
    spread: 0.85,
    thumbCurl: 0.2,
    thumbOpp: 0.35,
    fingers: [-0.45, -0.25, 0.86],
    palm: [-0.85, 0.2, -0.45],
    offset: [0.13, -0.22, -0.8],
  }),
  // Te lleva de la mano: va un poco por delante, con el puño hacia delante
  // (tira), el dorso con sus costuras hacia ti y los dedos que se doblan hacia
  // abajo a la izquierda, rodeando una mano que viene del borde inferior.
  grip: pose({
    curl: [0.62, 0.66, 0.7, 0.74],
    spread: 0.7,
    thumbCurl: 0.4,
    thumbOpp: 0.5,
    fingers: [-0.35, -0.55, 0.75],
    palm: [-0.4, -0.6, -0.7],
    offset: [0.25, -0.24, -0.8],
  }),
  // Atrapa: abierta en vertical, dorso hacia ti, palma hacia la flor que llega
  // de delante, dedos hacia el centro y pulgar arriba. Al cerrarse, el tallo
  // queda vertical dentro del puño.
  catch: pose({
    curl: 0.12,
    spread: 1.35,
    thumbCurl: -0.1,
    thumbOpp: -0.15,
    fingers: [-0.92, 0.12, 0.36],
    palm: [-0.36, 0.0, -0.93],
    offset: [0.2, -0.17, -0.8],
  }),
  // Con la flor agarrada por el tallo, que sale vertical por encima del pulgar.
  hold: pose({
    curl: [0.74, 0.76, 0.78, 0.8],
    spread: 0.7,
    thumbCurl: 0.55,
    thumbOpp: 0.6,
    fingers: [-0.92, 0.12, 0.36],
    palm: [-0.36, 0.0, -0.93],
    offset: [0.2, -0.17, -0.8],
  }),
  // Entrega: puño con el ramo vertical, pulgar arriba, dorso hacia ti. Al
  // centro y cerca (H7): la cúpula del ramo queda en el centro de la imagen y
  // el tercio de arriba, libre para el mensaje en el cielo.
  offer: pose({
    curl: [0.72, 0.74, 0.76, 0.78],
    spread: 0.7,
    thumbCurl: 0.55,
    thumbOpp: 0.6,
    fingers: [-0.72, 0.0, 0.7],
    palm: [-0.7, 0.0, -0.72],
    offset: [0.07, -0.205, -0.7],
  }),
};

export function createPose(source: GlovePose = GLOVE_POSES.float): GlovePose {
  return {
    curl: [...source.curl],
    spread: source.spread,
    thumbCurl: source.thumbCurl,
    thumbOpp: source.thumbOpp,
    fingers: [...source.fingers],
    palm: [...source.palm],
    twist: [...source.twist],
    offset: [...source.offset],
  };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function mixVec(a: Vec3, b: Vec3, t: number, out: Vec3): void {
  out[0] = mix(a[0], b[0], t);
  out[1] = mix(a[1], b[1], t);
  out[2] = mix(a[2], b[2], t);
}

/** Mezcla solo los dedos (curl, abanico y pulgar), sin mover la muñeca. */
export function blendFingers(a: GlovePose, b: GlovePose, t: number, out: GlovePose): GlovePose {
  for (let i = 0; i < 4; i++) out.curl[i] = mix(a.curl[i], b.curl[i], t);
  out.spread = mix(a.spread, b.spread, t);
  out.thumbCurl = mix(a.thumbCurl, b.thumbCurl, t);
  out.thumbOpp = mix(a.thumbOpp, b.thumbOpp, t);
  return out;
}

/** Mezcla solo la colocación (orientación y hueco), sin tocar los dedos. */
export function blendPlacement(a: GlovePose, b: GlovePose, t: number, out: GlovePose): GlovePose {
  mixVec(a.fingers, b.fingers, t, out.fingers);
  mixVec(a.palm, b.palm, t, out.palm);
  mixVec(a.twist, b.twist, t, out.twist);
  mixVec(a.offset, b.offset, t, out.offset);
  return out;
}

/** `out = a → b` en `t`. `out` puede ser `a`. Sin asignaciones nuevas. */
export function blendPose(a: GlovePose, b: GlovePose, t: number, out: GlovePose): GlovePose {
  blendFingers(a, b, t, out);
  return blendPlacement(a, b, t, out);
}

export function copyPose(target: GlovePose, source: GlovePose): GlovePose {
  return blendPose(source, source, 0, target);
}

const fy = new Vector3();
const fz = new Vector3();
const fx = new Vector3();
const basis = new Matrix4();
const twistEuler = new Euler();
const twistQuat = new Quaternion();

/** Orientación del guante respecto a la cámara: base de `fingers` y `palm`, más `twist`. */
export function poseQuaternion(pose: GlovePose, out: Quaternion): Quaternion {
  fy.fromArray(pose.fingers).normalize();
  fz.fromArray(pose.palm);
  fz.addScaledVector(fy, -fz.dot(fy));
  if (fz.lengthSq() < 1e-6) fz.set(0, 0, 1).addScaledVector(fy, -fy.z);
  fz.normalize();
  fx.crossVectors(fy, fz);
  out.setFromRotationMatrix(basis.makeBasis(fx, fy, fz));
  twistQuat.setFromEuler(twistEuler.set(pose.twist[0], pose.twist[1], pose.twist[2], "XYZ"));
  return out.multiply(twistQuat);
}

export function isGlovePoseName(value: unknown): value is GlovePoseName {
  return typeof value === "string" && value in GLOVE_POSES;
}

/**
 * Encuadre en vertical (H9, D-078). Las poses se afinaron en apaisado (16:10):
 * con el fov vertical fijo, en un móvil vertical el ancho visible cae a menos
 * de un tercio y el ramo llenaba la pantalla. Por debajo de `aspect` 1:
 * - `depth` (≥ 1) multiplica todo el offset: la mano se aleja por su propia
 *   línea de visión, así que queda a la misma altura en pantalla y se ve más
 *   pequeña;
 * - `x` (≤ 1) acerca al centro el desplazamiento lateral, para que la mano de
 *   `walking` (abajo a la derecha) no se salga del cuadro.
 * En apaisado devuelve `{ depth: 1, x: 1 }`: nada cambia.
 */
export const PORTRAIT_FRAMING = {
  /** Exponente sobre 1/aspect: a 390 × 844 (0.46) da × 1.42. */
  depthPower: 0.45,
  maxDepth: 1.6,
  /** El lateral sigue al aspecto a partir de aquí hacia abajo. */
  xAspect: 0.9,
} as const;

export interface Framing {
  depth: number;
  x: number;
}

export function portraitFraming(aspect: number, out: Framing = { depth: 1, x: 1 }): Framing {
  const a = Math.max(0.2, aspect);
  out.depth = a >= 1 ? 1 : Math.min(PORTRAIT_FRAMING.maxDepth, Math.pow(1 / a, PORTRAIT_FRAMING.depthPower));
  out.x = Math.min(1, a / PORTRAIT_FRAMING.xAspect);
  return out;
}
