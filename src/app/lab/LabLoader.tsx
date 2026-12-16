"use client";

import dynamic from "next/dynamic";

/**
 * Leva y el `<Canvas>` tocan `window` y `document`: el lab entero se carga solo
 * en cliente (regla 1). `ssr: false` no se admite en un componente servidor,
 * por eso este envoltorio.
 */
const LabApp = dynamic(() => import("@/components/LabApp"), { ssr: false });

export function LabLoader() {
  return <LabApp />;
}
