"use client";

import { Canvas } from "@react-three/fiber";
import { useMemo, useState, type RefObject } from "react";
import { Color, Vector3 } from "three";
import { artFlowers, journey } from "@/content/journey.config";
import { createLiveAtmosphere } from "@/engine/atmosphere";
import { createJourneyPath } from "@/engine/pathCurve";
import { createWindUniforms } from "@/engine/flowers/wind";
import { detectTier, TIER_SETTINGS, tierOverride } from "@/engine/quality";
import type { ExclusionCircle } from "@/engine/scatter";
import { createWorldShading } from "@/engine/shading/worldShading";
import { JOURNEY_LIGHT_DIRECTION, JOURNEY_SUN_DIRECTION } from "@/engine/sun";
import { createTerrain } from "@/engine/terrain";
import type { JourneyActions, JourneyRuntime } from "@/hooks/useJourney";
import { AtmosphereDriver } from "./AtmosphereDriver";
import { DebugProbe } from "./DebugProbe";
import { Field } from "./Field";
import { FirstPersonRig } from "./FirstPersonRig";
import { Ground } from "./Ground";
import { HandPlaceholder } from "./HandPlaceholder";
import { handoffDistance } from "./handoffMotion";
import { JourneyDirector } from "./JourneyDirector";
import { Lighting } from "./Lighting";
import { Path } from "./Path";
import { TONE_MAPPING } from "./renderSettings";
import { Sky } from "./Sky";
import { WindClock } from "./WindClock";

const CAMERA_FAR = 220;
/** Radio del claro final, libre de flores. */
const CLEARING_RADIUS_M = 5;

export interface FlowerJourneyProps {
  runtimeRef: RefObject<JourneyRuntime>;
  actions: JourneyActions;
  reducedMotion: boolean;
  /** Solo con `?debug`. */
  debugPanelRef: RefObject<HTMLPreElement | null> | null;
}

/** Mundo 3D. Se carga solo en cliente (`dynamic(..., { ssr: false })`). */
export default function FlowerJourney({ runtimeRef, actions, reducedMotion, debugPanelRef }: FlowerJourneyProps) {
  const [tier] = useState(
    () =>
      tierOverride(window.location.search) ??
      detectTier({
        coarsePointer: window.matchMedia("(pointer: coarse)").matches,
        cores: navigator.hardwareConcurrency || 4,
      }),
  );
  const settings = TIER_SETTINGS[tier];
  const [live] = useState(() => createLiveAtmosphere(journey.chapters[0].atmosphere));
  /** Un único uniform de tiempo para el viento de todos los campos. */
  const [wind] = useState(createWindUniforms);
  /** Uniforms del sombreado del mundo: resplandor, tinte de sombra (D-047). */
  const [shading] = useState(createWorldShading);
  const reference = journey.chapters[0].atmosphere;

  const world = useMemo(() => {
    const path = createJourneyPath(journey.path.controlPoints);
    const end = path.pointAt(1, new Vector3());
    const tangent = path.tangentAt(1, new Vector3());
    const stop = handoffDistance(path.length, journey.timing.walkSec);
    const center = end.clone().addScaledVector(tangent, stop + 1.5);
    const clearing: ExclusionCircle = { x: center.x, z: center.z, radius: CLEARING_RADIUS_M };
    const terrain = createTerrain({
      path,
      clearing,
      ground: new Color(reference.ground),
      leaf: new Color(artFlowers.leaf),
      dry: new Color(reference.path),
      regions: journey.chapters.map((chapter) => ({ range: chapter.range, petal: new Color(artFlowers[chapter.flower]) })),
    });
    return { path, clearing, exclude: [clearing], terrain };
  }, [reference.ground, reference.path]);

  const bouquetTints = journey.chapters.map((chapter) => artFlowers[chapter.flower]);

  return (
    <Canvas
      style={{ position: "absolute", inset: 0 }}
      shadows={settings.shadowMapSize > 0 ? "percentage" : false}
      dpr={[1, settings.maxPixelRatio]}
      camera={{
        fov: journey.camera.fov,
        near: 0.1,
        far: CAMERA_FAR,
        position: [0, journey.camera.eyeHeight, 0],
      }}
      gl={{ antialias: true, powerPreference: "high-performance", toneMapping: TONE_MAPPING }}
    >
      <JourneyDirector runtimeRef={runtimeRef} actions={actions} config={journey} />
      <AtmosphereDriver runtimeRef={runtimeRef} live={live} config={journey} />
      <FirstPersonRig runtimeRef={runtimeRef} path={world.path} config={journey} reducedMotion={reducedMotion} />
      <WindClock wind={wind} runtimeRef={runtimeRef} gustSec={journey.timing.transitionSec} />

      <Sky live={live} sunDirection={JOURNEY_SUN_DIRECTION} shading={shading} glowReference={reference.sunIntensity} />
      <Lighting live={live} shadowMapSize={settings.shadowMapSize} lightDirection={JOURNEY_LIGHT_DIRECTION} shading={shading} />
      <Ground live={live} shading={shading} terrain={world.terrain} />
      <Path
        path={world.path}
        live={live}
        shading={shading}
        clearing={world.clearing}
        terrain={world.terrain}
        reference={reference}
      />
      {journey.chapters.map((chapter) => (
        <Field
          key={chapter.id}
          path={world.path}
          chapter={chapter}
          multiplier={settings.flowerMultiplier}
          exclude={world.exclude}
          wind={wind}
          shading={shading}
          heightAt={world.terrain.heightAt}
          reducedMotion={reducedMotion}
        />
      ))}

      <HandPlaceholder
        runtimeRef={runtimeRef}
        gloveColor={journey.glove.color}
        bouquetTints={bouquetTints}
        handoffSec={journey.timing.handoffSec}
        reducedMotion={reducedMotion}
      />

      {debugPanelRef && (
        <DebugProbe runtimeRef={runtimeRef} panelRef={debugPanelRef} tier={tier} pathLength={world.path.length} />
      )}
    </Canvas>
  );
}
