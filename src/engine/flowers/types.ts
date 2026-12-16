import type { BufferGeometry, Color } from "three";

/** `field`: instanciada en los campos (H4). `hero`: flor del ramo (H7). */
export type FlowerDetail = "field" | "hero";

export const FLOWER_DETAILS = ["field", "hero"] as const satisfies readonly FlowerDetail[];

/** Colores de una flor. Salen de `artFlowers`; la receta solo los mezcla. */
export interface FlowerPalette {
  petal: Color;
  center: Color;
  stem: Color;
  leaf: Color;
}

/** Rango de un parámetro para el `/lab`. Etiqueta en español. */
export interface ParamRange {
  min: number;
  max: number;
  step: number;
  label: string;
}

/**
 * Parámetros de una receta: todos numéricos (conteos, metros, grados, semilla).
 * Se declaran con `type`, no con `interface`, para que cumplan este índice.
 */
export type RecipeParams = Record<string, number>;

/**
 * Receta procedural. Convención (H4 cuenta con ella): origen en la base del
 * tallo (y = 0), +Y arriba, la cara de la flor mira a +Z.
 */
export interface FlowerRecipe<P extends RecipeParams> {
  label: string;
  defaults: Readonly<Record<FlowerDetail, P>>;
  ranges: { readonly [K in keyof P]: ParamRange };
  /** Triángulos máximos por variante (docs/PERFORMANCE.md). */
  budget: Readonly<Record<FlowerDetail, number>>;
  /** Devuelve UNA geometría no indexada con `position`, `normal` y `color`. */
  build(params: P, palette: FlowerPalette): BufferGeometry;
}
