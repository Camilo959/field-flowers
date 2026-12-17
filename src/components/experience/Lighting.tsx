"use client";

import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import { Vector3, type DirectionalLight, type HemisphereLight, type OrthographicCamera } from "three";
import { deriveFill, deriveShadowHue, type LiveAtmosphere } from "@/engine/atmosphere";
import { setShadowTintAmount, type WorldShading } from "@/engine/shading/worldShading";

/** Distancia de la luz a su objetivo, a lo largo de la dirección del sol. */
const SUN_DISTANCE_M = 45;
/** Radio (m) de suelo alrededor del foco que recibe sombra: sigue a la cámara (regla 5). */
const SHADOW_REACH_M = 16;
/** Altura máxima de lo que proyecta sombra (girasol con su escala máxima, con margen). */
const SHADOW_CASTER_HEIGHT_M = 3;
/**
 * El frustum se centra por delante de la cámara, en la dirección de la mirada:
 * no se gastan triángulos ni texels de sombra en lo que queda detrás (D-047).
 */
const SHADOW_AHEAD_M = 12;
/**
 * `ambientIntensity` × esto. Desde three r155 la luz directa y la indirecta pasan
 * por el mismo Lambert (÷π). Con esta ganancia, el relleno que recibe el suelo
 * a la sombra es ~⅓–½ del suelo al sol en todos los capítulos: sombras legibles
 * que no caen a negro (D-046).
 */
const FILL_GAIN = Math.PI * 0.55;
/** Cuánto gira la sombra proyectada hacia el matiz de `shadowTint`. */
const SHADOW_TINT_AMOUNT = 0.18;

interface Props {
  live: LiveAtmosphere;
  shadowMapSize: 0 | 1024 | 2048;
  /** Unitario, hacia el sol. El `/lab` lo gira; el recorrido usa el de `engine/sun`. */
  lightDirection: Readonly<Vector3>;
  shading: WorldShading;
}

/** Una direccional (sol) y una hemisférica (relleno frío + rebote): PERFORMANCE.md. */
export function Lighting({ live, shadowMapSize, lightDirection, shading }: Props) {
  const sunRef = useRef<DirectionalLight>(null);
  const hemiRef = useRef<HemisphereLight>(null);
  const scratch = useRef({ forward: new Vector3(), focus: new Vector3() });
  const castShadow = shadowMapSize > 0;

  // Caja de sombras ajustada al suelo que la recibe (D-047). Con el sol bajo y de
  // frente, una caja cúbica se alinea con el camino y mete en el pase de sombras
  // ~80 m de flores; esta cubre el disco de `SHADOW_REACH_M` más lo que puede
  // proyectar sombra sobre él desde el lado del sol, y nada más.
  useLayoutEffect(() => {
    const sun = sunRef.current;
    if (!sun) return;
    fitShadowCamera(sun.shadow.camera, lightDirection);
  }, [lightDirection]);

  useFrame(({ camera }) => {
    const sun = sunRef.current;
    const hemi = hemiRef.current;
    if (!sun || !hemi) return;
    const { forward, focus } = scratch.current;

    camera.getWorldDirection(forward);
    forward.y = 0;
    if (forward.lengthSq() < 1e-6) forward.set(0, 0, -1);
    forward.normalize();
    focus.copy(camera.position).addScaledVector(forward, SHADOW_AHEAD_M);
    focus.y = 0;
    sun.target.position.copy(focus);
    sun.target.updateMatrixWorld();
    sun.position.copy(focus).addScaledVector(lightDirection, SUN_DISTANCE_M);
    sun.color.copy(live.sun);
    sun.intensity = live.sunIntensity;

    deriveFill(live, hemi.color, hemi.groundColor);
    hemi.intensity = live.ambientIntensity * FILL_GAIN;

    deriveShadowHue(live, shading.uShadowTint.value);
    setShadowTintAmount(shading, castShadow ? SHADOW_TINT_AMOUNT : 0);
  });

  return (
    <>
      <hemisphereLight ref={hemiRef} />
      <directionalLight
        ref={sunRef}
        castShadow={castShadow}
        shadow-mapSize={[shadowMapSize || 512, shadowMapSize || 512]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
    </>
  );
}

/**
 * En el espacio de la luz, un punto del suelo a `a` m del foco hacia el sol queda
 * a `−a·sen e` en vertical y a `D − a·cos e` de profundidad; una altura `y` suma
 * `y·cos e` y resta `y·sen e`. La caja cubre el suelo en ±R y, del lado del sol,
 * lo que cabe en la sombra más larga (`H / tan e`).
 */
function fitShadowCamera(camera: OrthographicCamera, lightDirection: Readonly<Vector3>): void {
  const sin = Math.min(Math.max(lightDirection.y, 0.05), 1);
  const cos = Math.sqrt(1 - sin * sin);
  const reachTowardSun = SHADOW_REACH_M + SHADOW_CASTER_HEIGHT_M * (cos / sin);
  camera.left = -SHADOW_REACH_M;
  camera.right = SHADOW_REACH_M;
  camera.top = reachTowardSun * sin + SHADOW_CASTER_HEIGHT_M * cos;
  camera.bottom = -SHADOW_REACH_M * sin - 1;
  camera.near = Math.max(0.5, SUN_DISTANCE_M - reachTowardSun * cos - SHADOW_CASTER_HEIGHT_M * sin - 1);
  camera.far = SUN_DISTANCE_M + SHADOW_REACH_M * cos + 1;
  camera.updateProjectionMatrix();
}
