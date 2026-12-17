import { MeshDepthMaterial, MeshStandardMaterial, type IUniform, type WebGLProgramParametersWithUniforms } from "three";
import { patchWorldShader, worldProgramKey, type WorldShading } from "@/engine/shading/worldShading";
import { FLOWER_MATERIAL_PARAMS } from "./material";

/**
 * Viento de los campos en el vertex shader (regla 4). Se inyecta con
 * `onBeforeCompile` sobre `MeshStandardMaterial`, así que luces, sombras y
 * niebla siguen siendo las de three. Cero coste de JS por flor.
 *
 * - Balanceo ponderado por la altura (`h²`, origen de la receta en la base).
 * - Fase por instancia a partir de su posición (`instanceMatrix[3].xz`).
 * - Un único uniform de tiempo, compartido por todos los materiales.
 * - Ráfaga de transición (H5, D-053): `uWindGust` sube al cambiar de capítulo.
 *
 * El desplazamiento se calcula en el mundo (todas las flores se inclinan hacia el
 * mismo lado) y se lleva al espacio local con la inversa de la matriz de
 * instancia: rotación × escala uniforme ⇒ `Mᵀ / s²`. Así `transformed` ya lleva
 * el viento y lo heredan la proyección, las coordenadas de sombra y el
 * `customDepthMaterial` (la sombra se mueve con la flor).
 *
 * El color pasa por el sombreado del mundo (`worldShading`): niebla con
 * resplandor, sombra con tinte y, si se pide, translucidez.
 */

/** Uniforms compartidos: uno por `<Canvas>`. */
export interface WindUniforms {
  uWindTime: IUniform<number>;
  /** 0–1: ráfaga de la transición entre capítulos. */
  uWindGust: IUniform<number>;
}

export function createWindUniforms(): WindUniforms {
  return { uWindTime: { value: 0 }, uWindGust: { value: 0 } };
}

/**
 * Avanza el reloj del viento con el delta **real**, no escalado por
 * `timeScale`: en pausa el recorrido se detiene, pero el campo sigue vivo (regla 7).
 */
export function advanceWind(uniforms: WindUniforms, deltaSec: number): void {
  uniforms.uWindTime.value += deltaSec;
}

/** 0–1: fuerza de la ráfaga de transición en este frame. */
export function setWindGust(uniforms: WindUniforms, gust: number): void {
  uniforms.uWindGust.value = gust;
}

/** Desplazamiento máximo en la punta como fracción de la altura de la flor, con fuerza 1. */
const AMPLITUDE_PER_HEIGHT = 0.11;
/** Con la ráfaga al máximo, la amplitud se multiplica por 1 + esto. */
export const GUST_BOOST = 1.2;

const WIND_SHADER = /* glsl */ `
#ifdef USE_INSTANCING
{
  float windH = clamp(position.y / uWindHeight, 0.0, 1.0);
  float windW = windH * windH;
  vec2 windRoot = instanceMatrix[3].xz;
  vec2 windDir = vec2(0.8, -0.6);
  float windPhase = dot(windRoot, vec2(0.37, 0.23));
  // Ráfaga que recorre el campo en la dirección del viento: [0, 1].
  float windGust = 0.5 + 0.5 * sin(dot(windRoot, windDir) * 0.12 - uWindTime * 0.9);
  float windSway = sin(uWindTime * 1.6 + windPhase) * 0.55 + sin(uWindTime * 2.9 + windPhase * 1.7) * 0.2;
  float windAmp = uWindAmp * (1.0 + ${GUST_BOOST.toFixed(2)} * uWindGust);
  vec2 windPush = windDir * (windSway + windGust * 0.6) * windAmp * windW;
  vec3 windWorld = vec3(windPush.x, -0.25 * length(windPush) * windH, windPush.y);
  mat3 windBasis = mat3(instanceMatrix);
  transformed += transpose(windBasis) * windWorld / dot(windBasis[0], windBasis[0]);
}
#endif
`;

/** Relleno: la mata encoge con la distancia a la cámara y desaparece sin salto (D-052). */
const FADE_SHADER = /* glsl */ `
#if defined( USE_INSTANCING ) && defined( FF_FADE )
{
  vec3 fadeRoot = ( modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz;
  transformed *= 1.0 - smoothstep( uFadeStart, uFadeEnd, distance( fadeRoot.xz, cameraPosition.xz ) );
}
#endif
`;

const WIND_UNIFORMS_GLSL = /* glsl */ `
uniform float uWindTime;
uniform float uWindGust;
uniform float uWindAmp;
uniform float uWindHeight;
uniform float uFadeStart;
uniform float uFadeEnd;
`;

/** Cambia el shader de cualquier material de three que use `begin_vertex`. */
function injectWind(shader: WebGLProgramParametersWithUniforms, uniforms: Record<string, IUniform>, fade: boolean): void {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = (fade ? "#define FF_FADE\n" : "") +
    shader.vertexShader
      .replace("#include <common>", `#include <common>\n${WIND_UNIFORMS_GLSL}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${WIND_SHADER}\n${FADE_SHADER}`);
}

export interface FieldMaterialOptions {
  /** Altura de la flor (m) en la receta: normaliza el peso del balanceo. */
  height: number;
  /** `chapter.ambient.wind` (0–1). */
  strength: number;
  /** Factor extra; < 1 con `prefers-reduced-motion`. */
  motion: number;
  shading: WorldShading;
  /** Cuánta luz del sol atraviesa pétalos y hojas a contraluz (0 = opaca). */
  translucency: number;
  /** Solo el relleno: distancia (m) a la que empieza a encoger y a la que desaparece. */
  fade?: { start: number; end: number };
}

export interface FieldMaterials {
  material: MeshStandardMaterial;
  /** Para `customDepthMaterial`: la sombra se dobla igual que la flor. */
  depth: MeshDepthMaterial;
  /** Desplazamiento máximo (m) que añade el viento: margen para el culling. */
  reach: number;
}

/** El llamador es dueño de los materiales: `dispose()` al terminar. */
export function createFieldMaterials(shared: WindUniforms, options: FieldMaterialOptions): FieldMaterials {
  const amplitude = options.height * AMPLITUDE_PER_HEIGHT * options.strength * options.motion;
  const fade = options.fade ?? null;
  const own = {
    uWindTime: shared.uWindTime,
    uWindGust: shared.uWindGust,
    uWindAmp: { value: amplitude },
    uWindHeight: { value: Math.max(options.height, 1e-3) },
    uFadeStart: { value: fade?.start ?? 0 },
    uFadeEnd: { value: fade?.end ?? 1 },
  } satisfies Record<string, IUniform>;
  const world = options.translucency > 0 ? { translucency: { value: options.translucency } } : {};

  const material = new MeshStandardMaterial(FLOWER_MATERIAL_PARAMS);
  material.onBeforeCompile = (shader) => {
    injectWind(shader, own, fade !== null);
    patchWorldShader(shader, options.shading, world);
  };
  material.customProgramCacheKey = () => `flower-wind-2:${fade ? "f" : "-"}:${worldProgramKey(world)}`;

  const depth = new MeshDepthMaterial();
  depth.onBeforeCompile = (shader) => injectWind(shader, own, fade !== null);
  depth.customProgramCacheKey = () => `flower-wind-depth-2:${fade ? "f" : "-"}`;

  // Balanceo + ráfaga: |sway| ≤ 0.75, ráfaga ≤ 0.6, por (1 + ráfaga de transición).
  return { material, depth, reach: amplitude * 1.35 * (1 + GUST_BOOST) };
}
