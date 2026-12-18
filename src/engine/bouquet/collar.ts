import { Color, Vector3, type BufferGeometry } from "three";
import { artFlowers } from "@/content/journey.config";
import { GeometryBuilder } from "@/engine/flowers/builder";
import { addBlade, orientBlade, tint } from "@/engine/flowers/parts";
import { mulberry32 } from "@/engine/prng";

/*
 * Corona de hojas del ramo (H7): láminas anchas que salen del atado hacia fuera
 * y algo hacia arriba, por debajo de la cúpula. Es el verde que enmarca las
 * flores en un ramo de verdad. Colores `leaf` y `stem`, sin hex nuevos.
 */

export interface CollarShape {
  leaves: number;
  /** Altura del nacimiento de las hojas sobre el atado (m). */
  baseY: number;
  /** Separación del eje en el nacimiento (m). */
  baseRadius: number;
  length: number;
  width: number;
  /** Elevación sobre la horizontal (°). */
  rise: number;
  /** Abertura delantera sin hojas (°, total): ahí va el puño, a la vista. */
  frontGap: number;
  seed: number;
}

export const COLLAR_SHAPE: CollarShape = {
  leaves: 8,
  baseY: 0.085,
  baseRadius: 0.03,
  length: 0.15,
  width: 0.06,
  rise: 30,
  frontGap: 130,
  seed: 5,
};

/** El llamador es dueño de la geometría: `dispose()` al terminar. */
export function buildCollar(shape: CollarShape = COLLAR_SHAPE): BufferGeometry {
  const random = mulberry32(shape.seed);
  const builder = new GeometryBuilder();
  const leaf = new Color(artFlowers.leaf);
  const stem = new Color(artFlowers.stem);
  const origin = new Vector3();
  const direction = new Vector3();
  const normalHint = new Vector3();
  // Las hojas cubren los lados y la espalda; delante (+Z, la cámara) queda el
  // puño a la vista, como al sostener un ramo de verdad.
  const gap = (shape.frontGap * Math.PI) / 180;
  for (let i = 0; i < shape.leaves; i++) {
    const angle = gap / 2 + ((i + 0.5) / shape.leaves) * (Math.PI * 2 - gap) + (random() - 0.5) * 0.25;
    const outX = Math.sin(angle);
    const outZ = Math.cos(angle);
    // Detrás suben más y asoman tras la cúpula.
    const back = Math.max(0, -outZ);
    const rise = ((shape.rise + 18 * back + (random() - 0.5) * 10) * Math.PI) / 180;
    origin.set(outX * shape.baseRadius, shape.baseY + (random() - 0.5) * 0.02, outZ * shape.baseRadius);
    direction.set(outX * Math.cos(rise), Math.sin(rise), outZ * Math.cos(rise));
    normalHint.set(0, 1, 0);
    const k = 1 + (random() - 0.5) * 0.25;
    addBlade(
      builder,
      orientBlade(origin, direction, normalHint),
      {
        length: shape.length * k,
        width: shape.width * k,
        rows: 4,
        cols: 2,
        peak: 0.4,
        fullness: 0.75,
        baseWidth: 0.1,
        cup: 0.25,
        curl: -0.2,
        belly: 0.05,
        flare: 0,
        thickness: 0,
        rowBias: 1,
      },
      { base: tint(stem, leaf, 0.3, 0.8), tip: tint(leaf, leaf, 0, 1.05) },
    );
  }
  return builder.toGeometry();
}
