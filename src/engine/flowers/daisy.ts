import { Vector3 } from "three";
import { mulberry32 } from "@/engine/prng";
import { GeometryBuilder } from "./builder";
import {
  addBlade,
  addDisc,
  addStem,
  compose,
  deg,
  orientBlade,
  rotateX,
  rotateZ,
  stemFrame,
  tint,
  translate,
  type StemShape,
} from "./parts";
import type { FlowerPalette, FlowerRecipe } from "./types";

/** Máximo acercamiento de la punta de un pétalo al color del centro. */
const PETAL_WARM_JITTER = 0.05;

/**
 * Margarita blanca (D-038; forma de la ref. 1): pétalos anchos de punta redonda
 * en un anillo algo ahuecado, cúpula amarilla ancha, tallo corto y dos hojas
 * plegadas por el nervio. La cara mira arriba en diagonal para que se lea desde
 * 1,6 m.
 */
export type DaisyParams = {
  height: number;
  stemRadius: number;
  stemSides: number;
  stemSegments: number;
  stemBend: number;
  headTilt: number;
  discRadius: number;
  discSegments: number;
  discRings: number;
  discDome: number;
  backRings: number;
  petalCount: number;
  /** Radio (fracción del disco) donde nace el pétalo: su base afilada queda tapada. */
  petalInset: number;
  petalLength: number;
  petalWidth: number;
  petalRows: number;
  petalCols: number;
  petalCup: number;
  petalLift: number;
  petalCurl: number;
  petalThickness: number;
  leafLength: number;
  leafWidth: number;
  leafRows: number;
  leafCols: number;
  jitter: number;
  seed: number;
};

function build(p: DaisyParams, palette: FlowerPalette) {
  const random = mulberry32(p.seed);
  const jitter = (amount: number) => (random() - 0.5) * 2 * amount * p.jitter;
  const builder = new GeometryBuilder();
  const identity = compose();

  const stem: StemShape = {
    height: p.height,
    radius: p.stemRadius,
    topRadius: p.stemRadius * 0.85,
    sides: p.stemSides,
    segments: p.stemSegments,
    bendX: 0,
    bendZ: p.stemBend,
  };
  const tip = addStem(builder, identity, stem, {
    base: tint(palette.stem, palette.stem, 0, 0.8),
    top: palette.stem,
  });

  // Inclinación negativa: la cara se levanta hacia el cielo.
  const tilt = deg(p.headTilt);
  const backDepth = p.discRadius * 0.45;
  const face = new Vector3(0, -Math.sin(tilt), Math.cos(tilt));
  const center = tip.position.clone().addScaledVector(face, backDepth * 0.8);
  const head = compose(translate(center.x, center.y, center.z), rotateX(tilt));

  addDisc(
    builder,
    head,
    {
      radius: p.discRadius,
      segments: p.discSegments,
      rings: p.discRings,
      dome: p.discDome,
      plateau: p.discRadius * 0.12,
      bevel: 0.3,
      backDepth,
      backRings: p.backRings,
      backFlare: 1,
      twist: p.discRings > 2 ? 0.5 : 0,
    },
    {
      inner: tint(palette.center, palette.petal, 0.15, 1.08),
      outer: palette.center,
      rim: tint(palette.center, palette.center, 0, 0.82),
      back: tint(palette.stem, palette.leaf, 0.5),
      backTip: tint(palette.stem, palette.stem, 0, 0.75),
    },
  );

  const count = Math.max(3, Math.round(p.petalCount));
  const step = (Math.PI * 2) / count;
  for (let i = 0; i < count; i++) {
    const angle = i * step + jitter(step * 0.12);
    const lift = deg(p.petalLift + jitter(5));
    // Por debajo del bisel (no asoman por la cúpula) y alternando profundidad:
    // los pétalos se solapan sin parpadeo.
    const z = i % 2 === 0 ? -0.005 : -0.008;
    const m = compose(head, rotateZ(angle - Math.PI / 2), translate(0, p.discRadius * p.petalInset, z), rotateX(lift));
    addBlade(
      builder,
      m,
      {
        length: p.petalLength * (1 + jitter(0.08)),
        width: p.petalWidth,
        rows: p.petalRows,
        cols: p.petalCols,
        peak: 0.55,
        fullness: 0.4,
        baseWidth: 0,
        cup: p.petalCup,
        curl: p.petalCurl + jitter(0.06),
        belly: 0,
        flare: 0,
        thickness: p.petalThickness,
        rowBias: 0.8,
      },
      // El blanco no se oscurece (se vería gris): la variación entre pétalos
      // solo los acerca un poco al centro cálido.
      {
        base: tint(palette.petal, palette.center, 0.08),
        tip: tint(palette.petal, palette.center, Math.abs(jitter(PETAL_WARM_JITTER))),
      },
    );
  }

  const leafColors = { base: tint(palette.leaf, palette.leaf, 0, 0.85), tip: palette.leaf };
  const leaves: { t: number; side: number }[] = [
    { t: 0.3, side: 1 },
    { t: 0.42, side: -1 },
  ];
  for (const leaf of leaves) {
    const at = stemFrame(stem, leaf.t);
    const yaw = deg(leaf.side > 0 ? 0 : 180) + deg(jitter(20));
    const rise = deg(38 + jitter(6));
    const direction = new Vector3(Math.cos(yaw) * Math.cos(rise), Math.sin(rise), -Math.sin(yaw) * Math.cos(rise));
    const outward = new Vector3(direction.x, 0, direction.z).normalize();
    const origin = at.position.clone().addScaledVector(outward, p.stemRadius * 0.8);
    addBlade(
      builder,
      orientBlade(origin, direction),
      {
        length: p.leafLength,
        width: p.leafWidth,
        rows: p.leafRows,
        cols: p.leafCols,
        peak: 0.42,
        fullness: 0.8,
        baseWidth: 0,
        cup: 0.35,
        curl: -0.18,
        belly: 0.03,
        flare: 0,
        thickness: 0,
        rowBias: 1,
      },
      leafColors,
    );
  }

  return builder.toGeometry();
}

export const daisyRecipe: FlowerRecipe<DaisyParams> = {
  label: "Margarita",
  budget: { field: 120, hero: 1500 },
  defaults: {
    field: {
      height: 0.36,
      stemRadius: 0.014,
      stemSides: 4,
      stemSegments: 2,
      stemBend: 0.03,
      headTilt: -50,
      discRadius: 0.034,
      discSegments: 8,
      discRings: 2,
      discDome: 0.009,
      backRings: 1,
      petalCount: 14,
      petalInset: 0.6,
      petalLength: 0.062,
      petalWidth: 0.031,
      petalRows: 3,
      petalCols: 1,
      petalCup: 0.3,
      petalLift: 10,
      petalCurl: -0.05,
      petalThickness: 0,
      leafLength: 0.14,
      leafWidth: 0.07,
      leafRows: 2,
      leafCols: 2,
      jitter: 1,
      seed: 11,
    },
    hero: {
      height: 0.36,
      stemRadius: 0.014,
      stemSides: 6,
      stemSegments: 4,
      stemBend: 0.03,
      headTilt: -50,
      discRadius: 0.034,
      discSegments: 16,
      discRings: 4,
      discDome: 0.016,
      backRings: 2,
      petalCount: 16,
      petalInset: 0.6,
      petalLength: 0.062,
      petalWidth: 0.029,
      petalRows: 5,
      petalCols: 3,
      petalCup: 0.25,
      petalLift: 10,
      petalCurl: -0.05,
      petalThickness: 0.004,
      leafLength: 0.14,
      leafWidth: 0.07,
      leafRows: 4,
      leafCols: 2,
      jitter: 0.7,
      seed: 11,
    },
  },
  ranges: {
    height: { min: 0.15, max: 0.8, step: 0.005, label: "altura" },
    stemRadius: { min: 0.004, max: 0.04, step: 0.001, label: "radio tallo" },
    stemSides: { min: 3, max: 8, step: 1, label: "lados tallo" },
    stemSegments: { min: 1, max: 6, step: 1, label: "tramos tallo" },
    stemBend: { min: 0, max: 0.15, step: 0.002, label: "curva tallo" },
    headTilt: { min: -90, max: 30, step: 1, label: "inclinación °" },
    discRadius: { min: 0.01, max: 0.07, step: 0.001, label: "radio disco" },
    discSegments: { min: 5, max: 24, step: 1, label: "lados disco" },
    discRings: { min: 1, max: 6, step: 1, label: "anillos disco" },
    discDome: { min: 0, max: 0.04, step: 0.0005, label: "cúpula" },
    backRings: { min: 1, max: 4, step: 1, label: "anillos dorso" },
    petalCount: { min: 10, max: 20, step: 1, label: "pétalos" },
    petalInset: { min: 0.3, max: 1.1, step: 0.01, label: "nacimiento pétalo" },
    petalLength: { min: 0.02, max: 0.12, step: 0.001, label: "largo pétalo" },
    petalWidth: { min: 0.008, max: 0.05, step: 0.001, label: "ancho pétalo" },
    petalRows: { min: 2, max: 7, step: 1, label: "filas pétalo" },
    petalCols: { min: 1, max: 4, step: 1, label: "columnas pétalo" },
    petalCup: { min: -1, max: 1, step: 0.01, label: "cuchara" },
    petalLift: { min: -30, max: 50, step: 1, label: "apertura °" },
    petalCurl: { min: -0.5, max: 0.5, step: 0.01, label: "curvatura" },
    petalThickness: { min: 0, max: 0.012, step: 0.0005, label: "volumen" },
    leafLength: { min: 0.03, max: 0.2, step: 0.002, label: "largo hoja" },
    leafWidth: { min: 0.01, max: 0.1, step: 0.002, label: "ancho hoja" },
    leafRows: { min: 2, max: 6, step: 1, label: "filas hoja" },
    leafCols: { min: 1, max: 4, step: 1, label: "columnas hoja" },
    jitter: { min: 0, max: 2, step: 0.05, label: "irregularidad" },
    seed: { min: 1, max: 999, step: 1, label: "semilla" },
  },
  build,
};
