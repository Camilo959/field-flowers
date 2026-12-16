import { Vector3 } from "three";
import { mulberry32 } from "@/engine/prng";
import { GeometryBuilder } from "./builder";
import {
  addBlade,
  addStem,
  alignY,
  compose,
  deg,
  orientBlade,
  rotateX,
  rotateY,
  tint,
  translate,
  type StemShape,
} from "./parts";
import type { FlowerPalette, FlowerRecipe } from "./types";

/**
 * Cuánto se acerca la base de la copa a `palette.center`. El tulipán no tiene
 * centro propio: usa `sunflowerCenter` (tierra) para tostar la base (D-039).
 */
const WARM_BASE_MIX = 0.11;

/**
 * Tulipán amarillo (brief: 3 + 3 pétalos semiabiertos, 2 hojas largas). No hay
 * tulipán en las referencias: de las rosas (refs. 4 y 6) sale el volumen de
 * copa, el degradado cálido hacia la base y la punta algo abierta (D-031).
 */
export type TulipParams = {
  height: number;
  stemRadius: number;
  stemSides: number;
  stemSegments: number;
  stemBend: number;
  cupLength: number;
  petalWidth: number;
  petalRows: number;
  petalCols: number;
  innerCols: number;
  cupRadius: number;
  openness: number;
  innerClosure: number;
  belly: number;
  flare: number;
  petalCup: number;
  petalThickness: number;
  leafLength: number;
  leafWidth: number;
  leafRows: number;
  leafCols: number;
  leafRise: number;
  leafCurl: number;
  jitter: number;
  seed: number;
};

function build(p: TulipParams, palette: FlowerPalette) {
  const random = mulberry32(p.seed);
  const jitter = (amount: number) => (random() - 0.5) * 2 * amount * p.jitter;
  const builder = new GeometryBuilder();
  const identity = compose();

  const stem: StemShape = {
    height: p.height,
    radius: p.stemRadius,
    topRadius: p.stemRadius * 0.9,
    sides: p.stemSides,
    segments: p.stemSegments,
    bendX: 0,
    bendZ: p.stemBend,
  };
  const tip = addStem(builder, identity, stem, {
    base: tint(palette.stem, palette.stem, 0, 0.8),
    top: palette.stem,
  });

  // La copa se monta sobre la tangente de la punta del tallo, un poco hundida.
  const cup = alignY(tip.position.clone().addScaledVector(tip.tangent, -p.cupLength * 0.04), tip.tangent);
  const warmBase = tint(palette.petal, palette.center, WARM_BASE_MIX);
  const yaw0 = jitter(Math.PI);

  // 0–2 exteriores, 3–5 interiores girados 60°, pegados detrás de los exteriores
  // (si quedan hundidos, la sombra de la copa los pinta de franjas oscuras).
  // Los interiores casi no se ven: en campo llevan menos columnas y los
  // exteriores más (sin arista central, que hace franjas con sol lateral).
  for (let k = 0; k < 6; k++) {
    const inner = k >= 3;
    const yaw = yaw0 + (k % 3) * deg(120) + (inner ? deg(60) : 0) + deg(jitter(8));
    const open = deg(p.openness - (inner ? p.innerClosure : 0) + jitter(4));
    const radius = p.cupRadius * (inner ? 0.82 : 1);
    const m = compose(cup, rotateY(yaw), translate(0, 0, radius), rotateX(open));
    const shade = inner ? 0.97 : 1;
    addBlade(
      builder,
      m,
      {
        length: p.cupLength * (inner ? 0.93 : 1) * (1 + jitter(0.05)),
        width: p.petalWidth * (inner ? 0.92 : 1),
        rows: p.petalRows,
        cols: inner ? p.innerCols : p.petalCols,
        peak: 0.6,
        fullness: 0.42,
        baseWidth: 0.42,
        cup: p.petalCup,
        curl: -0.2,
        belly: p.belly,
        flare: p.flare + jitter(0.03),
        thickness: p.petalThickness,
        rowBias: 0.8,
      },
      {
        base: tint(warmBase, warmBase, 0, shade),
        tip: tint(palette.petal, palette.petal, 0, shade * (1 + jitter(0.04))),
      },
    );
  }

  // Dos hojas largas en correa que abrazan la base y se arquean hacia fuera.
  const leafColors = { base: tint(palette.leaf, palette.leaf, 0, 0.82), tip: palette.leaf };
  for (const side of [1, -1]) {
    const yaw = deg(side > 0 ? 25 : 205) + deg(jitter(20));
    const rise = deg(p.leafRise + jitter(5));
    const direction = new Vector3(Math.cos(yaw) * Math.cos(rise), Math.sin(rise), -Math.sin(yaw) * Math.cos(rise));
    const outward = new Vector3(direction.x, 0, direction.z).normalize();
    const origin = new Vector3(0, 0.015, 0).addScaledVector(outward, p.stemRadius * 0.6);
    addBlade(
      builder,
      orientBlade(origin, direction),
      {
        length: p.leafLength * (1 + jitter(0.1)),
        width: p.leafWidth,
        rows: p.leafRows,
        cols: p.leafCols,
        peak: 0.32,
        fullness: 0.9,
        baseWidth: 0.5,
        cup: 0.55,
        curl: p.leafCurl + jitter(0.08),
        belly: 0,
        flare: 0,
        thickness: 0,
        rowBias: 1,
      },
      leafColors,
    );
  }

  return builder.toGeometry();
}

export const tulipRecipe: FlowerRecipe<TulipParams> = {
  label: "Tulipán",
  budget: { field: 120, hero: 1500 },
  defaults: {
    field: {
      height: 0.5,
      stemRadius: 0.016,
      stemSides: 4,
      stemSegments: 2,
      stemBend: 0.03,
      cupLength: 0.125,
      petalWidth: 0.105,
      petalRows: 4,
      petalCols: 3,
      innerCols: 1,
      cupRadius: 0.012,
      openness: 12,
      innerClosure: 4,
      belly: 0.12,
      flare: 0.11,
      petalCup: -0.55,
      petalThickness: 0,
      leafLength: 0.26,
      leafWidth: 0.075,
      leafRows: 3,
      leafCols: 2,
      leafRise: 74,
      leafCurl: -0.22,
      jitter: 1,
      seed: 5,
    },
    hero: {
      height: 0.5,
      stemRadius: 0.016,
      stemSides: 7,
      stemSegments: 5,
      stemBend: 0.03,
      cupLength: 0.125,
      petalWidth: 0.1,
      petalRows: 6,
      petalCols: 4,
      innerCols: 4,
      cupRadius: 0.012,
      openness: 12,
      innerClosure: 4,
      belly: 0.12,
      flare: 0.1,
      petalCup: -0.3,
      petalThickness: 0.005,
      leafLength: 0.26,
      leafWidth: 0.075,
      leafRows: 6,
      leafCols: 2,
      leafRise: 74,
      leafCurl: -0.22,
      jitter: 0.7,
      seed: 5,
    },
  },
  ranges: {
    height: { min: 0.2, max: 0.9, step: 0.005, label: "altura" },
    stemRadius: { min: 0.005, max: 0.04, step: 0.001, label: "radio tallo" },
    stemSides: { min: 3, max: 8, step: 1, label: "lados tallo" },
    stemSegments: { min: 1, max: 6, step: 1, label: "tramos tallo" },
    stemBend: { min: 0, max: 0.15, step: 0.002, label: "curva tallo" },
    cupLength: { min: 0.05, max: 0.2, step: 0.001, label: "alto copa" },
    petalWidth: { min: 0.03, max: 0.14, step: 0.001, label: "ancho pétalo" },
    petalRows: { min: 2, max: 8, step: 1, label: "filas pétalo" },
    petalCols: { min: 1, max: 5, step: 1, label: "columnas pétalo ext." },
    innerCols: { min: 1, max: 5, step: 1, label: "columnas pétalo int." },
    cupRadius: { min: 0, max: 0.04, step: 0.001, label: "radio base" },
    openness: { min: -10, max: 50, step: 1, label: "apertura °" },
    innerClosure: { min: 0, max: 30, step: 1, label: "cierre interior °" },
    belly: { min: 0, max: 0.3, step: 0.005, label: "panza" },
    flare: { min: -0.1, max: 0.4, step: 0.005, label: "punta abierta" },
    petalCup: { min: -1, max: 0.5, step: 0.01, label: "cuchara" },
    petalThickness: { min: 0, max: 0.015, step: 0.0005, label: "volumen" },
    leafLength: { min: 0.1, max: 0.5, step: 0.005, label: "largo hoja" },
    leafWidth: { min: 0.02, max: 0.12, step: 0.001, label: "ancho hoja" },
    leafRows: { min: 2, max: 8, step: 1, label: "filas hoja" },
    leafCols: { min: 1, max: 4, step: 1, label: "columnas hoja" },
    leafRise: { min: 30, max: 88, step: 1, label: "subida hoja °" },
    leafCurl: { min: -0.8, max: 0.2, step: 0.01, label: "arco hoja" },
    jitter: { min: 0, max: 2, step: 0.05, label: "irregularidad" },
    seed: { min: 1, max: 999, step: 1, label: "semilla" },
  },
  build,
};
