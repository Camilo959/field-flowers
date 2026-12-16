"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { Vector3, type DirectionalLight, type HemisphereLight } from "three";
import type { LiveAtmosphere } from "@/engine/atmosphere";

/** Sol bajo a la izquierda, un poco por detrás: ilumina lo que ve la cámara. H5 lo afina. */
export const SUN_OFFSET = new Vector3(-26, 16, 6);
/** Medio lado del frustum de sombras: pequeño, sigue a la cámara (regla 5). */
const SHADOW_HALF_SIZE = 22;

interface Props {
  live: LiveAtmosphere;
  shadowMapSize: 0 | 1024 | 2048;
  /** Posición del sol respecto a la cámara. El `/lab` la gira; el recorrido usa la de serie. */
  sunOffset?: Vector3;
}

export function Lighting({ live, shadowMapSize, sunOffset = SUN_OFFSET }: Props) {
  const sunRef = useRef<DirectionalLight>(null);
  const hemiRef = useRef<HemisphereLight>(null);

  useFrame(({ camera }) => {
    const sun = sunRef.current;
    const hemi = hemiRef.current;
    if (!sun || !hemi) return;
    sun.position.copy(camera.position).add(sunOffset);
    sun.target.position.copy(camera.position);
    sun.target.updateMatrixWorld();
    sun.color.copy(live.sun);
    sun.intensity = live.sunIntensity;
    // El relleno del suelo es el tinte de sombra: sombras ciruela, nunca negras.
    hemi.color.copy(live.skyHorizon);
    hemi.groundColor.copy(live.shadowTint);
    hemi.intensity = live.ambientIntensity;
  });

  const castShadow = shadowMapSize > 0;
  return (
    <>
      <hemisphereLight ref={hemiRef} />
      <directionalLight
        ref={sunRef}
        castShadow={castShadow}
        shadow-mapSize={[shadowMapSize || 512, shadowMapSize || 512]}
        shadow-camera-left={-SHADOW_HALF_SIZE}
        shadow-camera-right={SHADOW_HALF_SIZE}
        shadow-camera-top={SHADOW_HALF_SIZE}
        shadow-camera-bottom={-SHADOW_HALF_SIZE}
        shadow-camera-near={1}
        shadow-camera-far={90}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
    </>
  );
}
