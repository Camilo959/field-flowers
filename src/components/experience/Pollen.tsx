"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type RefObject } from "react";
import { Color, FogExp2, MathUtils, Matrix4, SRGBColorSpace, Vector3 } from "three";
import { artFlowers } from "@/content/journey.config";
import { FLOWER_RECIPES } from "@/engine/flowers/registry";
import type { WindUniforms } from "@/engine/flowers/wind";
import { PICKUP_WINDOW, pickupSpots, plantedMatrix } from "@/engine/hand/choreography";
import type { JourneyPath } from "@/engine/pathCurve";
import {
  createPollenGeometry,
  createPollenMaterial,
  updatePollenMaterial,
  type PollenCounts,
  type PollenFrame,
} from "@/engine/pollen";
import { useDisposeOnChange } from "@/hooks/useDisposeOnChange";
import type { JourneyRuntime } from "@/hooks/useJourney";
import type { JourneyConfig } from "@/types/journey";
import { MAX_DELTA_SEC } from "./frameOrder";
import type { HandSeam } from "./hand/handSeam";

/** El halo aparece a esta distancia de la flor (m de cámara) y se apaga al saltar ella. */
const HALO_FROM_M = -30;
const HALO_FULL_M = -21;
/** Con `prefers-reduced-motion`: motas más lentas y menos ambiente. */
const REDUCED_SPEED = 0.4;
const REDUCED_AMBIENT = 0.5;
/** Ambiente del final (la config no lo define): algo menos que el último campo. */
const FINALE_AMBIENT = 0.75;

interface Props {
  runtimeRef: RefObject<JourneyRuntime>;
  config: JourneyConfig;
  path: JourneyPath;
  heightAt(x: number, z: number): number;
  wind: WindUniforms;
  seamRef: RefObject<HandSeam>;
  counts: PollenCounts;
  reducedMotion: boolean;
}

/**
 * Polen (H8): ambiente del campo, halo de la flor que toca y soplo del ramo.
 * Corre con el reloj del viento, así que en pausa sigue vivo (regla 7). Solo
 * escribe uniforms: nada de estado de React ni JS por mota.
 */
export function Pollen({ runtimeRef, config, path, heightAt, wind, seamRef, counts, reducedMotion }: Props) {
  const geometry = useMemo(() => createPollenGeometry(counts), [counts]);
  const material = useMemo(() => {
    // Componentes sRGB crudas: el material escribe sin tone mapping, como el cielo.
    const srgb = (hex: string) => {
      const { r, g, b } = new Color(hex).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
      return new Color(r, g, b);
    };
    return createPollenMaterial(srgb(artFlowers.daisyCenter), srgb(artFlowers.sunflower));
  }, []);
  const disposables = useMemo(() => [geometry, material], [geometry, material]);
  useDisposeOnChange(disposables);

  /** Cabeza de cada flor héroe plantada (mundo) y su distancia sobre el camino. */
  const halos = useMemo(() => {
    const m = new Matrix4();
    return pickupSpots(config.chapters).map((spot) => {
      plantedMatrix(spot, path, heightAt, m);
      const top = FLOWER_RECIPES[spot.flower].defaults.hero.height;
      return { at: spot.progress * path.length, head: new Vector3(0, top * 0.95, 0).applyMatrix4(m) };
    });
  }, [config.chapters, path, heightAt]);

  const live = useRef({
    seenReset: -1,
    frame: {
      time: 0,
      ambient: 0,
      halo: 0,
      haloPos: new Vector3(),
      bouquet: 0,
      bouquetPos: new Vector3(),
      burst: 0,
      motion: 1,
      fogDensity: 0,
    } satisfies PollenFrame,
  });

  useFrame(({ scene }, delta) => {
    const r = runtimeRef.current;
    const seam = seamRef.current;
    const l = live.current;
    const f = l.frame;
    const dt = Math.min(delta, MAX_DELTA_SEC);
    const snap = r.resetCount !== l.seenReset;
    l.seenReset = r.resetCount;
    const damp = (from: number, to: number, lambda: number) => (snap ? to : MathUtils.damp(from, to, lambda, dt));

    f.time = wind.uWindTime.value;
    f.motion = reducedMotion ? REDUCED_SPEED : 1;
    if (scene.fog instanceof FogExp2) f.fogDensity = scene.fog.density;

    // Ambiente: el del capítulo, que cambia con la misma calma que la atmósfera.
    const ending = r.stage === "handoff" || r.stage === "bouquet";
    const chapter = config.chapters[r.chapterIndex] ?? config.chapters[0];
    const base = ending ? FINALE_AMBIENT * (config.chapters.at(-1)?.ambient?.pollen ?? 0.5) : (chapter.ambient?.pollen ?? 0.5);
    f.ambient = damp(f.ambient, base * (reducedMotion ? REDUCED_AMBIENT : 1), 3 / config.timing.transitionSec);

    // Halo: la próxima flor héroe que el guante va a recoger.
    let halo = 0;
    if (r.stage === "walking" || r.stage === "hand" || r.stage === "intro") {
      for (const spot of halos) {
        const d = r.distance - spot.at;
        if (d < HALO_FROM_M || d > PICKUP_WINDOW.lift[1]) continue;
        halo =
          MathUtils.smoothstep(d, HALO_FROM_M, HALO_FULL_M) *
          (1 - MathUtils.smoothstep(d, PICKUP_WINDOW.lift[0] - 0.6, PICKUP_WINDOW.lift[1]));
        f.haloPos.copy(spot.head);
        break;
      }
    }
    f.halo = damp(f.halo, halo, 6);

    // Ramo: dónde está la cúpula y cuánto suelta.
    f.bouquet = damp(f.bouquet, ending && seam.gripSocket ? 1 : 0, 2);
    f.bouquetPos.copy(seam.bouquetCenter);
    f.burst = seam.pollenBurst * (reducedMotion ? 0.5 : 1);
    updatePollenMaterial(material, f);
  });

  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={10} dispose={null} />;
}
