import type { FlowerType } from "@/types/journey";

export const FLOWER_TYPES = [
  "sunflower",
  "daisy",
  "tulip",
] as const satisfies readonly FlowerType[];

/**
 * Volumen de bloque por flor para el blockout (H1–H2: cubos). Alto y ancho en
 * metros. H3 lo sustituye por las recetas procedurales.
 */
export const FLOWER_BLOCKOUT: Record<FlowerType, { height: number; width: number }> = {
  sunflower: { height: 1.8, width: 0.4 },
  daisy: { height: 0.45, width: 0.3 },
  tulip: { height: 0.7, width: 0.25 },
};

export function isKnownFlower(candidate: string): candidate is FlowerType {
  return (FLOWER_TYPES as readonly string[]).includes(candidate);
}
