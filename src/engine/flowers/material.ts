import { DoubleSide, type MeshStandardMaterialParameters } from "three";

/**
 * Material de todas las flores: colores por vértice, `flatShading` y mate
 * (ART_DIRECTION §2). `DoubleSide` porque los pétalos y las hojas de campo son
 * de una sola cara (D-029); con `flatShading` la normal sale de las derivadas y
 * siempre mira a la cámara, así que el reverso se ilumina bien. Los campos
 * parten de aquí y añaden el viento con `onBeforeCompile` (`wind.ts`, D-042).
 */
export const FLOWER_MATERIAL_PARAMS = {
  vertexColors: true,
  flatShading: true,
  roughness: 0.86,
  metalness: 0,
  side: DoubleSide,
} as const satisfies MeshStandardMaterialParameters;
