"use client";

import { useFrame } from "@react-three/fiber";
import { MathUtils } from "three";
import { useRef, useState, type RefObject } from "react";
import { chapterIndexAt } from "@/engine/chapters";
import { debugJump, type DebugJump } from "@/engine/debugParams";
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

/**
 * `?debug&at=…` (D-056): coloca el recorrido en un punto fijo, en pausa y sin
 * la pista de pausa de la UI. `resetCount` sube para que atmósfera, cámara y
 * mano se coloquen sin interpolar.
 */
function applyJump(jump: DebugJump, r: JourneyRuntime, actions: JourneyActions, config: JourneyConfig): void {
  if (jump.kind === "finale") {
    r.progress = 1;
    actions.setChapter(config.chapters.length - 1);
    actions.advance("bouquet");
  } else if (jump.kind === "stage") {
    // H6/H7: un instante de la etapa, en pausa (el apretón, la entrega, el ramo).
    const ending = jump.stage !== "hand";
    r.progress = ending ? 1 : 0;
    actions.setChapter(ending ? config.chapters.length - 1 : 0);
    actions.advance(jump.stage);
    r.stageTime = jump.time;
    r.paused = true;
    r.timeScale = 0;
  } else {
    actions.advance("walking");
    r.progress = jump.progress;
    actions.setChapter(chapterIndexAt(config.chapters, jump.progress));
    r.paused = true;
    r.timeScale = 0;
  }
  r.resetCount++;
}

/** Avanza el reloj del recorrido y dispara los cambios de etapa. Sin render. */
export function JourneyDirector({ runtimeRef, actions, config }: Props) {
  const [jump] = useState(() => debugJump(window.location.search));
  const jumped = useRef(false);

  useFrame((_, delta) => {
    const r = runtimeRef.current;
    if (jump && !jumped.current) {
      jumped.current = true;
      applyJump(jump, r, actions, config);
    }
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
