import { Matrix4, Quaternion, Vector3 } from "three";
import { mulberry32 } from "@/engine/prng";
import type { Chapter, FlowerType } from "@/types/journey";

/*
 * Composición del ramo (H7). TS puro: dónde va cada flor héroe respecto al
 * punto donde se atan los tallos (dentro del puño).
 *
 * Espacio del ramo: origen en el atado, +Y por el eje del ramo (hacia arriba),
 * +Z hacia quien lo recibe (la cámara) y +X a su derecha.
 *
 * - Las cabezas forman una **cúpula** vista de frente: una elipse en el plano
 *   XY, abombada hacia +Z. Posiciones iniciales en espiral de Fibonacci y una
 *   relajación determinista que separa las cabezas según su tamaño.
 * - Los tipos se **mezclan**: los girasoles, los más grandes, lo más lejos
 *   posible entre sí; margaritas y tulipanes intercalados en el resto.
 * - Cada tallo va del atado a su cabeza y sigue por debajo del puño: los tallos
 *   se cruzan en la mano y se abren abajo, como un ramo atado de verdad.
 */

export interface BouquetFlowerLook {
  /** `height` de la receta héroe para el ramo (m, a escala de receta). */
  height: number;
  /** Inclinación de la cabeza en el ramo (°): la cara mira a la cámara. */
  headTilt: number;
  /** Escala sobre la receta. */
  scale: number;
  /** Radio aparente de la cabeza en el ramo (m): separa las cabezas. */
  radius: number;
  /** Desplazamiento en profundidad (m): los grandes atrás, los pequeños delante. */
  depth: number;
}

/**
 * Proporciones de un ramo real: girasol ~10 cm de cabeza, margarita ~7 cm y
 * tulipán ~5 cm, todos con unos 38 cm de tallo. La receta héroe es de tamaño
 * natural en el campo (un girasol de 1.55 m), así que aquí se reconstruye con
 * otra altura y se escala.
 */
export const BOUQUET_LOOK: Record<FlowerType, BouquetFlowerLook> = {
  sunflower: { height: 1.58, headTilt: -4, scale: 0.24, radius: 0.047, depth: -0.016 },
  daisy: { height: 0.95, headTilt: -14, scale: 0.4, radius: 0.033, depth: 0.012 },
  tulip: { height: 0.9, headTilt: 0, scale: 0.42, radius: 0.026, depth: 0.004 },
};

export interface BouquetShape {
  /** Centro de la cúpula sobre el atado (m). */
  centerY: number;
  /** Semiejes de la elipse vista de frente (m). */
  radiusX: number;
  radiusY: number;
  /** Abombado hacia la cámara en el centro de la cúpula (m). */
  dome: number;
  /** Retroceso del borde de la cúpula (m): al girar el ramo se ve redondo, no un abanico plano. */
  back: number;
  /** Cuánto se solapan las cabezas (1 = se tocan, < 1 se montan un poco). */
  packing: number;
  /** Peso de "hacia fuera" frente a "hacia la cámara" en la cara de cada flor. */
  outward: number;
  seed: number;
}

export const BOUQUET_SHAPE: BouquetShape = {
  centerY: 0.21,
  radiusX: 0.125,
  radiusY: 0.105,
  dome: 0.1,
  back: 0.035,
  packing: 0.82,
  outward: 0.75,
  seed: 21,
};

export interface BouquetSlot {
  type: FlowerType;
  /** Cabeza en el espacio del ramo. */
  head: Vector3;
  /** Matriz local completa de la flor (receta → espacio del ramo). */
  matrix: Matrix4;
  /** Índice del capítulo cuya flor recogida ocupa este hueco; −1 si brota del puño. */
  picked: number;
  /** Orden de brote (0 = primera): del centro hacia fuera. */
  bloomOrder: number;
}

const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** Reparte `counts` en un orden intercalado (Bresenham): ningún tipo se agrupa. */
function interleave(entries: readonly [FlowerType, number][]): FlowerType[] {
  const total = entries.reduce((sum, [, n]) => sum + n, 0);
  const placed = entries.map(() => 0);
  const out: FlowerType[] = [];
  for (let i = 0; i < total; i++) {
    let best = 0;
    let bestDebt = -Infinity;
    entries.forEach(([, n], k) => {
      const debt = ((i + 1) * n) / total - placed[k];
      if (debt > bestDebt) {
        bestDebt = debt;
        best = k;
      }
    });
    placed[best]++;
    out.push(entries[best][0]);
  }
  return out;
}

/**
 * Huecos del ramo para los capítulos dados: `Σ bouquetCount` flores, y la flor
 * recogida de cada capítulo en un hueco visible de su tipo.
 */
export function layoutBouquet(chapters: readonly Chapter[], shape: BouquetShape = BOUQUET_SHAPE): BouquetSlot[] {
  const random = mulberry32(shape.seed);
  const counts = new Map<FlowerType, number>();
  for (const chapter of chapters) counts.set(chapter.flower, (counts.get(chapter.flower) ?? 0) + chapter.bouquetCount);
  const total = [...counts.values()].reduce((a, b) => a + b, 0);

  // 1. Espiral de Fibonacci en el disco unidad (vista de frente).
  const points = Array.from({ length: total }, (_, i) => {
    const r = Math.sqrt((i + 0.5) / total);
    const a = i * GOLDEN + 0.4;
    return { x: r * Math.cos(a), y: r * Math.sin(a), type: "daisy" as FlowerType };
  });

  // 2. Tipos: el más grande, por muestreo del punto más lejano, empezando
  //    arriba en el centro; el resto, intercalado por ángulo.
  const bySize = [...counts.entries()].sort((a, b) => BOUQUET_LOOK[b[0]].radius - BOUQUET_LOOK[a[0]].radius);
  const [largest, ...rest] = bySize;
  const free = new Set(points.map((_, i) => i));
  const chosen: number[] = [];
  for (let k = 0; k < (largest?.[1] ?? 0); k++) {
    let best = -1;
    let bestScore = -Infinity;
    for (const i of free) {
      const p = points[i];
      const score =
        chosen.length === 0
          ? -Math.hypot(p.x, p.y - 0.25)
          : Math.min(...chosen.map((j) => Math.hypot(p.x - points[j].x, p.y - points[j].y))) - 0.15 * Math.hypot(p.x, p.y);
      if (score > bestScore) {
        bestScore = score;
        best = i;
      }
    }
    free.delete(best);
    chosen.push(best);
    points[best].type = largest[0];
  }
  const remaining = [...free].sort((i, j) => Math.atan2(points[i].y, points[i].x) - Math.atan2(points[j].y, points[j].x));
  interleave(rest).forEach((type, k) => {
    if (remaining[k] !== undefined) points[remaining[k]].type = type;
  });

  // 3. A metros y relajación: las cabezas no se pisan y quedan dentro de la elipse.
  const sx = shape.radiusX;
  const sy = shape.radiusY;
  const heads = points.map((p) => ({ x: p.x * sx, y: p.y * sy, type: p.type, r: BOUQUET_LOOK[p.type].radius }));
  for (let iteration = 0; iteration < 80; iteration++) {
    for (let i = 0; i < heads.length; i++) {
      for (let j = i + 1; j < heads.length; j++) {
        const a = heads[i];
        const b = heads[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 1e-6;
        const min = (a.r + b.r) * shape.packing;
        if (dist >= min) continue;
        const push = (min - dist) / 2;
        a.x -= (dx / dist) * push;
        a.y -= (dy / dist) * push;
        b.x += (dx / dist) * push;
        b.y += (dy / dist) * push;
      }
    }
    for (const h of heads) {
      // Dentro de la elipse, contando el radio de la cabeza (la mitad asoma).
      const ex = Math.max(sx - h.r * 0.5, 1e-3);
      const ey = Math.max(sy - h.r * 0.5, 1e-3);
      const k = Math.hypot(h.x / ex, h.y / ey);
      if (k > 1) {
        h.x /= k;
        h.y /= k;
      }
    }
  }

  // 4. Matrices: tallo del atado a la cabeza, cara hacia la cámara y algo hacia fuera.
  const up = new Vector3();
  const face = new Vector3();
  const side = new Vector3();
  const out = new Vector3();
  const basis = new Matrix4();
  const twist = new Quaternion();
  const slots: BouquetSlot[] = heads.map((h) => {
    const look = BOUQUET_LOOK[h.type];
    const nx = h.x / sx;
    const ny = h.y / sy;
    const bulge = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const head = new Vector3(
      h.x + (random() - 0.5) * 0.006,
      shape.centerY + h.y + (random() - 0.5) * 0.006,
      shape.dome * bulge - shape.back + look.depth + (random() - 0.5) * 0.008,
    );
    up.copy(head).normalize();
    out.set(nx, ny, 0);
    face.set(0, 0, 1).addScaledVector(out, shape.outward);
    face.addScaledVector(up, -face.dot(up));
    if (face.lengthSq() < 1e-6) face.set(0, 0, 1);
    face.normalize();
    side.crossVectors(up, face);
    basis.makeBasis(side, up, face);
    // Un giro pequeño sobre el propio tallo: ninguna cabeza calcada a otra.
    twist.setFromAxisAngle(up, (random() - 0.5) * 0.35);
    const rotation = new Quaternion().setFromRotationMatrix(basis).premultiply(twist);
    const matrix = new Matrix4()
      .compose(head, rotation, new Vector3(look.scale, look.scale, look.scale))
      .multiply(new Matrix4().makeTranslation(0, -look.height, 0));
    return { type: h.type, head, matrix, picked: -1, bloomOrder: 0 };
  });

  // 5. La flor recogida de cada campo, en el hueco más visible de su tipo.
  chapters.forEach((chapter, index) => {
    let best: BouquetSlot | null = null;
    let bestScore = -Infinity;
    for (const slot of slots) {
      if (slot.type !== chapter.flower || slot.picked !== -1) continue;
      const score = slot.head.z * 4 - Math.hypot(slot.head.x, slot.head.y - shape.centerY);
      if (score > bestScore) {
        bestScore = score;
        best = slot;
      }
    }
    if (best) best.picked = index;
  });

  // 6. Brotan del centro hacia fuera.
  [...slots]
    .sort((a, b) => Math.hypot(a.head.x, a.head.y - shape.centerY) - Math.hypot(b.head.x, b.head.y - shape.centerY))
    .forEach((slot, order) => {
      slot.bloomOrder = order;
    });
  return slots;
}

/** Overrides de la receta héroe para el ramo (`buildFlower(type, "hero", …)`). */
export function bouquetRecipeOverrides(type: FlowerType): Record<string, number> {
  const look = BOUQUET_LOOK[type];
  return { height: look.height, headTilt: look.headTilt };
}
