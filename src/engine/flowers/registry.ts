import { Color, type BufferGeometry } from "three";
import { artFlowers } from "@/content/journey.config";
import type { FlowerType } from "@/types/journey";
import { daisyRecipe, type DaisyParams } from "./daisy";
import { sunflowerRecipe, type SunflowerParams } from "./sunflower";
import { tulipRecipe, type TulipParams } from "./tulip";
import type { FlowerDetail, FlowerPalette, FlowerRecipe, RecipeParams } from "./types";

/*
 * Costura entre `FlowerType` y las recetas. Flor nueva: ampliar `FlowerType`,
 * escribir su receta en `engine/flowers/`, añadirla a `FlowerParamsMap`,
 * `FLOWER_RECIPES`, `FLOWER_TOKENS` y `FLOWER_TYPES`. El tipo mapeado no
 * compila si falta alguna. El recorrido no se toca.
 */

export const FLOWER_TYPES = [
  "sunflower",
  "daisy",
  "tulip",
] as const satisfies readonly FlowerType[];

export interface FlowerParamsMap {
  sunflower: SunflowerParams;
  daisy: DaisyParams;
  tulip: TulipParams;
}

export const FLOWER_RECIPES: { readonly [K in FlowerType]: FlowerRecipe<FlowerParamsMap[K]> } = {
  sunflower: sunflowerRecipe,
  daisy: daisyRecipe,
  tulip: tulipRecipe,
};

/**
 * Tokens de `artFlowers` por flor. El tulipán no tiene centro propio: usa
 * `daisyCenter` solo como tinte cálido de la base de la copa (D-032).
 */
const FLOWER_TOKENS: Record<FlowerType, { petal: string; center: string }> = {
  sunflower: { petal: artFlowers.sunflower, center: artFlowers.sunflowerCenter },
  daisy: { petal: artFlowers.daisy, center: artFlowers.daisyCenter },
  tulip: { petal: artFlowers.tulip, center: artFlowers.daisyCenter },
};

export function flowerPalette(type: FlowerType): FlowerPalette {
  const tokens = FLOWER_TOKENS[type];
  return {
    petal: new Color(tokens.petal),
    center: new Color(tokens.center),
    stem: new Color(artFlowers.stem),
    leaf: new Color(artFlowers.leaf),
  };
}

/** Valores sueltos (p. ej. de Leva) sobre los `defaults`; ignora claves ajenas. */
function mergeParams<P extends RecipeParams>(defaults: P, overrides?: Readonly<Record<string, number>>): P {
  if (!overrides) return defaults;
  const merged: P = { ...defaults };
  for (const key of Object.keys(defaults) as (keyof P & string)[]) {
    const value = overrides[key];
    if (typeof value === "number" && Number.isFinite(value)) merged[key] = value as P[typeof key];
  }
  return merged;
}

/** Construye una flor. El llamador es dueño de la geometría: `dispose()` al terminar. */
export function buildFlower<T extends FlowerType>(
  type: T,
  detail: FlowerDetail,
  overrides?: Readonly<Record<string, number>>,
): BufferGeometry {
  const recipe: FlowerRecipe<FlowerParamsMap[T]> = FLOWER_RECIPES[type];
  return recipe.build(mergeParams(recipe.defaults[detail], overrides), flowerPalette(type));
}

/**
 * Volumen de bloque por flor para el blockout del recorrido (cubos de
 * `Field.tsx`). H4 lo elimina al instanciar las recetas (D-035).
 */
export const FLOWER_BLOCKOUT: Record<FlowerType, { height: number; width: number }> = {
  sunflower: { height: 1.8, width: 0.4 },
  daisy: { height: 0.45, width: 0.3 },
  tulip: { height: 0.7, width: 0.25 },
};

export function isKnownFlower(candidate: string): candidate is FlowerType {
  return (FLOWER_TYPES as readonly string[]).includes(candidate);
}
