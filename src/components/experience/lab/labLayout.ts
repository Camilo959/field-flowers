import type { FlowerDetail } from "@/engine/flowers/types";
import type { FlowerType, Vec3 } from "@/types/journey";

/** Escena del `/lab`: dónde va cada flor y desde dónde se mira. Solo datos. */

export type LabView = "overview" | "sunflower" | "daisy" | "tulip" | "patch" | "hand";
export type LabBackground = "chapter" | "neutral";

export const LAB_VIEW_OPTIONS: Record<string, LabView> = {
  conjunto: "overview",
  girasol: "sunflower",
  margarita: "daisy",
  tulipán: "tulip",
  "parcela a 10 m": "patch",
  guante: "hand",
};

export function isLabView(value: unknown): value is LabView {
  return typeof value === "string" && (Object.values(LAB_VIEW_OPTIONS) as string[]).includes(value);
}

export const LAB_BACKGROUND_OPTIONS: Record<string, LabBackground> = {
  "capítulo 1": "chapter",
  neutro: "neutral",
};

export function isLabBackground(value: unknown): value is LabBackground {
  return value === "chapter" || value === "neutral";
}

export interface LabSlot {
  type: FlowerType;
  detail: FlowerDetail;
  position: Vec3;
}

/** Parejas campo | héroe, a escala real, en el orden del recorrido. */
export const LAB_SLOTS: readonly LabSlot[] = [
  { type: "sunflower", detail: "field", position: [-2.75, 0, 0] },
  { type: "sunflower", detail: "hero", position: [-1.75, 0, 0] },
  { type: "daisy", detail: "field", position: [-0.28, 0, 0.3] },
  { type: "daisy", detail: "hero", position: [0.28, 0, 0.3] },
  { type: "tulip", detail: "field", position: [1.5, 0, 0.2] },
  { type: "tulip", detail: "hero", position: [2.15, 0, 0.2] },
];

export const LAB_CAMERAS: Record<LabView, { position: Vec3; target: Vec3 }> = {
  overview: { position: [-0.3, 1.3, 4.4], target: [-0.3, 0.72, 0] },
  sunflower: { position: [-2.25, 1.5, 1.6], target: [-2.25, 1.3, 0] },
  daisy: { position: [0, 0.74, 0.98], target: [0, 0.3, 0.3] },
  tulip: { position: [1.82, 0.64, 1.2], target: [1.82, 0.4, 0.2] },
  patch: { position: [0, 1.6, -20], target: [0, 0.7, -30] },
  // El ojo del recorrido (H6): misma altura, mirada 7 m por delante y algo baja.
  hand: { position: [0, 1.6, 9], target: [0, 1.36, 2] },
};

/**
 * Cámara virtual del guante en el lab: la del recorrido en la intro. Las poses
 * están en el espacio de la cámara, así que con la vista "guante" el encuadre
 * es el mismo que en `/`, sol de frente incluido.
 */
export const LAB_HAND_EYE = LAB_CAMERAS.hand;

/** Parcelas de prueba a 10 m de la cámara de `patch` (regla 9, refs. 3–5). */
export const LAB_PATCHES: Record<FlowerType, { center: [number, number]; radius: number; count: number }> = {
  sunflower: { center: [-4.6, -30], radius: 1.9, count: 24 },
  daisy: { center: [0, -30], radius: 1.7, count: 48 },
  tulip: { center: [4.6, -30], radius: 1.7, count: 36 },
};

/** Ruido de escala por instancia (ART_PROPOSAL regla 10: ±18 %). */
export const LAB_SCALE_JITTER = 0.18;
