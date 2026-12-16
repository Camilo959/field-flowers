"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { MeshStandardMaterial } from "three";
import type { LiveAtmosphere } from "@/engine/atmosphere";

/** Lado del plano: la niebla lo esconde mucho antes del borde. */
const GROUND_SIZE = 440;

interface Props {
  live: LiveAtmosphere;
  center: readonly [number, number];
}

export function Ground({ live, center }: Props) {
  const materialRef = useRef<MeshStandardMaterial>(null);

  useFrame(() => {
    materialRef.current?.color.copy(live.ground);
  });

  return (
    <mesh rotation-x={-Math.PI / 2} position={[center[0], 0, center[1]]} receiveShadow>
      <planeGeometry args={[GROUND_SIZE, GROUND_SIZE]} />
      <meshStandardMaterial ref={materialRef} flatShading />
    </mesh>
  );
}
