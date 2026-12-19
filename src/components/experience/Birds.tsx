"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState, type RefObject } from "react";
import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, MathUtils, type Vector3 } from "three";
import type { LiveAtmosphere } from "@/engine/atmosphere";
import { BIRD_TRIANGLE_BUDGET, birdTriangles, createBirdShape, flocksForTier, layoutBirds, scheduleFlocks } from "@/engine/birds";
import { debugBirds } from "@/engine/debugParams";
import type { WindUniforms } from "@/engine/flowers/wind";
import { createBirdMaterial, setBirdTimeOffset, updateBirdMaterial, type BirdFrame } from "@/engine/shading/birds";
import { useDisposeOnChange } from "@/hooks/useDisposeOnChange";
import type { JourneyRuntime } from "@/hooks/useJourney";
import type { BirdsConfig, QualityTier } from "@/types/journey";
import { MAX_DELTA_SEC } from "./frameOrder";

/** Velocidad de los fundidos de etapa (como el polen): la zona del texto y el final. */
const STAGE_LAMBDA = 1.5;
/** `?debug&birds=k`: segundos hasta que esa bandada empieza a cruzar (sin `:u`). */
const DEBUG_LEAD_SEC = 2;
/** Frames seguidos de < 50 ms antes de colocar la bandada de debug. */
const DEBUG_SMOOTH_FRAMES = 30;

interface Props {
  runtimeRef: RefObject<JourneyRuntime>;
  config: BirdsConfig;
  tier: QualityTier;
  live: LiveAtmosphere;
  wind: WindUniforms;
  eyeHeight: number;
  reducedMotion: boolean;
  /** Dirección del título y del mensaje: los pájaros no pasan por ahí. */
  clearDirection: Readonly<Vector3>;
}

/**
 * Pájaros lejanos (Pulido 4): todas las bandadas en un `InstancedMesh`, una
 * draw call y ≤ 2 triángulos por pájaro, sin sombras. Vuelan en el vertex
 * shader con el reloj del viento: en pausa siguen (regla 7). Aquí solo se
 * escriben uniforms.
 */
export function Birds({ runtimeRef, config, tier, live, wind, eyeHeight, reducedMotion, clearDirection }: Props) {
  const flocks = useMemo(() => flocksForTier(config, tier), [config, tier]);
  if (process.env.NODE_ENV !== "production" && birdTriangles(flocks) >= BIRD_TRIANGLE_BUDGET) {
    throw new Error(`Pájaros: ${birdTriangles(flocks)} triángulos, el presupuesto es < ${BIRD_TRIANGLE_BUDGET}`);
  }
  const motion = reducedMotion ? config.reducedMotion : { speed: 1, flap: 1 };
  const schedule = useMemo(() => scheduleFlocks(flocks, config, motion.speed), [flocks, config, motion.speed]);

  const geometry = useMemo(() => {
    const shape = createBirdShape();
    const layout = layoutBirds(flocks, config);
    const mesh = new BufferGeometry();
    mesh.setAttribute("position", new BufferAttribute(shape.positions, 3));
    mesh.setAttribute("aWing", new BufferAttribute(shape.wing, 1));
    mesh.setIndex(new BufferAttribute(shape.indices, 1));
    mesh.setAttribute("aBird", new InstancedBufferAttribute(layout.bird, 4));
    mesh.setAttribute("aForm", new InstancedBufferAttribute(layout.form, 3));
    return { mesh, count: layout.count };
  }, [flocks, config]);
  const material = useMemo(
    () => createBirdMaterial({ windTime: wind.uWindTime, schedule, config, eyeHeight, flap: motion.flap, clearDirection }),
    [wind, schedule, config, eyeHeight, motion.flap, clearDirection],
  );
  // Dentro del Canvas (D-037), al cambiar y al desmontar (regla 9).
  const geometries = useMemo(() => [geometry.mesh], [geometry]);
  const materials = useMemo(() => [material], [material]);
  useDisposeOnChange(geometries);
  useDisposeOnChange(materials);

  const [debug] = useState(() => debugBirds(window.location.search));
  const state = useRef({ seenReset: -1, debugDone: false, smooth: 0, frame: { clear: 1, ending: 0 } satisfies BirdFrame });

  useFrame((_, delta) => {
    const r = runtimeRef.current;
    const s = state.current;
    const dt = Math.min(delta, MAX_DELTA_SEC);
    const snap = r.resetCount !== s.seenReset;
    s.seenReset = r.resetCount;
    const damp = (from: number, to: number) => (snap ? to : MathUtils.damp(from, to, STAGE_LAMBDA, dt));
    const ending = r.stage === "handoff" || r.stage === "bouquet";
    // Hay texto en el cielo en la intro (título) y en el final (mensaje).
    s.frame.clear = damp(s.frame.clear, r.stage === "walking" ? 0 : 1);
    s.frame.ending = damp(s.frame.ending, ending ? 1 : 0);
    updateBirdMaterial(material, live, schedule, config, s.frame);

    // Debug: se coloca cuando el render ya va fluido (tras precompilar y cargar),
    // así la bandada está donde se pidió al capturar.
    s.smooth = delta < 0.05 ? s.smooth + 1 : 0;
    if (!s.debugDone && debug && s.smooth >= DEBUG_SMOOTH_FRAMES) {
      s.debugDone = true;
      const slot = schedule.flocks[debug.flock];
      if (slot) {
        // Tiempo del shader que corresponde a «ahora»: el inicio de su ranura, más o menos.
        const at = debug.at === null ? slot.start - DEBUG_LEAD_SEC : slot.start + debug.at * slot.duration;
        setBirdTimeOffset(material, at - wind.uWindTime.value);
      }
    }
  });

  if (geometry.count === 0) return null;
  // Vuelan en el vertex shader: el culling de three no sabría dónde están.
  // Transparentes, antes del polen (10) y del mensaje: se mezclan con lo que
  // tienen detrás (cielo, nubes o montaña).
  return (
    <instancedMesh
      args={[geometry.mesh, material, geometry.count]}
      frustumCulled={false}
      renderOrder={5}
      dispose={null}
    />
  );
}
