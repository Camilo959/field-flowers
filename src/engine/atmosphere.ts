import { Color } from "three";
import type { Atmosphere } from "@/types/journey";

/** Atmósfera "viva": la que se ve en este frame, interpolada hacia un objetivo. */
export interface LiveAtmosphere {
  skyTop: Color;
  skyHorizon: Color;
  sun: Color;
  fog: Color;
  ground: Color;
  path: Color;
  shadowTint: Color;
  fogDensity: number;
  sunIntensity: number;
  ambientIntensity: number;
}

const COLOR_KEYS = ["skyTop", "skyHorizon", "sun", "fog", "ground", "path", "shadowTint"] as const;
const NUMBER_KEYS = ["fogDensity", "sunIntensity", "ambientIntensity"] as const;

const scratch = new Color();

export function createLiveAtmosphere(source: Atmosphere): LiveAtmosphere {
  return {
    skyTop: new Color(source.skyTop),
    skyHorizon: new Color(source.skyHorizon),
    sun: new Color(source.sun),
    fog: new Color(source.fog),
    ground: new Color(source.ground),
    path: new Color(source.path),
    shadowTint: new Color(source.shadowTint),
    fogDensity: source.fogDensity,
    sunIntensity: source.sunIntensity,
    ambientIntensity: source.ambientIntensity,
  };
}

export function snapLiveAtmosphere(live: LiveAtmosphere, target: Atmosphere): void {
  for (const key of COLOR_KEYS) live[key].set(target[key]);
  for (const key of NUMBER_KEYS) live[key] = target[key];
}

/**
 * Interpolación exponencial: llega a ~95 % del objetivo en `durationSec`.
 * Independiente del framerate.
 */
export function dampLiveAtmosphere(
  live: LiveAtmosphere,
  target: Atmosphere,
  deltaSec: number,
  durationSec: number,
): void {
  const k = 1 - Math.exp((-3 * deltaSec) / durationSec);
  for (const key of COLOR_KEYS) live[key].lerp(scratch.set(target[key]), k);
  for (const key of NUMBER_KEYS) live[key] += (target[key] - live[key]) * k;
}
