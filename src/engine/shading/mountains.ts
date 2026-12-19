import { Color, DoubleSide, ShaderMaterial, SRGBColorSpace, Vector3, type IUniform } from "three";
import type { LiveAtmosphere } from "@/engine/atmosphere";
import type { MountainLayer } from "@/engine/mountains";
import { deriveHorizonFog, RAYS_GLSL, SKY_COMMON_GLSL, SKY_LOOK } from "./sky";
import { HAZE_GLSL, type WorldShading } from "./worldShading";

/**
 * Material de las montañas (pulido 1, D-084). Como el cielo, se calcula en sRGB
 * y sin tone mapping, con la misma bruma (`ffHaze`) y los mismos rayos
 * (`ffRays`): en el pie se funden con las colinas de niebla total y en las
 * crestas les cruza la luz, como en la ref. 4. Sin niebla de three (a 150–200 m
 * la exp² ya es total y las borraría): la perspectiva aérea es propia, por capa,
 * y sube con `fogDensity` (el final se cierra).
 */

export interface MountainLook {
  /** Bruma por capa (cercana → lejana) con la `fogDensity` del capítulo 1. */
  aerial: readonly [number, number, number];
  /** Bruma extra por cada 0.001 de `fogDensity` sobre la del capítulo 1. */
  aerialPerFog: number;
  /** Bruma del valle hacia el pie de cada capa. */
  mist: number;
  /** Cuánto `ground` entra en la silueta cercana (el resto es `shadowTint`). */
  nearGround: number;
  /** Cuánto `skyTop` entra en las siluetas: el azul de la lejanía. */
  nearSky: number;
  /** Luz del sol en las facetas que lo miran. */
  light: number;
  /** Borde de luz en las crestas, mirando hacia el sol. */
  rim: number;
}

export const MOUNTAIN_LOOK: MountainLook = {
  aerial: [0.2, 0.4, 0.58],
  aerialPerFog: 0.025,
  mist: 0.8,
  nearGround: 0.45,
  nearSky: 0.35,
  light: 0.55,
  rim: 0.6,
};

/** `fogDensity` del capítulo 1: punto de partida de la bruma por capa. */
const FOG_REFERENCE = 0.016;

interface MountainUniforms {
  uFollow: IUniform<Vector3>;
  uAerial: IUniform<Vector3>;
  uNear: IUniform<Color>;
  uFar: IUniform<Color>;
  uFog: IUniform<Color>;
  uLight: IUniform<Color>;
  uMist: IUniform<number>;
  uRim: IUniform<number>;
  [key: string]: IUniform;
}

const VERTEX = /* glsl */ `
attribute float aLayer;
attribute float aRidge;
uniform vec3 uFollow;
varying vec3 vWorld;
varying float vLayer;
varying float vRidge;
float ffPick( vec3 v, float k ) {
  return k < 0.5 ? v.x : ( k < 1.5 ? v.y : v.z );
}
void main() {
  // Siguen a la cámara en XZ con un factor por capa: las cercanas se mueven algo
  // al caminar (parallax), las lejanas casi nada.
  float follow = ffPick( uFollow, aLayer );
  vec3 world = position + vec3( cameraPosition.x * follow, 0.0, cameraPosition.z * follow );
  vWorld = world;
  vLayer = aLayer;
  vRidge = aRidge;
  gl_Position = projectionMatrix * viewMatrix * vec4( world, 1.0 );
}
`;

const FRAGMENT = /* glsl */ `
${HAZE_GLSL}
${SKY_COMMON_GLSL}
${RAYS_GLSL}
uniform vec3 uAerial;
uniform vec3 uNear;
uniform vec3 uFar;
uniform vec3 uFog;
uniform vec3 uLight;
uniform float uMist;
uniform float uRim;
varying vec3 vWorld;
varying float vLayer;
varying float vRidge;
float ffPick( vec3 v, float k ) {
  return k < 0.5 ? v.x : ( k < 1.5 ? v.y : v.z );
}
vec3 ffScreen( vec3 a, vec3 b ) {
  return 1.0 - ( 1.0 - a ) * ( 1.0 - clamp( b, 0.0, 1.0 ) );
}
void main() {
  vec3 toFrag = vWorld - cameraPosition;
  vec3 dir = normalize( toFrag );
  // Normal de faceta (low-poly), siempre hacia la cámara.
  vec3 n = normalize( cross( dFdx( vWorld ), dFdy( vWorld ) ) );
  if ( dot( n, dir ) > 0.0 ) n = -n;
  float lit = max( dot( n, uSunDir ), 0.0 );
  vec3 col = mix( uNear, uFar, vLayer * 0.5 );
  col = col * ( 0.8 + uLight * lit );
  vec3 haze = ffHaze( uFog, dir );
  col = mix( col, haze, clamp( ffPick( uAerial, vLayer ), 0.0, 0.95 ) );
  // Bruma de valle: el pie se funde con las colinas en niebla. Va por elevación
  // (no por capa): el terreno corta cada capa a una altura distinta y así no
  // queda una línea dura donde la tapa.
  float valley = 1.0 - smoothstep( 0.012, 0.05, dir.y );
  col = mix( col, haze, valley * uMist );
  // Crestas a contraluz.
  float rim = smoothstep( 0.8, 1.0, vRidge ) * pow( max( dot( dir, uSunDir ), 0.0 ), 5.0 );
  col = ffScreen( col, uSunGlow * ( uRim * rim ) );
  col = ffScreen( col, ffRays( dir ) );
  col += ( ffHash( gl_FragCoord.xy ) - 0.5 ) / 255.0;
  gl_FragColor = vec4( col, 1.0 );
}
`;

/** El llamador es dueño del material: `dispose()` al terminar. */
export function createMountainMaterial(
  shading: WorldShading,
  layers: readonly MountainLayer[],
  look: MountainLook = MOUNTAIN_LOOK,
): ShaderMaterial {
  const follow = new Vector3(...[0, 1, 2].map((k) => layers[Math.min(k, layers.length - 1)].follow));
  const uniforms: MountainUniforms = {
    uFollow: { value: follow },
    uAerial: { value: new Vector3(...look.aerial) },
    uNear: { value: new Color() },
    uFar: { value: new Color() },
    uFog: { value: new Color() },
    uLight: { value: new Color() },
    uMist: { value: look.mist },
    uRim: { value: look.rim },
    uRays: { value: SKY_LOOK.rays },
    uRaysReach: { value: SKY_LOOK.raysReach },
    uSunDir: shading.uSunDir,
    uSunGlow: shading.uSunGlow,
  };
  return new ShaderMaterial({
    uniforms,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: DoubleSide,
    fog: false,
    toneMapped: false,
  });
}

const SCRATCH = new Color();

/** Colores desde la atmósfera viva (sin asignar memoria). */
export function updateMountainMaterial(
  material: ShaderMaterial,
  live: LiveAtmosphere,
  look: MountainLook = MOUNTAIN_LOOK,
): void {
  const u = material.uniforms as MountainUniforms;
  const fog = deriveHorizonFog(live, u.uFog.value);
  // Lejana: la bruma del horizonte con algo del azul del cenit (antes de pasar a sRGB).
  SCRATCH.copy(fog).lerp(live.skyTop, look.nearSky).getRGB(u.uFar.value, SRGBColorSpace);
  fog.getRGB(u.uFog.value, SRGBColorSpace);
  // Cercana: silueta fría entre la sombra y el suelo, con el azul del cielo.
  SCRATCH.copy(live.shadowTint)
    .lerp(live.ground, look.nearGround)
    .lerp(live.skyTop, look.nearSky)
    .getRGB(u.uNear.value, SRGBColorSpace);
  live.sun.getRGB(u.uLight.value, SRGBColorSpace);
  u.uLight.value.multiplyScalar(look.light);
  const extra = Math.max(0, live.fogDensity - FOG_REFERENCE) * 1000 * look.aerialPerFog;
  u.uAerial.value.set(look.aerial[0] + extra, look.aerial[1] + extra, look.aerial[2] + extra);
}
