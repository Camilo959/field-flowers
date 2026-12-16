"use client";

import { useFrame } from "@react-three/fiber";
import { MathUtils } from "three";
import type { RefObject } from "react";
import { chapterIndexAt } from "@/engine/chapters";
import type { JourneyActions, JourneyRuntime } from "@/hooks/useJourney";
import type { JourneyConfig } from "@/types/journey";
import { FRAME_ORDER, MAX_DELTA_SEC } from "./frameOrder";

/** λ de amortiguación: ~95 % del cambio de `timeScale` en 0.7 s (regla 7). */
const PAUSE_LAMBDA = 3 / 0.7;

interface Props {
  runtimeRef: RefObject<JourneyRuntime>;
  actions: JourneyActions;
  config: JourneyConfig;
}

/** Avanza el reloj del recorrido y dispara los cambios de etapa. Sin render. */
export function JourneyDirector({ runtimeRef, actions, config }: Props) {
  useFrame((_, delta) => {
    const r = runtimeRef.current;
    const dt = Math.min(delta, MAX_DELTA_SEC);
    r.timeScale = MathUtils.damp(r.timeScale, r.paused ? 0 : 1, PAUSE_LAMBDA, dt);
    const scaled = dt * r.timeScale;
    r.stageTime += scaled;

    switch (r.stage) {
      case "hand":
        if (r.stageTime >= config.timing.handSec) actions.advance("walking");
        break;
      case "walking": {
        r.progress = Math.min(1, r.progress + scaled / config.timing.walkSec);
        actions.setChapter(chapterIndexAt(config.chapters, r.progress));
        if (r.progress >= 1) actions.advance("handoff");
        break;
      }
      case "handoff":
        if (r.stageTime >= config.timing.handoffSec) actions.advance("bouquet");
        break;
      default:
        break;
    }
  }, FRAME_ORDER.director);

  return null;
}
