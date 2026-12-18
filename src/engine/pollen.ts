import {
  Color,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Float32BufferAttribute,
  NormalBlending,
  ShaderMaterial,
  Vector3,
  type IUniform,
} from "three";
import { mulberry32 } from "./prng";

/*
 * Polen (H8, en la sesión 6). Motas instanciadas: un quad por mota que mira a
 * la cámara, con un disco suave calculado en el fragment (sin texturas). Toda la
 * simulación vive en el vertex shader a partir de semillas por instancia y un
 * reloj: cero JS por mota, 1 draw call.
 *
 * Tres grupos en el mismo `InstancedBufferGeometry`:
 *
 * - **ambiente**: un volumen que envuelve a la cámara (las motas "dan la
 *   vuelta" al salir), denso según `chapter.ambient.pollen`.
 * - **halo**: orbitan la flor héroe que toca recoger. Así se distingue de las
 *   del campo (pendiente de H6).
 * - **ramo**: salen de la cúpula del ramo. Pocas en reposo; un soplo hacia la
 *   cámara al olerlo y al brotar.
 */

export type PollenGroup = "ambient" | "halo" | "bouquet";

export interface PollenCounts {
  ambient: number;
  halo: number;
  bouquet: number;
}

export interface PollenUniforms {
  uTime: IUniform<number>;
  /** 0–1: fracción visible del ambiente. */
  uAmbient: IUniform<number>;
  uHaloPos: IUniform<Vector3>;
  uHalo: IUniform<number>;
  uBouquetPos: IUniform<Vector3>;
  /** 0–1: cuánto suelta el ramo (brote, oler). */
  uBurst: IUniform<number>;
  /** 0–1: el ramo está a la vista (fuera de la entrega no hay motas de ramo). */
  uBouquet: IUniform<number>;
  /** 1 normal; < 1 con `prefers-reduced-motion`. */
  uMotion: IUniform<number>;
  uFogDensity: IUniform<number>;
  uColorA: IUniform<Color>;
  uColorB: IUniform<Color>;
  [key: string]: IUniform;
}

const GROUP_ID: Record<PollenGroup, number> = { ambient: 0, halo: 1, bouquet: 2 };

/** El llamador es dueño de la geometría: `dispose()` al terminar. */
export function createPollenGeometry(counts: PollenCounts, seed = 31): InstancedBufferGeometry {
  const geometry = new InstancedBufferGeometry();
  // Quad unidad: la esquina en `position.xy` (−0.5..0.5); el vertex lo orienta a la cámara.
  geometry.setAttribute(
    "position",
    new Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3),
  );
  const total = counts.ambient + counts.halo + counts.bouquet;
  const seeds = new Float32Array(total * 4);
  const groups = new Float32Array(total);
  const random = mulberry32(seed);
  let i = 0;
  for (const group of ["ambient", "halo", "bouquet"] as const) {
    for (let k = 0; k < counts[group]; k++, i++) {
      for (let c = 0; c < 4; c++) seeds[i * 4 + c] = random();
      groups[i] = GROUP_ID[group];
    }
  }
  geometry.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 4));
  geometry.setAttribute("aGroup", new InstancedBufferAttribute(groups, 1));
  geometry.instanceCount = total;
  return geometry;
}

const VERTEX = /* glsl */ `
attribute vec4 aSeed;
attribute float aGroup;
uniform float uTime;
uniform float uAmbient;
uniform vec3 uHaloPos;
uniform float uHalo;
uniform vec3 uBouquetPos;
uniform float uBurst;
uniform float uBouquet;
uniform float uMotion;
uniform float uFogDensity;
varying vec2 vUv;
varying float vAlpha;
varying float vTone;

const vec3 BOX = vec3( 18.0, 4.2, 18.0 );
const vec3 WIND = vec3( 0.8, 0.0, -0.6 );

void main() {
  vec3 world;
  float alpha;
  float size;
  float t = uTime * uMotion;
  vec4 s = aSeed;
  if ( aGroup < 0.5 ) {
    // Ambiente: deriva con el viento, sube despacio y ondula; envuelve a la cámara.
    vec3 drift = WIND * t * ( 0.18 + 0.22 * s.w ) + vec3( 0.0, t * 0.05, 0.0 );
    drift += 0.35 * vec3( sin( t * 0.7 + s.x * 40.0 ), 0.4 * sin( t * 0.9 + s.y * 30.0 ), cos( t * 0.6 + s.z * 50.0 ) );
    vec3 local = mod( s.xyz * BOX + drift - cameraPosition * vec3( 1.0, 0.0, 1.0 ), BOX );
    world = vec3( local.x - BOX.x * 0.5 + cameraPosition.x, 0.25 + local.y, local.z - BOX.z * 0.5 + cameraPosition.z );
    // Sin borde visible al dar la vuelta, y nada pegado a los ojos.
    vec3 edge = min( local, BOX - local );
    alpha = smoothstep( 0.0, 1.6, min( edge.x, edge.z ) ) * smoothstep( 0.0, 0.6, min( edge.y, 4.2 - local.y ) );
    alpha *= smoothstep( 0.7, 1.6, distance( world, cameraPosition ) );
    alpha *= step( s.w, uAmbient ) * ( 0.55 + 0.45 * sin( t * 2.0 + s.x * 20.0 ) );
    size = 0.022 + 0.018 * s.y;
  } else if ( aGroup < 1.5 ) {
    // Halo: giran en torno a la cabeza de la flor héroe, sin prisa.
    float a = t * ( 0.35 + 0.4 * s.x ) + s.y * 6.2832;
    float r = 0.18 + 0.32 * s.z;
    float h = ( s.w - 0.5 ) * 0.55 + 0.06 * sin( t * 0.9 + s.x * 12.0 );
    world = uHaloPos + vec3( cos( a ) * r, h, sin( a ) * r );
    alpha = uHalo * ( 0.7 + 0.3 * sin( t * 2.3 + s.z * 17.0 ) );
    size = 0.045 + 0.03 * s.x;
  } else {
    // Ramo: nacen en la cúpula y se van hacia ti y hacia arriba; con el soplo,
    // más, más rápidas y más lejos.
    float burst = clamp( uBurst, 0.0, 1.0 );
    float life = mix( 3.2, 1.9, burst );
    float phase = fract( uTime * uMotion / life + s.w );
    vec3 toCam = normalize( cameraPosition - uBouquetPos );
    vec3 dir = normalize( toCam * ( 0.5 + 0.7 * burst ) + vec3( 0.0, 0.55, 0.0 ) + ( s.xyz - 0.5 ) * 1.3 );
    float reach = mix( 0.12, 0.42, burst ) * ( 0.6 + 0.6 * s.y );
    world = uBouquetPos + ( s.xyz - 0.5 ) * vec3( 0.2, 0.12, 0.1 ) + dir * reach * phase;
    world.y += 0.02 * sin( uTime * 3.0 + s.x * 30.0 ) * uMotion;
    float lit = step( fract( s.x * 7.13 + s.z * 3.7 ), mix( 0.22, 1.0, burst ) );
    alpha = uBouquet * lit * sin( 3.1416 * phase );
    size = mix( 0.0045, 0.0075, s.z );
  }
  // Billboard: el quad se abre en el espacio de la vista.
  vec4 view = viewMatrix * vec4( world, 1.0 );
  view.xy += position.xy * size;
  gl_Position = projectionMatrix * view;
  // La niebla se las come con la distancia (son luz, no se tiñen).
  float depth = -view.z;
  alpha *= exp( - uFogDensity * uFogDensity * depth * depth * 1.6 );
  vAlpha = alpha;
  vUv = position.xy + 0.5;
  vTone = s.z;
}
`;

const FRAGMENT = /* glsl */ `
uniform vec3 uColorA;
uniform vec3 uColorB;
varying vec2 vUv;
varying float vAlpha;
varying float vTone;
void main() {
  float d = length( vUv - 0.5 ) * 2.0;
  float a = pow( clamp( 1.0 - d, 0.0, 1.0 ), 1.6 ) * vAlpha;
  if ( a < 0.004 ) discard;
  // Núcleo más claro: una chispa de luz cálida.
  vec3 color = mix( uColorA, uColorB, vTone ) * ( 1.0 + 0.35 * ( 1.0 - d ) );
  gl_FragColor = vec4( color, a );
}
`;

/**
 * `colorA`/`colorB` son tokens (sRGB, crudos para el uniform: el material no
 * pasa por tone mapping, como el cielo). El llamador es dueño del material.
 */
export function createPollenMaterial(colorA: Color, colorB: Color): ShaderMaterial {
  const uniforms: PollenUniforms = {
    uTime: { value: 0 },
    uAmbient: { value: 0 },
    uHaloPos: { value: new Vector3() },
    uHalo: { value: 0 },
    uBouquetPos: { value: new Vector3() },
    uBurst: { value: 0 },
    uBouquet: { value: 0 },
    uMotion: { value: 1 },
    uFogDensity: { value: 0 },
    uColorA: { value: colorA },
    uColorB: { value: colorB },
  };
  return new ShaderMaterial({
    uniforms,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: NormalBlending,
    toneMapped: false,
    fog: false,
  });
}

/** Lo que cambia cada frame. Se copia a los uniforms sin asignar memoria. */
export interface PollenFrame {
  time: number;
  ambient: number;
  halo: number;
  haloPos: Vector3;
  bouquet: number;
  bouquetPos: Vector3;
  burst: number;
  motion: number;
  fogDensity: number;
}

export function updatePollenMaterial(material: ShaderMaterial, frame: PollenFrame): void {
  const u = material.uniforms as PollenUniforms;
  u.uTime.value = frame.time;
  u.uAmbient.value = frame.ambient;
  u.uHalo.value = frame.halo;
  u.uHaloPos.value.copy(frame.haloPos);
  u.uBouquet.value = frame.bouquet;
  u.uBouquetPos.value.copy(frame.bouquetPos);
  u.uBurst.value = frame.burst;
  u.uMotion.value = frame.motion;
  u.uFogDensity.value = frame.fogDensity;
}
