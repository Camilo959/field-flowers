import { mulberry32 } from "@/engine/prng";

/**
 * Bolsa barajada de frases del ramo (Pulido 2). Devuelve índices: ninguna se
 * repite hasta que salgan todas y, al rebarajar, la primera de la bolsa nueva
 * nunca es la última que se vio. TS puro: la semilla la pone el llamador.
 */
export interface PhraseBag {
  next(): number;
}

export function createPhraseBag(count: number, seed: number): PhraseBag {
  const random = mulberry32(seed);
  const order = Array.from({ length: count }, (_, i) => i);
  let cursor = count;
  let last = -1;

  const refill = () => {
    // Fisher–Yates.
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    // Nunca dos iguales seguidas en la costura entre bolsas.
    if (count > 1 && order[0] === last) {
      const j = 1 + Math.floor(random() * (count - 1));
      [order[0], order[j]] = [order[j], order[0]];
    }
    cursor = 0;
  };

  return {
    next() {
      if (count <= 0) return -1;
      if (cursor >= count) refill();
      last = order[cursor++];
      return last;
    },
  };
}

/** Semilla distinta en cada visita. Solo en el cliente. */
export function visitSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}
