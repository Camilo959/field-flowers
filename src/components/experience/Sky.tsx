"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { Color, FogExp2, SphereGeometry, type Mesh, type Vector3 } from "three";
import { deriveSunGlow, type LiveAtmosphere } from "@/engine/atmosphere";
import { createSkyMaterial, deriveHorizonFog, updateSkyMaterial, type CloudOctaves } from "@/engine/shading/sky";
import type { WorldShading } from "@/engine/shading/worldShading";
import { useDisposeOnChange } from "@/hooks/useDisposeOnChange";

/** Radio de la cúpula: dentro del `far` de la cámara (220 m), siempre centrada en ella. */
const SKY_RADIUS_M = 200;
/** Fuerza del resplandor del sol en la bruma (cielo y niebla). */
const GLOW_STRENGTH = 0.8;

interface Props {
  live: LiveAtmosphere;
  /** Unitario, hacia el disco solar. */
  sunDirection: Readonly<Vector3>;
  shading: WorldShading;
  /** `sunIntensity` con la que el resplandor vale `GLOW_STRENGTH` (la del capítulo 1). */
  glowReference: number;
  /** Octavas de las nubes: 2 en `low` (D-083). */
  cloudOctaves?: CloudOctaves;
  /** Dirección que se deja sin nubes (título de la intro y mensaje final). El `/lab` no la pasa. */
  clearDirection?: Readonly<Vector3>;
}

/**
 * Cielo procedural (H5; pulido 1): cúpula con degradado de 3 paradas, bruma,
 * sol con halo y rayos, y nubes (`engine/shading/sky`). Mantiene la niebla exponencial de la escena y los
 * uniforms del resplandor que comparten los materiales del mundo.
 */
export function Sky({ live, sunDirection, shading, glowReference, cloudOctaves = 3, clearDirection }: Props) {
  const meshRef = useRef<Mesh>(null);
  const geometry = useMemo(() => new SphereGeometry(SKY_RADIUS_M, 48, 24), []);
  const material = useMemo(
    () => createSkyMaterial(shading, { cloudOctaves, clearDirection }),
    [shading, cloudOctaves, clearDirection],
  );
  // Dentro del Canvas (D-037), al cambiar y al desmontar (regla 9).
  const geometries = useMemo(() => [geometry], [geometry]);
  const materials = useMemo(() => [material], [material]);
  useDisposeOnChange(geometries);
  useDisposeOnChange(materials);

  /** Niebla efectiva, la misma que usa el cielo en el horizonte (D-079). */
  const fog = useMemo(() => new Color(), []);

  useFrame(({ scene, camera }) => {
    meshRef.current?.position.copy(camera.position);
    updateSkyMaterial(material, live, live.sunIntensity / glowReference);
    shading.uSunDir.value.copy(sunDirection);
    deriveSunGlow(live, shading.uSunGlow.value, GLOW_STRENGTH, glowReference);
    // El fondo solo se ve antes de que compile la cúpula: color de la niebla.
    deriveHorizonFog(live, fog);
    if (scene.background instanceof Color) scene.background.copy(fog);
    if (scene.fog instanceof FogExp2) {
      scene.fog.color.copy(fog);
      scene.fog.density = live.fogDensity;
    }
  });

  return (
    <>
      <color attach="background" args={[live.fog]} />
      <fogExp2 attach="fog" args={[live.fog, live.fogDensity]} />
      <mesh
        ref={meshRef}
        geometry={geometry}
        material={material}
        frustumCulled={false}
        // Después de todo lo opaco (orden 0), con la prueba de profundidad: el
        // shader del cielo no corre bajo el terreno ni las montañas.
        renderOrder={1000}
        dispose={null}
      />
    </>
  );
}
