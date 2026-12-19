import { MeshDepthMaterial, MeshStandardMaterial, Vector2, Vector3, type IUniform, type WebGLProgramParametersWithUniforms } from "three";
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
  /**
   * Posición de la cámara principal (Pulido 2). Los fundidos por distancia la
   * usan en vez de `cameraPosition`: en el pase de sombras esa es la luz, y la
   * sombra de una flor encogería distinto que la flor.
   */
  uEye: IUniform<Vector3>;
}

export function createWindUniforms(): WindUniforms {
  return { uWindTime: { value: 0 }, uWindGust: { value: 0 }, uEye: { value: new Vector3() } };
}

/** Copia la posición de la cámara principal a `uEye` (una vez por frame). */
export function setWindEye(uniforms: WindUniforms, eye: Vector3): void {
  uniforms.uEye.value.copy(eye);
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

/**
 * Flor plana (Pulido 2): la tarjeta gira sobre su eje Y hacia la cámara. Va antes
 * del viento. Sus matrices de instancia no llevan giro, solo posición y escala.
 */
const BILLBOARD_SHADER = /* glsl */ `
#if defined( USE_INSTANCING ) && defined( FF_BILLBOARD )
{
  #ifdef FF_HEAD_ROLL
  // Cabeza girada sobre su centro, distinta en cada tarjeta: de lejos no se
  // leen estrellas iguales en fila. El tallo (por debajo de la cabeza) no gira.
  if ( transformed.y > uHeadRoll.x - uHeadRoll.y ) {
    float rollA = ffInstanceHash( instanceMatrix[3].xz ) * 6.2832;
    vec2 rollD = transformed.xy - vec2( 0.0, uHeadRoll.x );
    float rollC = cos( rollA );
    float rollS = sin( rollA );
    transformed.xy = vec2( 0.0, uHeadRoll.x ) + vec2( rollC * rollD.x - rollS * rollD.y, rollS * rollD.x + rollC * rollD.y );
  }
  #endif
  vec3 bbRoot = ( modelMatrix * vec4( instanceMatrix[3].xyz, 1.0 ) ).xyz;
  vec2 bbTo = uEye.xz - bbRoot.xz;
  vec2 bbDir = bbTo / max( length( bbTo ), 1e-4 );
  transformed = vec3(
    transformed.x * bbDir.y + transformed.z * bbDir.x,
    transformed.y,
    transformed.z * bbDir.y - transformed.x * bbDir.x
  );
}
#endif
`;

/**
 * Fundido por distancia a la cámara principal (`uEye`), por instancia:
 * - `FF_FADE`: encoge y desaparece de lejos (el relleno, D-052; la flor 3D en su LOD);
 * - `FF_FADE_IN`: crece de lejos y no se ve de cerca (la flor plana, Pulido 2).
 */
const FADE_SHADER = /* glsl */ `
#if defined( USE_INSTANCING ) && ( defined( FF_FADE ) || defined( FF_FADE_IN ) )
{
  vec3 fadeRoot = ( modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz;
  float fadeOff = 0.0;
  #ifdef FF_FADE_JITTER
  // Cada instancia aparece a su distancia: la densidad crece poco a poco, sin escalón.
  fadeOff = ffInstanceHash( fadeRoot.xz + 17.0 ) * uFadeJitter;
  #endif
  float fadeT = smoothstep( uFadeStart + fadeOff, uFadeEnd + fadeOff, distance( fadeRoot.xz, uEye.xz ) );
  #ifdef FF_FADE
  transformed *= 1.0 - fadeT;
  #else
  transformed *= fadeT;
  #endif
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
uniform vec3 uEye;
uniform vec2 uHeadRoll;
uniform float uFadeJitter;
// Hash sin seno (Dave Hoskins), como el del cielo (D-083): \`fract(sin(x) * 43758)\`
// pierde precisión en ANGLE/D3D11 y devolvía casi lo mismo para todas las instancias.
float ffInstanceHash( vec2 p ) {
  vec3 p3 = fract( vec3( p.xyx ) * 0.1031 );
  p3 += dot( p3, p3.yzx + 33.33 );
  return fract( ( p3.x + p3.y ) * p3.z );
}
`;

/** Variantes del shader: cada una es un `#define` (y entra en la clave del programa). */
interface WindVariant {
  fade: "out" | "in" | null;
  billboard: boolean;
  headRoll: boolean;
  jitter: boolean;
}

function variantDefines({ fade, billboard, headRoll, jitter }: WindVariant): string {
  return (
    (fade === "out" ? "#define FF_FADE\n" : fade === "in" ? "#define FF_FADE_IN\n" : "") +
    (billboard ? "#define FF_BILLBOARD\n" : "") +
    (headRoll ? "#define FF_HEAD_ROLL\n" : "") +
    (jitter ? "#define FF_FADE_JITTER\n" : "")
  );
}

function variantKey({ fade, billboard, headRoll, jitter }: WindVariant): string {
  return `${fade ?? "-"}${billboard ? "b" : ""}${headRoll ? "r" : ""}${jitter ? "j" : ""}`;
}

/** Cambia el shader de cualquier material de three que use `begin_vertex`. */
function injectWind(shader: WebGLProgramParametersWithUniforms, uniforms: Record<string, IUniform>, variant: WindVariant): void {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = variantDefines(variant) +
    shader.vertexShader
      .replace("#include <common>", `#include <common>\n${WIND_UNIFORMS_GLSL}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${BILLBOARD_SHADER}\n${WIND_SHADER}\n${FADE_SHADER}`);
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
  /**
   * Distancia (m) a la cámara a la que empieza a encoger y a la que desaparece:
   * el relleno (D-052) y la flor 3D más allá de su LOD (Pulido 2).
   */
  fade?: { start: number; end: number };
  /** Solo la flor plana (Pulido 2): de `start` a `end` crece; más cerca no se ve. */
  fadeIn?: { start: number; end: number };
  /** Solo la flor plana: la tarjeta gira hacia la cámara. */
  billboard?: boolean;
  /** Solo la flor plana: la cabeza (centro a `y`, radio `radius`) gira al azar por instancia. */
  headRoll?: { y: number; radius: number };
  /** Metros de desfase al azar por instancia en el fundido (el mar de flores planas). */
  fadeJitter?: number;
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
  const fade = options.fadeIn ?? options.fade ?? null;
  const variant: WindVariant = {
    fade: options.fadeIn ? "in" : options.fade ? "out" : null,
    billboard: options.billboard ?? false,
    headRoll: options.headRoll !== undefined,
    jitter: (options.fadeJitter ?? 0) > 0,
  };
  const own = {
    uWindTime: shared.uWindTime,
    uWindGust: shared.uWindGust,
    uEye: shared.uEye,
    uWindAmp: { value: amplitude },
    uWindHeight: { value: Math.max(options.height, 1e-3) },
    uFadeStart: { value: fade?.start ?? 0 },
    uFadeEnd: { value: fade?.end ?? 1 },
    uHeadRoll: { value: new Vector2(options.headRoll?.y ?? 0, options.headRoll?.radius ?? 0) },
    uFadeJitter: { value: options.fadeJitter ?? 0 },
  } satisfies Record<string, IUniform>;
  const world = options.translucency > 0 ? { translucency: { value: options.translucency } } : {};

  const material = new MeshStandardMaterial(FLOWER_MATERIAL_PARAMS);
  material.onBeforeCompile = (shader) => {
    injectWind(shader, own, variant);
    patchWorldShader(shader, options.shading, world);
  };
  material.customProgramCacheKey = () => `flower-wind-3:${variantKey(variant)}:${worldProgramKey(world)}`;

  const depth = new MeshDepthMaterial();
  depth.onBeforeCompile = (shader) => injectWind(shader, own, variant);
  depth.customProgramCacheKey = () => `flower-wind-depth-3:${variantKey(variant)}`;

  // Balanceo + ráfaga: |sway| ≤ 0.75, ráfaga ≤ 0.6, por (1 + ráfaga de transición).
  return { material, depth, reach: amplitude * 1.35 * (1 + GUST_BOOST) };
}
