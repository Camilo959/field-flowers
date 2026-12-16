import type { RefObject } from "react";

interface Props {
  panelRef: RefObject<HTMLPreElement | null>;
}

/** Contenedor de `?debug`. El contenido lo escribe `experience/DebugProbe`. */
export function DebugPanel({ panelRef }: Props) {
  return (
    <pre
      ref={panelRef}
      className="pointer-events-none absolute left-3 top-3 m-0 rounded-sm bg-(--c-shade)/70 px-3 py-2 font-mono text-[11px] leading-[1.5] text-(--c-ink)"
    />
  );
}
