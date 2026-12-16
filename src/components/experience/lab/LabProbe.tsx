"use client";

import { useFrame, type RootState } from "@react-three/fiber";
import { useRef, type RefObject } from "react";

const REFRESH_SEC = 0.5;

interface Props {
  panelRef: RefObject<HTMLPreElement | null>;
}

function readRenderer(gl: RootState["gl"]): string {
  const context = gl.getContext();
  const info = context.getExtension("WEBGL_debug_renderer_info");
  const name: unknown = info ? context.getParameter(info.UNMASKED_RENDERER_WEBGL) : null;
  return typeof name === "string" ? name : "desconocido";
}

/**
 * Métricas del `/lab`, como `DebugProbe`: `textContent` cada 0,5 s, sin
 * estado de React. "geometrías" es la prueba de que `dispose()` funciona: al
 * mover un parámetro y volver, el número no crece.
 */
export function LabProbe({ panelRef }: Props) {
  const acc = useRef({ frames: 0, elapsed: 0, renderer: "" });

  useFrame(({ gl }, delta) => {
    const a = acc.current;
    if (!a.renderer) a.renderer = readRenderer(gl);
    a.frames++;
    a.elapsed += delta;
    if (a.elapsed < REFRESH_SEC) return;
    const fps = a.frames / a.elapsed;
    a.frames = 0;
    a.elapsed = 0;

    const panel = panelRef.current;
    if (!panel) return;
    const { render, memory } = gl.info;
    panel.textContent = [
      `fps         ${fps.toFixed(0)}`,
      `draw calls  ${render.calls}`,
      `triángulos  ${render.triangles.toLocaleString("es")}`,
      `geometrías  ${memory.geometries}  ·  texturas ${memory.textures}`,
      `gpu         ${a.renderer}`,
    ].join("\n");
  });

  return null;
}
