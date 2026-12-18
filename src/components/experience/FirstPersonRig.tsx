"use client";

import { useFrame } from "@react-three/fiber";
import { useRef, type RefObject } from "react";
import { MathUtils, Vector3 } from "three";
import type { JourneyPath } from "@/engine/pathCurve";
import type { JourneyRuntime } from "@/hooks/useJourney";
import type { JourneyConfig } from "@/types/journey";
import { FRAME_ORDER, MAX_DELTA_SEC } from "./frameOrder";
import { easeOutCubic, HANDOFF_EASE_SEC, handoffDistance, LOOK_AHEAD_M, LOOK_HEIGHT_FACTOR } from "./handoffMotion";

/** Metros por paso: un bamboleo por paso. */
const STRIDE_M = 0.75;
const LOOK_LAMBDA = 4;
const LOOK_AROUND_LAMBDA = 3;
/**
 * En la entrega la cámara queda quieta (STORYBOARD §8): el puntero está tocando
 * el ramo y el mensaje vive en el mundo; mirar alrededor lo sacaría del cuadro.
 */
const ENDING_LOOK_AROUND = 0.2;

interface Props {
  runtimeRef: RefObject<JourneyRuntime>;
  path: JourneyPath;
  config: JourneyConfig;
  reducedMotion: boolean;
}

/** Cámara en primera persona sobre la curva. Todo en refs, nada en estado. */
export function FirstPersonRig({ runtimeRef, path, config, reducedMotion }: Props) {
  const scratch = useRef({
    position: new Vector3(),
    look: new Vector3(),
    smoothLook: new Vector3(),
    end: new Vector3(),
    endTangent: new Vector3(),
    lastDistance: 0,
    phase: 0,
    yaw: 0,
    pitch: 0,
    seenReset: -1,
  });

  useFrame((state, delta) => {
    const r = runtimeRef.current;
    const s = scratch.current;
    const cam = state.camera;
    const dt = Math.min(delta, MAX_DELTA_SEC);
    const { eyeHeight, bobAmplitude, lookAroundDeg } = config.camera;
    const motion = reducedMotion ? 0 : 1;

    path.pointAt(1, s.end);
    path.tangentAt(1, s.endTangent);

    let distance: number;
    if (r.stage === "handoff" || r.stage === "bouquet") {
      const t = r.stage === "bouquet" ? 1 : Math.min(1, r.stageTime / HANDOFF_EASE_SEC);
      const extra = handoffDistance(path.length, config.timing.walkSec) * easeOutCubic(t);
      s.position.copy(s.end).addScaledVector(s.endTangent, extra);
      s.look.copy(s.end).addScaledVector(s.endTangent, extra + LOOK_AHEAD_M);
      distance = path.length + extra;
    } else {
      path.pointAt(r.progress, s.position);
      const ahead = r.progress + LOOK_AHEAD_M / path.length;
      if (ahead <= 1) path.pointAt(ahead, s.look);
      else s.look.copy(s.end).addScaledVector(s.endTangent, (ahead - 1) * path.length);
      distance = r.progress * path.length;
    }
    s.look.y = eyeHeight * LOOK_HEIGHT_FACTOR;

    if (r.resetCount !== s.seenReset) {
      s.seenReset = r.resetCount;
      s.lastDistance = distance;
      s.phase = 0;
      s.smoothLook.copy(s.look);
    }

    s.phase += ((distance - s.lastDistance) / STRIDE_M) * Math.PI;
    s.lastDistance = distance;
    r.distance = distance;
    r.stridePhase = s.phase;

    const bob = Math.sin(s.phase) * bobAmplitude * motion;
    const breathe = Math.sin(state.clock.elapsedTime * 0.9) * 0.008 * motion;
    cam.position.set(s.position.x, eyeHeight + bob + breathe, s.position.z);

    s.smoothLook.lerp(s.look, 1 - Math.exp(-LOOK_LAMBDA * dt));
    cam.lookAt(s.smoothLook);

    const ending = r.stage === "handoff" || r.stage === "bouquet";
    const maxRad = MathUtils.degToRad(lookAroundDeg) * motion * (ending ? ENDING_LOOK_AROUND : 1);
    s.yaw = MathUtils.damp(s.yaw, -state.pointer.x * maxRad, LOOK_AROUND_LAMBDA, dt);
    s.pitch = MathUtils.damp(s.pitch, state.pointer.y * maxRad * 0.5, LOOK_AROUND_LAMBDA, dt);
    cam.rotateY(s.yaw);
    cam.rotateX(s.pitch);
    cam.updateMatrixWorld();
  }, FRAME_ORDER.rig);

  return null;
}
