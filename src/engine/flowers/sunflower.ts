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

/**
 * Girasol (ref. 5): disco oscuro grande (≈ 48 % del diámetro) con bisel,
 * dos anillos de pétalos lanceolados desfasados medio paso, cabeza inclinada
 * hacia +Z, tallo grueso curvado hacia ella y dos hojas acorazonadas.
 */
export type SunflowerParams = {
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
  petalsPerRing: number;
  /** Radio (fracción del disco) donde nace el pétalo: su base afilada queda tapada. */
  petalInset: number;
  petalLength: number;
  petalWidth: number;
  petalRows: number;
  petalCols: number;
  petalCup: number;
  petalLift: number;
  petalDroop: number;
  petalThickness: number;
  leafLength: number;
  leafWidth: number;
  leafRows: number;
  leafCols: number;
  jitter: number;
  seed: number;
};

function build(p: SunflowerParams, palette: FlowerPalette) {
  const random = mulberry32(p.seed);
  const jitter = (amount: number) => (random() - 0.5) * 2 * amount * p.jitter;
  const builder = new GeometryBuilder();
  const identity = compose();

  const stem: StemShape = {
    height: p.height,
    radius: p.stemRadius,
    topRadius: p.stemRadius * 0.78,
    sides: p.stemSides,
    segments: p.stemSegments,
    bendX: 0,
    bendZ: p.stemBend,
  };
  const tip = addStem(builder, identity, stem, {
    base: tint(palette.stem, palette.stem, 0, 0.75),
    top: palette.stem,
  });

  // Cabeza: Rx(tilt) lleva +Z a (0, −sin, cos): mira al frente y hacia abajo.
  const tilt = deg(p.headTilt);
  const backDepth = p.discRadius * 0.5;
  const face = new Vector3(0, -Math.sin(tilt), Math.cos(tilt));
  const center = tip.position.clone().addScaledVector(face, backDepth * 0.85);
  const head = compose(translate(center.x, center.y, center.z), rotateX(tilt));

  addDisc(
    builder,
    head,
    {
      radius: p.discRadius,
      segments: p.discSegments,
      rings: p.discRings,
      dome: p.discDome,
      plateau: p.discRadius * 0.06,
      bevel: 0.24,
      backDepth,
      backRings: p.backRings,
      backFlare: 1.1,
      twist: p.discRings > 2 ? 0.5 : 0,
    },
    {
      inner: tint(palette.center, palette.petal, 0.1, 1.15),
      outer: tint(palette.center, palette.center, 0, 0.92),
      rim: tint(palette.center, palette.petal, 0.32),
      back: tint(palette.stem, palette.leaf, 0.5, 0.95),
      backTip: tint(palette.stem, palette.stem, 0, 0.7),
    },
  );

  // Dos anillos: el trasero, medio paso girado, algo más largo y más oscuro.
  const count = Math.max(3, Math.round(p.petalsPerRing));
  const step = (Math.PI * 2) / count;
  for (let ring = 0; ring < 2; ring++) {
    const back = ring === 1;
    const shade = back ? 0.9 : 1;
    const z = back ? -0.018 : -0.006;
    for (let i = 0; i < count; i++) {
      const angle = (i + (back ? 0.5 : 0)) * step + jitter(step * 0.18);
      const lift = deg(p.petalLift + (back ? -10 : 0) + jitter(7));
      const length = p.petalLength * (back ? 1.06 : 1) * (1 + jitter(0.08));
      const m = compose(head, rotateZ(angle - Math.PI / 2), translate(0, p.discRadius * p.petalInset, z), rotateX(lift));
      addBlade(
        builder,
        m,
        {
          length,
          width: p.petalWidth * (1 + jitter(0.1)),
          rows: p.petalRows,
          cols: p.petalCols,
          peak: 0.4,
          fullness: 0.85,
          baseWidth: 0,
          cup: p.petalCup,
          curl: p.petalDroop + jitter(0.12),
          belly: 0,
          flare: 0,
          thickness: p.petalThickness,
          rowBias: 1,
        },
        {
          base: tint(palette.petal, palette.center, 0.08, shade * 0.97),
          tip: tint(palette.petal, palette.petal, 0, shade * (1.06 + jitter(0.05))),
        },
      );
    }
  }

  // Hojas acorazonadas, a izquierda y derecha, a alturas distintas.
  const leafColors = { base: tint(palette.leaf, palette.leaf, 0, 0.82), tip: palette.leaf };
  const leaves: { t: number; side: number }[] = [
    { t: 0.36, side: 1 },
    { t: 0.55, side: -1 },
  ];
  for (const leaf of leaves) {
    const at = stemFrame(stem, leaf.t);
    const yaw = deg(leaf.side > 0 ? 0 : 180) + deg(jitter(25)) + deg(leaf.side * 12);
    const rise = deg(28 + jitter(8));
    const direction = new Vector3(Math.cos(yaw) * Math.cos(rise), Math.sin(rise), -Math.sin(yaw) * Math.cos(rise));
    const outward = new Vector3(direction.x, 0, direction.z).normalize();
    const origin = at.position.clone().addScaledVector(outward, p.stemRadius * 0.8);
    addBlade(
      builder,
      orientBlade(origin, direction),
      {
        length: p.leafLength * (1 + jitter(0.1)),
        width: p.leafWidth,
        rows: p.leafRows,
        cols: p.leafCols,
        peak: 0.35,
        fullness: 0.7,
        baseWidth: 0.2,
        cup: 0.25,
        curl: -0.25,
        belly: 0.04,
        flare: 0,
        thickness: 0,
        rowBias: 1,
      },
      leafColors,
    );
  }

  return builder.toGeometry();
}

export const sunflowerRecipe: FlowerRecipe<SunflowerParams> = {
  label: "Girasol",
  budget: { field: 250, hero: 1500 },
  defaults: {
    field: {
      height: 1.55,
      stemRadius: 0.036,
      stemSides: 5,
      stemSegments: 3,
      stemBend: 0.1,
      headTilt: 20,
      discRadius: 0.1,
      discSegments: 10,
      discRings: 2,
      discDome: 0.012,
      backRings: 1,
      petalsPerRing: 18,
      petalInset: 0.62,
      petalLength: 0.14,
      petalWidth: 0.058,
      petalRows: 3,
      petalCols: 1,
      petalCup: 0.3,
      petalLift: 4,
      petalDroop: -0.12,
      petalThickness: 0,
      leafLength: 0.32,
      leafWidth: 0.26,
      leafRows: 3,
      leafCols: 2,
      jitter: 1,
      seed: 7,
    },
    hero: {
      height: 1.55,
      stemRadius: 0.036,
      stemSides: 8,
      stemSegments: 6,
      stemBend: 0.1,
      headTilt: 20,
      discRadius: 0.1,
      discSegments: 20,
      discRings: 4,
      discDome: 0.014,
      backRings: 2,
      petalsPerRing: 20,
      petalInset: 0.62,
      petalLength: 0.14,
      petalWidth: 0.058,
      petalRows: 4,
      petalCols: 2,
      petalCup: 0.3,
      petalLift: 4,
      petalDroop: -0.12,
      petalThickness: 0.006,
      leafLength: 0.32,
      leafWidth: 0.26,
      leafRows: 5,
      leafCols: 2,
      jitter: 0.8,
      seed: 7,
    },
  },
  ranges: {
    height: { min: 0.6, max: 2.2, step: 0.01, label: "altura" },
    stemRadius: { min: 0.01, max: 0.08, step: 0.001, label: "radio tallo" },
    stemSides: { min: 3, max: 10, step: 1, label: "lados tallo" },
    stemSegments: { min: 1, max: 8, step: 1, label: "tramos tallo" },
    stemBend: { min: 0, max: 0.4, step: 0.005, label: "curva tallo" },
    headTilt: { min: -30, max: 70, step: 1, label: "inclinación °" },
    discRadius: { min: 0.04, max: 0.2, step: 0.002, label: "radio disco" },
    discSegments: { min: 5, max: 28, step: 1, label: "lados disco" },
    discRings: { min: 1, max: 6, step: 1, label: "anillos disco" },
    discDome: { min: 0, max: 0.08, step: 0.001, label: "cúpula" },
    backRings: { min: 1, max: 4, step: 1, label: "anillos dorso" },
    petalsPerRing: { min: 12, max: 24, step: 1, label: "pétalos/anillo" },
    petalInset: { min: 0.3, max: 1.1, step: 0.01, label: "nacimiento pétalo" },
    petalLength: { min: 0.05, max: 0.25, step: 0.002, label: "largo pétalo" },
    petalWidth: { min: 0.015, max: 0.09, step: 0.001, label: "ancho pétalo" },
    petalRows: { min: 2, max: 6, step: 1, label: "filas pétalo" },
    petalCols: { min: 1, max: 4, step: 1, label: "columnas pétalo" },
    petalCup: { min: -1, max: 1, step: 0.01, label: "cuchara" },
    petalLift: { min: -40, max: 40, step: 1, label: "apertura °" },
    petalDroop: { min: -0.6, max: 0.4, step: 0.01, label: "caída" },
    petalThickness: { min: 0, max: 0.02, step: 0.0005, label: "volumen" },
    leafLength: { min: 0.1, max: 0.5, step: 0.005, label: "largo hoja" },
    leafWidth: { min: 0.05, max: 0.35, step: 0.005, label: "ancho hoja" },
    leafRows: { min: 2, max: 8, step: 1, label: "filas hoja" },
    leafCols: { min: 1, max: 4, step: 1, label: "columnas hoja" },
    jitter: { min: 0, max: 2, step: 0.05, label: "irregularidad" },
    seed: { min: 1, max: 999, step: 1, label: "semilla" },
  },
  build,
};
