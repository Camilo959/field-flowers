/**
 * Saltos de `?debug` para capturar y medir siempre el mismo encuadre (D-056).
 *
 * - `?debug&at=0.5`: recorrido en pausa en ese `progress` (0–1).
 * - `?debug&at=fin`: directamente en la etapa `bouquet`.
 * - `?debug&at=hand:1.8` / `?debug&at=handoff:6`: esa etapa, en pausa, en ese
 *   segundo (H6: el apretón y la entrega de la mano).
 *
 * Sin `debug` no hace nada: el visitante nunca salta.
 */
export type DebugJump =
  | { kind: "progress"; progress: number }
  | { kind: "finale" }
  | { kind: "stage"; stage: "hand" | "handoff"; time: number };

export function debugJump(search: string): DebugJump | null {
  const params = new URLSearchParams(search);
  if (!params.has("debug")) return null;
  const at = params.get("at");
  if (at === null) return null;
  if (at === "fin") return { kind: "finale" };
  const staged = /^(hand|handoff):(\d+(?:\.\d+)?)$/.exec(at);
  if (staged) return { kind: "stage", stage: staged[1] === "hand" ? "hand" : "handoff", time: Number(staged[2]) };
  const progress = Number(at);
  if (!Number.isFinite(progress)) return null;
  return { kind: "progress", progress: Math.min(1, Math.max(0, progress)) };
}
