"use client";

import { useFrame } from "@react-three/fiber";
import { useRef, type RefObject } from "react";
import { MathUtils, Vector3, type Group } from "three";
import type { JourneyRuntime } from "@/hooks/useJourney";
import type { JourneyStage, Vec3 } from "@/types/journey";
import { FRAME_ORDER, MAX_DELTA_SEC } from "./frameOrder";

/** Posición de la mano en el espacio de la cámara, por etapa. */
const HAND_SLOTS: Record<JourneyStage, Vec3> = {
  intro: [0, -0.12, -1.3], // flota delante, esperando
  hand: [0.3, -0.36, -0.85], // se acerca y "toma tu mano"
  walking: [0.42, -0.42, -1.0], // guía desde abajo a la derecha
  handoff: [0, -0.3, -0.95], // vuelve al centro para ofrecer
  bouquet: [0, -0.3, -0.95],
};
const HAND_LAMBDA = 3;
const BOUQUET_LAMBDA = 2.5;
/** En `handoff`, el ramo aparece pasada esta fracción de la etapa. */
const BOUQUET_APPEAR_AT = 0.4;

interface Props {
  runtimeRef: RefObject<JourneyRuntime>;
  gloveColor: string;
  /** Un color por capítulo: un tallo provisional de cada campo. */
  bouquetTints: readonly string[];
  handoffSec: number;
  reducedMotion: boolean;
}

/**
 * H2: esfera marfil en lugar del guante (H6) y un ramo de bloques en lugar de
 * las flores héroe (H7). Vive en el espacio de la cámara, guiada por refs.
 */
export function HandPlaceholder({ runtimeRef, gloveColor, bouquetTints, handoffSec, reducedMotion }: Props) {
  const groupRef = useRef<Group>(null);
  const bouquetRef = useRef<Group>(null);
  const scratch = useRef({ local: new Vector3(), target: new Vector3(), bouquet: 0, seenReset: -1 });

  useFrame((state, delta) => {
    const group = groupRef.current;
    const bouquet = bouquetRef.current;
    if (!group || !bouquet) return;
    const r = runtimeRef.current;
    const s = scratch.current;
    const dt = Math.min(delta, MAX_DELTA_SEC);

    s.target.fromArray(HAND_SLOTS[r.stage]);
    const showBouquet =
      r.stage === "bouquet" || (r.stage === "handoff" && r.stageTime > handoffSec * BOUQUET_APPEAR_AT);

    if (r.resetCount !== s.seenReset) {
      s.seenReset = r.resetCount;
      s.local.copy(s.target);
      s.bouquet = 0;
    }

    s.local.lerp(s.target, 1 - Math.exp(-HAND_LAMBDA * dt));
    s.bouquet = MathUtils.damp(s.bouquet, showBouquet ? 1 : 0, BOUQUET_LAMBDA, dt);

    // Flotación con el reloj real: sigue viva aunque el recorrido esté en pausa.
    const float = Math.sin(state.clock.elapsedTime * 1.6) * 0.025 * (reducedMotion ? 0.3 : 1);
    group.position.set(s.local.x, s.local.y + float, s.local.z).applyMatrix4(state.camera.matrixWorld);
    group.quaternion.copy(state.camera.quaternion);

    bouquet.scale.setScalar(Math.max(s.bouquet, 0.0001));
    bouquet.visible = s.bouquet > 0.01;
  }, FRAME_ORDER.hand);

  return (
    <group ref={groupRef}>
      <mesh>
        <icosahedronGeometry args={[0.12, 1]} />
        <meshStandardMaterial color={gloveColor} flatShading />
      </mesh>
      <group ref={bouquetRef} position={[0, 0.1, 0]} visible={false}>
        {bouquetTints.map((tint, i) => {
          const spread = (i - (bouquetTints.length - 1) / 2) * 0.35;
          return (
            <mesh key={i} position={[spread * 0.18, 0.12, 0]} rotation-z={-spread}>
              <boxGeometry args={[0.05, 0.24, 0.05]} />
              <meshStandardMaterial color={tint} flatShading />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}
