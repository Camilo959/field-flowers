"use client";

import { useFrame } from "@react-three/fiber";
import { useRef, type RefObject } from "react";
import { dampLiveAtmosphere, snapLiveAtmosphere, type LiveAtmosphere } from "@/engine/atmosphere";
import { targetAtmosphere } from "@/engine/chapters";
import type { JourneyRuntime } from "@/hooks/useJourney";
import type { JourneyConfig } from "@/types/journey";
import { FRAME_ORDER, MAX_DELTA_SEC } from "./frameOrder";

interface Props {
  runtimeRef: RefObject<JourneyRuntime>;
  live: LiveAtmosphere;
  config: JourneyConfig;
}

/** Interpola la atmósfera viva hacia la del capítulo o el final. */
export function AtmosphereDriver({ runtimeRef, live, config }: Props) {
  const seenReset = useRef(0);

  useFrame((_, delta) => {
    const r = runtimeRef.current;
    const target = targetAtmosphere(config, r.stage, r.chapterIndex);
    if (r.resetCount !== seenReset.current) {
      seenReset.current = r.resetCount;
      snapLiveAtmosphere(live, target);
      return;
    }
    dampLiveAtmosphere(live, target, Math.min(delta, MAX_DELTA_SEC), config.timing.transitionSec);
  }, FRAME_ORDER.atmosphere);

  return null;
}
