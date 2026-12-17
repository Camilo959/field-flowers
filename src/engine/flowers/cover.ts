import { Matrix4, Vector3, type BufferGeometry } from "three";
import { mulberry32 } from "@/engine/prng";
import type { FlowerType } from "@/types/journey";
import { GeometryBuilder, triangleCount } from "./builder";
import { deg, tint } from "./parts";
import { flowerPalette } from "./registry";

/**
 * Mata de relleno (H5, D-052): lo que llena el suelo entre las flores del campo.
 * Barata a propósito: 3 briznas (1 triángulo cada una), un tallito y una
 * florecilla de 5 triángulos con el pétalo y el centro de la flor del capítulo.
 * Sin sombra propia: se instancia por miles en los mismos chunks del campo.
 *
 * Convención de las recetas: origen en el suelo, +Y arriba.
 */

/** Triángulos por mata (docs/PERFORMANCE.md). */
export const COVER_TRIANGLE_BUDGET = 10;

const BLADES = 3;
/** Semilla fija: todas las matas comparten forma; la variación va por instancia. */
const SHAPE_SEED = 0x5eed;
const BLOSSOM_HEIGHT_M = 0.21;
const BLOSSOM_RADIUS_M = 0.05;
const BLOSSOM_SIDES = 5;
const BLOSSOM_TILT_DEG = 50;

/** Construye una mata. El llamador es dueño de la geometría: `dispose()` al terminar. */
export function buildCover(type: FlowerType): BufferGeometry {
  const palette = flowerPalette(type);
  const random = mulberry32(SHAPE_SEED);
  const builder = new GeometryBuilder();
  const identity = new Matrix4();

  // Briznas: raíz oscura (oclusión falsa) y punta clara con un toque del pétalo.
  const root = tint(palette.stem, palette.stem, 0, 0.7);
  const tip = tint(palette.leaf, palette.petal, 0.12, 1.3);
  for (let k = 0; k < BLADES; k++) {
    const angle = (k / BLADES) * Math.PI * 2 + random() * 0.8;
    const height = 0.24 + random() * 0.1;
    const lean = 0.06 + random() * 0.05;
    const dir = new Vector3(Math.cos(angle), 0, Math.sin(angle));
    const across = new Vector3(-dir.z, 0, dir.x).multiplyScalar(0.022);
    const base = dir.clone().multiplyScalar(0.03);
    builder.triangle(
      identity,
      base.clone().sub(across),
      base.clone().add(across),
      base.clone().addScaledVector(dir, lean).setY(height),
      root,
      root,
      tip,
    );
  }

  // Tallito hasta la florecilla.
  const head = new Vector3(0.012, BLOSSOM_HEIGHT_M, 0.01);
  builder.triangle(
    identity,
    new Vector3(-0.007, 0, 0),
    new Vector3(0.007, 0, 0),
    head,
    root,
    root,
    palette.stem,
  );

  // Florecilla: pentágono inclinado hacia +Z, centro del color del centro de la flor.
  const m = new Matrix4().makeRotationX(-deg(90 - BLOSSOM_TILT_DEG)).setPosition(head);
  const center = new Vector3(0, 0, 0.004);
  for (let k = 0; k < BLOSSOM_SIDES; k++) {
    const a0 = (k / BLOSSOM_SIDES) * Math.PI * 2;
    const a1 = ((k + 1) / BLOSSOM_SIDES) * Math.PI * 2;
    builder.triangle(
      m,
      center,
      new Vector3(Math.cos(a0) * BLOSSOM_RADIUS_M, Math.sin(a0) * BLOSSOM_RADIUS_M, 0),
      new Vector3(Math.cos(a1) * BLOSSOM_RADIUS_M, Math.sin(a1) * BLOSSOM_RADIUS_M, 0),
      palette.center,
      palette.petal,
      palette.petal,
    );
  }

  const geometry = builder.toGeometry();
  if (process.env.NODE_ENV !== "production" && triangleCount(geometry) > COVER_TRIANGLE_BUDGET) {
    throw new Error(`cover: ${triangleCount(geometry)} triángulos > ${COVER_TRIANGLE_BUDGET}`);
  }
  return geometry;
}
