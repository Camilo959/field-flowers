import type { FlowerType } from "@/types/journey";

export const FLOWER_TYPES = [
  "sunflower",
  "daisy",
  "tulip",
] as const satisfies readonly FlowerType[];

export function isKnownFlower(candidate: string): candidate is FlowerType {
  return (FLOWER_TYPES as readonly string[]).includes(candidate);
}
