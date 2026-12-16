import type { RefObject } from "react";

export interface LabReadoutRow {
  key: string;
  flower: string;
  detail: string;
  triangles: number;
  budget: number;
}

interface Props {
  rows: readonly LabReadoutRow[];
  /** Lo escribe `experience/lab/LabProbe`. */
  panelRef: RefObject<HTMLPreElement | null>;
  /** Oculto (`?bare`) sigue en el DOM: el panel se actualiza igual. */
  hidden: boolean;
}

/** Triángulos por flor frente a su tope (docs/PERFORMANCE.md) y métricas de `gl.info`. */
export function LabReadout({ rows, panelRef, hidden }: Props) {
  return (
    <div
      className={
        hidden
          ? "hidden"
          : "pointer-events-none absolute bottom-3 left-3 rounded-sm bg-(--c-shade)/75 px-3 py-2 font-mono text-[11px] leading-[1.5] text-(--c-ink)"
      }
    >
      <table className="border-separate border-spacing-x-3">
        <thead>
          <tr className="text-left opacity-70">
            <th className="font-normal">flor</th>
            <th className="font-normal">variante</th>
            <th className="text-right font-normal">triángulos</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const over = row.triangles > row.budget;
            return (
              <tr key={row.key} className={over ? "text-(--c-alert)" : undefined}>
                <td>{row.flower}</td>
                <td>{row.detail}</td>
                <td className="text-right tabular-nums">
                  {row.triangles} / {row.budget}
                  {over ? " ✕" : ""}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <pre ref={panelRef} id="lab-probe" className="m-0 mt-2 pl-3 font-mono" />
    </div>
  );
}
