"use client";

import { PerformanceMonitor } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { useCallback, useMemo, useRef, useState, type RefObject } from "react";
import { Color, MathUtils, Vector3 } from "three";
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
import { debugHideMessageFill } from "@/engine/debugParams";
import { AtmosphereDriver } from "./AtmosphereDriver";
import { Birds } from "./Birds";
import { Bouquet } from "./bouquet/Bouquet";
import { MESSAGE_ELEVATION_DEG, SkyMessage, type MessageBox } from "./bouquet/SkyMessage";
import { DebugProbe } from "./DebugProbe";
import { Field } from "./Field";
import { FirstPersonRig } from "./FirstPersonRig";
import { Ground } from "./Ground";
import { createHandSeam, type HandSeam } from "./hand/handSeam";
import { JourneyHand } from "./hand/JourneyHand";
import { handoffDistance } from "./handoffMotion";
import { JourneyDirector } from "./JourneyDirector";
import { Lighting } from "./Lighting";
import { Mountains } from "./Mountains";
import { Path } from "./Path";
import { Pollen } from "./Pollen";
import { Precompile } from "./Precompile";
import { TONE_MAPPING } from "./renderSettings";
import { Sky } from "./Sky";
import { WindClock } from "./WindClock";

const CAMERA_FAR = 220;
/** Bajada en caliente (H9, D-077): solo el `pixelRatio`, de a 0.25, hasta 1. */
const DPR_STEP = 0.25;
/** Radio del claro final, libre de flores. */
const CLEARING_RADIUS_M = 5;

export interface FlowerJourneyProps {
  runtimeRef: RefObject<JourneyRuntime>;
  actions: JourneyActions;
  reducedMotion: boolean;
  /** Solo con `?debug`. */
  debugPanelRef: RefObject<HTMLPreElement | null> | null;
  /** Una vez, con todos los programas compilados (H9): la intro deja de esperar. */
  onReady?: () => void;
}

/** Mundo 3D. Se carga solo en cliente (`dynamic(..., { ssr: false })`). */
export default function FlowerJourney({ runtimeRef, actions, reducedMotion, debugPanelRef, onReady }: FlowerJourneyProps) {
  const [tier] = useState(
    () =>
      tierOverride(window.location.search) ??
      detectTier({
        coarsePointer: window.matchMedia("(pointer: coarse)").matches,
        cores: navigator.hardwareConcurrency || 4,
      }),
  );
  const settings = TIER_SETTINGS[tier];
  /**
   * Techo del `pixelRatio`. Baja si el FPS cae de forma sostenida; el tier (y con
   * él las flores y las sombras) no cambia en caliente: reconstruir los campos
   * costaría más tirones de los que ahorra. Es estado de React, pero solo cambia
   * en esas bajadas, nunca por frame.
   */
  const [maxDpr, setMaxDpr] = useState(settings.maxPixelRatio);
  const lowerDpr = useCallback(() => setMaxDpr((current) => Math.max(1, current - DPR_STEP)), []);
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
    const leaf = new Color(artFlowers.leaf);
    const terrain = createTerrain({
      path,
      clearing,
      ground: new Color(reference.ground),
      leaf,
      dry: new Color(reference.path),
      regions: journey.chapters.map((chapter) => ({ range: chapter.range, petal: new Color(artFlowers[chapter.flower]) })),
    });
    // Hueco sin nubes (D-083): el título de la intro y el mensaje final están a
    // la misma altura (~17°) y el camino empieza y acaba mirando casi igual
    // (−Z): un solo hueco, en el rumbo medio, sirve a los dos.
    const start = path.tangentAt(0, new Vector3());
    const textDirection = new Vector3(start.x + tangent.x, 0, start.z + tangent.z)
      .normalize()
      .setY(Math.tan(MathUtils.degToRad(MESSAGE_ELEVATION_DEG)))
      .normalize();
    return { path, clearing, exclude: [clearing], terrain, textDirection, leaf };
  }, [reference.ground, reference.path]);

  /** Costura mano ↔ ramo ↔ polen: anclajes, flores recogidas y cómo se toca el ramo. */
  const seamRef = useRef<HandSeam>(createHandSeam());
  const messageBoxRef = useRef<MessageBox | null>(null);
  const [hideMessageFill] = useState(() => debugHideMessageFill(window.location.search));

  return (
    <Canvas
      style={{ position: "absolute", inset: 0 }}
      shadows={settings.shadowMapSize > 0 ? "percentage" : false}
      dpr={[1, maxDpr]}
      camera={{
        fov: journey.camera.fov,
        near: 0.1,
        far: CAMERA_FAR,
        position: [0, journey.camera.eyeHeight, 0],
      }}
      gl={{ antialias: true, powerPreference: "high-performance", toneMapping: TONE_MAPPING }}
    >
      <PerformanceMonitor onDecline={lowerDpr} flipflops={3} onFallback={() => setMaxDpr(1)} />
      <JourneyDirector runtimeRef={runtimeRef} actions={actions} config={journey} />
      <AtmosphereDriver runtimeRef={runtimeRef} live={live} config={journey} />
      <FirstPersonRig runtimeRef={runtimeRef} path={world.path} config={journey} reducedMotion={reducedMotion} />
      <WindClock wind={wind} runtimeRef={runtimeRef} gustSec={journey.timing.transitionSec} />

      <Sky
        live={live}
        sunDirection={JOURNEY_SUN_DIRECTION}
        shading={shading}
        glowReference={reference.sunIntensity}
        cloudOctaves={tier === "low" ? 2 : 3}
        clearDirection={world.textDirection}
      />
      <Mountains live={live} shading={shading} eyeHeight={journey.camera.eyeHeight} leaf={world.leaf} />
      <Birds
        runtimeRef={runtimeRef}
        config={journey.birds}
        tier={tier}
        live={live}
        wind={wind}
        eyeHeight={journey.camera.eyeHeight}
        reducedMotion={reducedMotion}
        clearDirection={world.textDirection}
      />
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
          castShadow={settings.shadowMapSize > 0 && settings.flowerShadows}
        />
      ))}

      <JourneyHand
        runtimeRef={runtimeRef}
        path={world.path}
        config={journey}
        shading={shading}
        wind={wind}
        heightAt={world.terrain.heightAt}
        castShadow={settings.shadowMapSize > 0}
        reducedMotion={reducedMotion}
        seamRef={seamRef}
      />
      <Bouquet
        runtimeRef={runtimeRef}
        config={journey}
        shading={shading}
        wind={wind}
        seamRef={seamRef}
        reducedMotion={reducedMotion}
      />
      <Pollen
        runtimeRef={runtimeRef}
        config={journey}
        path={world.path}
        heightAt={world.terrain.heightAt}
        wind={wind}
        seamRef={seamRef}
        counts={settings.pollen}
        reducedMotion={reducedMotion}
      />
      <SkyMessage
        runtimeRef={runtimeRef}
        config={journey}
        path={world.path}
        reducedMotion={reducedMotion}
        hideFill={hideMessageFill}
        boxRef={debugPanelRef ? messageBoxRef : null}
      />

      {/* Último del árbol: precompila tras los demás `useFrame`. */}
      <Precompile shadows={settings.shadowMapSize > 0} onReady={onReady} />

      {debugPanelRef && (
        <DebugProbe
          runtimeRef={runtimeRef}
          panelRef={debugPanelRef}
          tier={tier}
          pathLength={world.path.length}
          messageBoxRef={messageBoxRef}
        />
      )}
    </Canvas>
  );
}
