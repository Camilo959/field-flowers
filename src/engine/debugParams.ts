/**
 * Saltos de `?debug` para capturar y medir siempre el mismo encuadre (D-056).
 *
 * - `?debug&at=0.5`: recorrido en pausa en ese `progress` (0–1).
 * - `?debug&at=fin`: directamente en la etapa `bouquet`.
 * - `?debug&at=hand:1.8` / `?debug&at=handoff:6`: esa etapa, en pausa, en ese
 *   segundo (H6: el apretón y la entrega de la mano).
 * - `?debug&at=bouquet:8`: el ramo, con el brote y el mensaje congelados en ese
 *   segundo; la interacción sigue viva (H7).
 *
 * Sin `debug` no hace nada: el visitante nunca salta.
 */
export type DebugJump =
  | { kind: "progress"; progress: number }
  | { kind: "finale" }
  | { kind: "stage"; stage: "hand" | "handoff" | "bouquet"; time: number };

export function debugJump(search: string): DebugJump | null {
  const params = new URLSearchParams(search);
  if (!params.has("debug")) return null;
  const at = params.get("at");
  if (at === null) return null;
  if (at === "fin") return { kind: "finale" };
  const staged = /^(hand|handoff|bouquet):(\d+(?:\.\d+)?)$/.exec(at);
  if (staged) {
    const stage = staged[1] === "hand" ? "hand" : staged[1] === "handoff" ? "handoff" : "bouquet";
    return { kind: "stage", stage, time: Number(staged[2]) };
  }
  const progress = Number(at);
  if (!Number.isFinite(progress)) return null;
  return { kind: "progress", progress: Math.min(1, Math.max(0, progress)) };
}

/**
 * `?debug&msg=bg`: el mensaje del cielo sin relleno, con su halo (H7). Con la
 * caja que imprime el panel, se mide el contraste contra el fondo real.
 */
export function debugHideMessageFill(search: string): boolean {
  const params = new URLSearchParams(search);
  return params.has("debug") && params.get("msg") === "bg";
}

/**
 * `?debug&birds=k` o `?debug&birds=k:u` (Pulido 4): la bandada `k` aparece en
 * la fracción `u` (0–1) de su cruce al cargar; sin `u`, empieza a cruzar a los
 * 2 s. Para capturar y medir siempre con pájaros en cuadro. Sin `debug`, nada.
 */
export function debugBirds(search: string): { flock: number; at: number | null } | null {
  const params = new URLSearchParams(search);
  if (!params.has("debug")) return null;
  const match = /^(\d)(?::(\d*\.?\d+))?$/.exec(params.get("birds") ?? "");
  if (!match) return null;
  return { flock: Number(match[1]), at: match[2] === undefined ? null : Math.min(1, Number(match[2])) };
}
