import { Matrix4, Vector3, type BufferGeometry, type Color } from "three";
import type { FlowerType } from "@/types/journey";
import { GeometryBuilder, triangleCount } from "./builder";
import { tint } from "./parts";
import { flowerPalette } from "./registry";
import type { FlowerPalette } from "./types";

/**
 * Flor plana (Pulido 2): la versión lejana de cada flor de campo. Una tarjeta
 * de 4 triángulos con colores por vértice, sin texturas, en el plano XY mirando
 * a +Z y centrada en x = 0, para que el shader la gire hacia la cámara sobre su
 * eje Y sin moverla (`FF_BILLBOARD`, `wind.ts`). Misma altura y tamaño de cabeza
 * que la receta de campo: cuando la flor 3D encoge, la tarjeta ya está en su sitio.
 *
 * Flor nueva: añadir su entrada a `FLAT_RECIPES` (el tipo mapeado no compila sin ella).
 */

/** Triángulos por tarjeta (docs/PERFORMANCE.md). */
export const FLAT_TRIANGLE_BUDGET = 4;

/**
 * Distancias (m, en el suelo, de la raíz a la cámara) del cambio de nivel de
 * detalle. En `[start, mid]` la tarjeta crece dentro de la flor 3D; en
 * `[mid, end]` la 3D encoge y deja la tarjeta. `mid` es el punto medio.
 */
export interface FlatLod {
  start: number;
  end: number;
}

interface FlatRecipe {
  lod: FlatLod;
  /** Cabeza que el shader gira al azar por instancia (centro `y`, radio): ver `FF_HEAD_ROLL`. */
  headRoll?: { y: number; radius: number };
  build(builder: GeometryBuilder, palette: FlowerPalette): void;
}

const IDENTITY = new Matrix4();
const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);

/**
 * Estrella de 6 puntas (2 triángulos): de lejos, una cabeza redonda. `squash`
 * aplasta en Y; `back` es el color del triángulo de atrás (dos tonos: pétalos en
 * capas, no una estrella plana).
 */
function hexagram(
  builder: GeometryBuilder,
  cx: number,
  cy: number,
  z: number,
  radius: number,
  squash: number,
  color: Color,
  back: Color = color,
): void {
  for (const start of [Math.PI / 2, -Math.PI / 2]) {
    const tone = start > 0 ? back : color;
    const front = start > 0 ? z - 0.002 : z;
    const p = [0, 1, 2].map((k) => {
      const a = start + (k * Math.PI * 2) / 3;
      return v(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius * squash, front);
    });
    builder.triangle(IDENTITY, p[0], p[1], p[2], tone, tone, tone);
  }
}

/** Triángulo centrado (de punta arriba), para el centro de la flor. */
function center(builder: GeometryBuilder, cx: number, cy: number, z: number, radius: number, squash: number, color: Color): void {
  const p = [0, 1, 2].map((k) => {
    const a = -Math.PI / 2 + (k * Math.PI * 2) / 3;
    return v(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius * squash, z);
  });
  builder.triangle(IDENTITY, p[0], p[1], p[2], color, color, color);
}

function stem(builder: GeometryBuilder, top: number, halfWidth: number, palette: FlowerPalette): void {
  const root = tint(palette.stem, palette.stem, 0, 0.7);
  builder.triangle(IDENTITY, v(-halfWidth, 0), v(halfWidth, 0), v(0, top), root, root, palette.stem);
}

/** Medidas sacadas de los `defaults.field` de cada receta (altura, radio de cabeza). */
export const FLAT_RECIPES: { readonly [K in FlowerType]: FlatRecipe } = {
  sunflower: {
    lod: { start: 24, end: 30 },
    headRoll: { y: 1.5, radius: 0.23 },
    build(builder, palette) {
      const h = 1.5;
      stem(builder, h, 0.04, palette);
      hexagram(builder, 0, h, 0.01, 0.2, 1, palette.petal, tint(palette.petal, palette.center, 0.22));
      center(builder, 0, h, 0.02, 0.09, 1, palette.center);
    },
  },
  daisy: {
    // Cabeza mirando arriba (`headTilt` −50°): desde los ojos se ve como una elipse.
    lod: { start: 12, end: 16 },
    build(builder, palette) {
      const h = 0.35;
      stem(builder, h, 0.016, palette);
      hexagram(builder, 0, h, 0.004, 0.08, 0.5, palette.petal);
      center(builder, 0, h + 0.004, 0.008, 0.04, 0.55, palette.center);
    },
  },
  tulip: {
    lod: { start: 13, end: 17 },
    build(builder, palette) {
      const h = 0.5;
      const cup = 0.13;
      stem(builder, h - cup * 0.5, 0.016, palette);
      // Hoja larga a un lado.
      builder.triangle(IDENTITY, v(-0.01, 0.02), v(0.03, 0.02), v(0.09, 0.27), palette.stem, palette.stem, palette.leaf);
      // Copa: base con el tinte cálido (D-039), boca más ancha.
      const base = tint(palette.petal, palette.center, 0.11);
      builder.quad(IDENTITY, v(-0.028, h - cup), v(0.028, h - cup), v(0.052, h), v(-0.052, h), base, base, palette.petal, palette.petal);
    },
  },
};

/** Construye la tarjeta de un tipo. El llamador es dueño de la geometría: `dispose()` al terminar. */
export function buildFlat(type: FlowerType): BufferGeometry {
  const builder = new GeometryBuilder();
  FLAT_RECIPES[type].build(builder, flowerPalette(type));
  const geometry = builder.toGeometry();
  if (process.env.NODE_ENV !== "production" && triangleCount(geometry) > FLAT_TRIANGLE_BUDGET) {
    throw new Error(`flat ${type}: ${triangleCount(geometry)} triángulos > ${FLAT_TRIANGLE_BUDGET}`);
  }
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
