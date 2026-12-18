import { BackSide, Color, ShaderMaterial, SRGBColorSpace, type IUniform } from "three";
import type { LiveAtmosphere } from "@/engine/atmosphere";
import { HAZE_GLSL, type WorldShading } from "./worldShading";

/**
 * Cielo procedural (H5, D-046): degradado de 2 paradas `skyHorizon → skyTop`,
 * bruma en el horizonte con el color de la niebla y disco solar con halo.
 *
 * Se calcula y se escribe en sRGB, sin tone mapping: es el mismo espacio en el
 * que three mezcla la niebla (después del tone mapping). En el horizonte el cielo
 * vale exactamente `ffHaze(fog, dir)`, lo mismo que un suelo con niebla total.
 */

export interface SkyLook {
  /** Exponente del degradado: < 1 deja el cenit dominar antes. */
  curve: number;
  /** Altura (seno del ángulo) de la banda de bruma sobre el horizonte. */
  haze: number;
  /** Radio angular del disco solar, en grados. */
  discDeg: number;
  /** Borde suave del disco, en grados. */
  discSoftDeg: number;
  /** Cuánto se acerca el disco al blanco (0 = el token `sun` tal cual). */
  discWhite: number;
  /** Corona: halo estrecho y brillante pegado al disco (radio angular, grados). */
  coronaDeg: number;
  coronaStrength: number;
  /**
   * Cuánto se acerca la niebla al color del cielo en lo alto de la banda de
   * bruma (0 = el token `fog` tal cual). El `fog` de los tokens es más claro (y
   * en el final, más rosado) que el cielo justo encima del horizonte, así que las
   * colinas lejanas, con niebla total, se leían como un muro (H9, D-079). Se
   * aplica al cielo y a la niebla de la escena por igual (`deriveHorizonFog`):
   * en el horizonte siguen coincidiendo y no aparece una línea.
   */
  fogToHorizon: number;
}

export const SKY_LOOK: SkyLook = {
  curve: 0.45,
  haze: 0.06,
  discDeg: 1.5,
  discSoftDeg: 0.35,
  discWhite: 0.45,
  coronaDeg: 6,
  coronaStrength: 0.55,
  fogToHorizon: 0.8,
};

const SKY_LOW = new Color();

/**
 * La niebla efectiva: `fog` mezclado hacia el degradado del cielo a la altura de
 * la banda de bruma (`skyHorizon → skyTop` en `haze`, la misma curva del shader).
 * Sin hex nuevos: todo sale de la atmósfera viva.
 */
export function deriveHorizonFog(live: LiveAtmosphere, target: Color, look: SkyLook = SKY_LOOK): Color {
  SKY_LOW.copy(live.skyHorizon).lerp(live.skyTop, Math.pow(look.haze, look.curve));
  return target.copy(live.fog).lerp(SKY_LOW, look.fogToHorizon);
}

const FOG_SCRATCH = new Color();

interface SkyUniforms {
  uTop: IUniform<Color>;
  uHorizon: IUniform<Color>;
  uFog: IUniform<Color>;
  uDisc: IUniform<Color>;
  uCurve: IUniform<number>;
  uHazeHeight: IUniform<number>;
  uDiscCos: IUniform<number>;
  uDiscSoftCos: IUniform<number>;
  uCoronaCos: IUniform<number>;
  uCoronaStrength: IUniform<number>;
  [key: string]: IUniform;
}

const VERTEX = /* glsl */ `
varying vec3 vDirW;
void main() {
  // La esfera sigue a la cámara: la dirección es la posición en el mundo menos la cámara.
  vec4 world = modelMatrix * vec4( position, 1.0 );
  vDirW = world.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const FRAGMENT = /* glsl */ `
${HAZE_GLSL}
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uFog;
uniform vec3 uDisc;
uniform float uCurve;
uniform float uHazeHeight;
uniform float uDiscCos;
uniform float uDiscSoftCos;
uniform float uCoronaCos;
uniform float uCoronaStrength;
varying vec3 vDirW;

float ffHash( vec2 p ) {
  return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
}

void main() {
  vec3 dir = normalize( vDirW );
  float h = dir.y;
  vec3 sky = mix( uHorizon, uTop, pow( clamp( h, 0.0, 1.0 ), uCurve ) );
  // Bruma: por debajo del horizonte y en la banda baja, el color de la niebla.
  float haze = 1.0 - smoothstep( 0.0, uHazeHeight, h );
  vec3 color = ffHaze( mix( sky, uFog, haze ), dir );
  float toSun = dot( dir, uSunDir );
  // Corona pegada al disco: de 1 en el borde a 0 en uCoronaCos, en pantalla.
  float corona = smoothstep( uCoronaCos, uDiscSoftCos, toSun );
  color = 1.0 - ( 1.0 - color ) * ( 1.0 - uDisc * uCoronaStrength * corona * corona );
  float disc = smoothstep( uDiscSoftCos, uDiscCos, toSun );
  color = mix( color, uDisc, disc );
  // Tramado de ±½ nivel: sin bandas en un degradado tan largo.
  color += ( ffHash( gl_FragCoord.xy ) - 0.5 ) / 255.0;
  gl_FragColor = vec4( color, 1.0 );
}
`;

/** El llamador es dueño del material: `dispose()` al terminar. */
export function createSkyMaterial(shading: WorldShading, look: SkyLook = SKY_LOOK): ShaderMaterial {
  const toCos = (deg: number) => Math.cos((deg * Math.PI) / 180);
  const uniforms: SkyUniforms = {
    uTop: { value: new Color() },
    uHorizon: { value: new Color() },
    uFog: { value: new Color() },
    uDisc: { value: new Color() },
    uCurve: { value: look.curve },
    uHazeHeight: { value: look.haze },
    uDiscCos: { value: toCos(look.discDeg) },
    uDiscSoftCos: { value: toCos(look.discDeg + look.discSoftDeg) },
    uCoronaCos: { value: toCos(look.discDeg + look.coronaDeg) },
    uCoronaStrength: { value: look.coronaStrength },
    uSunDir: shading.uSunDir,
    uSunGlow: shading.uSunGlow,
  };
  return new ShaderMaterial({
    uniforms,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    toneMapped: false,
  });
}

/** Copia los colores de la atmósfera viva al cielo, en sRGB (sin asignar memoria). */
export function updateSkyMaterial(material: ShaderMaterial, live: LiveAtmosphere, look: SkyLook = SKY_LOOK): void {
  const u = material.uniforms as SkyUniforms;
  live.skyTop.getRGB(u.uTop.value, SRGBColorSpace);
  live.skyHorizon.getRGB(u.uHorizon.value, SRGBColorSpace);
  deriveHorizonFog(live, FOG_SCRATCH, look).getRGB(u.uFog.value, SRGBColorSpace);
  // Los uniforms guardan componentes crudas: aquí, sRGB. El disco es el sol hacia
  // el blanco: un núcleo que quema, como en las refs. 4 y 5.
  const disc = live.sun.getRGB(u.uDisc.value, SRGBColorSpace);
  disc.r += (1 - disc.r) * look.discWhite;
  disc.g += (1 - disc.g) * look.discWhite;
  disc.b += (1 - disc.b) * look.discWhite;
}
