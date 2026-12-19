import { Color, SRGBColorSpace } from "three";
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

// ---------------------------------------------------------------------------
// Tonos derivados de la luz (H5, D-047). No son colores nuevos: mezclas y
// escalas de los tokens de la atmósfera viva, recalculadas cada frame para que
// la transición entre capítulos las arrastre.
// ---------------------------------------------------------------------------

/** Neutro matemático para desaturar (no es un color de la paleta). */
const NEUTRAL = new Color(1, 1, 1);
const SRGB_SCRATCH = new Color();

/** Mismo matiz y saturación, con el canal mayor a 1 (componentes lineales). */
export function toFullValue(color: Color): Color {
  const max = Math.max(color.r, color.g, color.b, 1e-6);
  return color.multiplyScalar(1 / max);
}

export interface FillLook {
  /** Cuánto `shadowTint` entra en el relleno del cielo (el resto es `skyTop`). */
  shadowMix: number;
  /** Desaturación del relleno del cielo: la bóveda entera es menos saturada que el cenit. */
  skyWhiten: number;
  /** Desaturación del rebote del suelo. */
  bounceWhiten: number;
  /** Fuerza del rebote respecto al cielo (albedo medio del suelo). */
  bounceLevel: number;
}

export const FILL_LOOK: FillLook = {
  shadowMix: 0.4,
  skyWhiten: 0.62,
  bounceWhiten: 0.4,
  bounceLevel: 0.45,
};

/**
 * Colores de la hemisférica: arriba, relleno frío del cielo (cenit + tinte de
 * sombra, a valor pleno y desaturado: R≈G<B, así el amarillo en sombra sigue
 * siendo amarillo y el blanco se va a lavanda); abajo, rebote cálido del suelo
 * iluminado por el sol.
 */
export function deriveFill(live: LiveAtmosphere, sky: Color, ground: Color, look: FillLook = FILL_LOOK): void {
  toFullValue(sky.copy(live.skyTop).lerp(live.shadowTint, look.shadowMix)).lerp(NEUTRAL, look.skyWhiten);
  toFullValue(ground.copy(live.ground).multiply(live.sun))
    .lerp(NEUTRAL, look.bounceWhiten)
    .multiplyScalar(look.bounceLevel);
}

/** Matiz de `shadowTint` a valor pleno: hacia dónde gira la sombra proyectada. */
export function deriveShadowHue(live: LiveAtmosphere, target: Color): Color {
  return toFullValue(target.copy(live.shadowTint));
}

/**
 * Resplandor del sol en la bruma, en sRGB (componentes crudas para un uniform):
 * el color `sun` escalado por `strength × sunIntensity / referenceIntensity`.
 */
export function deriveSunGlow(live: LiveAtmosphere, target: Color, strength: number, referenceIntensity: number): Color {
  live.sun.getRGB(SRGB_SCRATCH, SRGBColorSpace);
  const k = (strength * live.sunIntensity) / referenceIntensity;
  target.r = SRGB_SCRATCH.r * k;
  target.g = SRGB_SCRATCH.g * k;
  target.b = SRGB_SCRATCH.b * k;
  return target;
}
