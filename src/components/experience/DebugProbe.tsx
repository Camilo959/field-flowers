"use client";

import { useFrame } from "@react-three/fiber";
import gsap from "gsap";
import { useRef, type RefObject } from "react";
import type { JourneyRuntime } from "@/hooks/useJourney";
import type { QualityTier } from "@/types/journey";
import type { MessageBox } from "./bouquet/SkyMessage";

const REFRESH_SEC = 0.5;

interface Props {
  runtimeRef: RefObject<JourneyRuntime>;
  panelRef: RefObject<HTMLPreElement | null>;
  tier: QualityTier;
  pathLength: number;
  /** Caja del mensaje del cielo en pantalla (H7): para medir su contraste. */
  messageBoxRef: RefObject<MessageBox | null>;
}

/**
 * `?debug`: escribe las métricas directamente en el panel 2D cada 0.5 s.
 * `textContent` y no estado de React: medir no debe provocar renders.
 */
export function DebugProbe({ runtimeRef, panelRef, tier, pathLength, messageBoxRef }: Props) {
  const acc = useRef({ frames: 0, elapsed: 0 });

  useFrame(({ gl }, delta) => {
    const a = acc.current;
    a.frames++;
    a.elapsed += delta;
    if (a.elapsed < REFRESH_SEC) return;
    const fps = a.frames / a.elapsed;
    a.frames = 0;
    a.elapsed = 0;

    const panel = panelRef.current;
    if (!panel) return;
    const r = runtimeRef.current;
    const { render, memory } = gl.info;
    panel.textContent = [
      `fps        ${fps.toFixed(0)}`,
      `draw calls ${render.calls}`,
      `triangles  ${render.triangles.toLocaleString("es")}`,
      `geo / tex  ${memory.geometries} / ${memory.textures}`,
      // Animaciones vivas de primer nivel: debe quedar estable entre ciclos (H6).
      `gsap       ${gsap.globalTimeline.getChildren(false, true, true).length}`,
      `tier       ${tier}  ·  dpr ${gl.getPixelRatio().toFixed(2)}`,
      `stage      ${r.stage}${r.paused ? " (pausa)" : ""}`,
      `progress   ${(r.progress * 100).toFixed(1)} %  ·  ${(r.progress * pathLength).toFixed(1)} / ${pathLength.toFixed(1)} m`,
      `chapter    ${r.chapterIndex}  ·  timeScale ${r.timeScale.toFixed(2)}`,
      ...(messageBoxRef.current
        ? [
            `message    ${[messageBoxRef.current.x, messageBoxRef.current.y, messageBoxRef.current.w, messageBoxRef.current.h]
              .map((v) => v.toFixed(0))
              .join(" ")}`,
          ]
        : []),
    ].join("\n");
  });

  return null;
}
