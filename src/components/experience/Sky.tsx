"use client";

import { useFrame } from "@react-three/fiber";
import { Color, FogExp2 } from "three";
import type { LiveAtmosphere } from "@/engine/atmosphere";

interface Props {
  live: LiveAtmosphere;
}

/**
 * Blockout: fondo = color de niebla, para que el mundo se funda.
 * H5 lo sustituye por el cielo procedural (2 paradas + disco solar).
 */
export function Sky({ live }: Props) {
  useFrame(({ scene }) => {
    if (scene.background instanceof Color) scene.background.copy(live.fog);
    if (scene.fog instanceof FogExp2) {
      scene.fog.color.copy(live.fog);
      scene.fog.density = live.fogDensity;
    }
  });

  return (
    <>
      <color attach="background" args={[live.fog]} />
      <fogExp2 attach="fog" args={[live.fog, live.fogDensity]} />
    </>
  );
}
