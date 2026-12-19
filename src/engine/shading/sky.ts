import { BackSide, Color, MathUtils, ShaderMaterial, SRGBColorSpace, Vector3, type IUniform } from "three";
import type { LiveAtmosphere } from "@/engine/atmosphere";
import { HAZE_GLSL, type WorldShading } from "./worldShading";

/**
 * Cielo procedural (H5, D-046; pulido 1, D-082/D-083):
 *
 * - degradado de 3 paradas `skyHorizon → banda → skyTop`, mezclado en **lineal**
 *   (en sRGB, naranja ↔ azul pasa por un gris malva). La banda es
 *   `skyHorizon` hacia `sun`: el dorado bajo de las refs. 4 y 5;
 * - bruma en el horizonte con el color de la niebla;
 * - sol: disco con núcleo que quema, corona y halo cálido ancho;
 * - rayos suaves alrededor del sol (`RAYS_GLSL`, también en las montañas);
 * - unas pocas nubes iluminadas desde abajo, fuera de donde aparecen el título de
 *   la intro y el mensaje final.
 *
 * La mezcla con la niebla se hace en sRGB y sin tone mapping: es el mismo espacio
 * en el que three mezcla la niebla (después del tone mapping). En el horizonte el
 * cielo vale exactamente `ffHaze(fog, dir)`, lo mismo que un suelo con niebla total.
 */

export interface SkyLook {
  /** Altura (seno) donde el horizonte ya es la banda dorada. */
  band: number;
  /** Cuánto se acerca la banda al token `sun` (0 = `skyHorizon`). */
  bandSun: number;
  /** Altura (seno) donde el cielo ya es `skyTop`. */
  top: number;
  /** En el final: cuánto pierde la banda hacia `sun` (fracción) y cuánto baja `top`. */
  finaleBandDrop: number;
  finaleTopDrop: number;
  /** Exponente del tramo banda → cenit: < 1 deja el cenit dominar antes. */
  curve: number;
  /** Altura (seno del ángulo) de la banda de bruma sobre el horizonte. */
  haze: number;
  /** Radio angular del disco solar, en grados. */
  discDeg: number;
  /** Borde suave del disco, en grados. */
  discSoftDeg: number;
  /** Cuánto se acerca el disco al blanco en el centro y en el borde (0 = el token `sun`). */
  discWhite: number;
  discRimWhite: number;
  /** Corona: halo estrecho y brillante pegado al disco (radio angular, grados). */
  coronaDeg: number;
  coronaStrength: number;
  /** Halo cálido ancho (`sun` hacia `skyHorizon`), solo en el cielo. */
  halo: number;
  haloPower: number;
  /** Rayos: fuerza (con la `sunIntensity` de referencia) y alcance angular (rad). */
  rays: number;
  raysReach: number;
  /**
   * Cuánto se acerca la niebla al color del cielo en lo alto de la banda de
   * bruma (0 = el token `fog` tal cual). Las colinas lejanas, con niebla total,
   * se leían como un muro (H9, D-079). Se aplica al cielo y a la niebla de la
   * escena por igual (`deriveHorizonFog`): en el horizonte siguen coincidiendo.
   */
  fogToHorizon: number;
  /** Nubes: umbral de cobertura (más alto, menos nubes), escala y opacidad. */
  cloudThreshold: number;
  cloudScale: number;
  cloudOpacity: number;
  /** Hueco sin nubes alrededor de la dirección del texto (grados: limpio, fundido). */
  clearDeg: number;
  clearSoftDeg: number;
}

export const SKY_LOOK: SkyLook = {
  band: 0.06,
  bandSun: 0.65,
  top: 0.42,
  finaleBandDrop: 0.6,
  finaleTopDrop: 0.14,
  curve: 0.7,
  haze: 0.06,
  discDeg: 2.2,
  discSoftDeg: 0.35,
  discWhite: 0.95,
  discRimWhite: 0.78,
  coronaDeg: 6,
  coronaStrength: 0.45,
  halo: 0.22,
  haloPower: 14,
  rays: 0.32,
  raysReach: 0.42,
  fogToHorizon: 0.8,
  cloudThreshold: 0.58,
  cloudScale: 1.9,
  cloudOpacity: 0.8,
  clearDeg: 20,
  clearSoftDeg: 12,
};

/** Octavas del fbm de las nubes: 3 en high y medium, 2 en low (D-083). */
export type CloudOctaves = 2 | 3;

const BAND = new Color();
const SKY_LOW = new Color();

/**
 * Color lineal del degradado a la altura `h` (seno), igual que `ffSky` del shader.
 * `live` guarda colores lineales, así que la mezcla coincide con la del GPU.
 */
export function skyGradientAt(live: LiveAtmosphere, h: number, target: Color, look: SkyLook = SKY_LOOK): Color {
  const hc = MathUtils.clamp(h, 0, 1);
  const stops = gradientStops(live, look);
  BAND.copy(live.skyHorizon).lerp(live.sun, stops.bandSun);
  target.copy(live.skyHorizon).lerp(BAND, MathUtils.smoothstep(hc, 0, look.band));
  const t = Math.pow(MathUtils.smoothstep(hc, look.band * 0.4, stops.top), look.curve);
  return target.lerp(live.skyTop, t);
}

/**
 * En el final el sol ya se está poniendo: la banda pierde el dorado (hacia el
 * naranja de `skyHorizon`) y el azul baja. Detrás del mensaje queda un cielo
 * más oscuro, así que el texto se lee igual que antes (D-082).
 */
function gradientStops(live: LiveAtmosphere, look: SkyLook): { bandSun: number; top: number } {
  const finale = finaleAmount(live.fogDensity);
  return { bandSun: look.bandSun * (1 - look.finaleBandDrop * finale), top: look.top - look.finaleTopDrop * finale };
}

/**
 * La niebla efectiva: `fog` mezclado hacia el degradado del cielo a la altura de
 * la banda de bruma (la misma curva del shader). Sin hex nuevos: todo sale de la
 * atmósfera viva.
 */
export function deriveHorizonFog(live: LiveAtmosphere, target: Color, look: SkyLook = SKY_LOOK): Color {
  skyGradientAt(live, look.haze, SKY_LOW, look);
  return target.copy(live.fog).lerp(SKY_LOW, look.fogToHorizon);
}

/** Lineal → sRGB y ruido de valor, compartidos por el cielo y las montañas. */
export const SKY_COMMON_GLSL = /* glsl */ `
vec3 ffToSrgb( vec3 c ) {
  return mix( c * 12.92, 1.055 * pow( max( c, 0.0 ), vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, c ) );
}
// Hash sin seno (Dave Hoskins): el de \`fract(sin(dot)·43758)\` amplifica el
// redondeo, y el compilador de ANGLE/D3D reordena \`dot(i + (1,0), k)\`: las
// esquinas de una celda no coincidían con las de la vecina y las nubes salían
// con cortes rectos (ronda 1).
float ffHash( vec2 p ) {
  vec3 p3 = fract( vec3( p.xyx ) * 0.1031 );
  p3 += dot( p3, p3.yzx + 33.33 );
  return fract( ( p3.x + p3.y ) * p3.z );
}
float ffNoise( vec2 p ) {
  vec2 i = floor( p );
  vec2 f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  float a = ffHash( i );
  float b = ffHash( i + vec2( 1.0, 0.0 ) );
  float c = ffHash( i + vec2( 0.0, 1.0 ) );
  float d = ffHash( i + vec2( 1.0, 1.0 ) );
  return mix( mix( a, b, f.x ), mix( c, d, f.x ), f.y );
}
`;

/**
 * Rayos de sol: estrías angulares alrededor del disco, más largas hacia abajo
 * (refs. 4 y 5), sin post-proceso. El ángulo entra al ruido como punto del
 * círculo, así no hay costura. Requiere `HAZE_GLSL` (`uSunDir`, `uSunGlow`) y
 * `SKY_COMMON_GLSL`. Devuelve un color para mezclar en pantalla.
 */
export const RAYS_GLSL = /* glsl */ `
uniform float uRays;
uniform float uRaysReach;
vec3 ffRays( vec3 dir ) {
  vec3 side = normalize( cross( uSunDir, vec3( 0.0, 1.0, 0.0 ) ) );
  vec3 up = cross( side, uSunDir );
  vec3 v = dir - uSunDir * dot( dir, uSunDir );
  float ang = atan( dot( v, up ), dot( v, side ) );
  float dist = acos( clamp( dot( dir, uSunDir ), -1.0, 1.0 ) );
  vec2 ring = vec2( cos( ang ), sin( ang ) );
  float streak = ffNoise( ring * 5.0 + 3.7 ) * ffNoise( ring * 11.0 + 9.1 );
  streak = smoothstep( 0.12, 0.62, streak );
  // Más rayos y más largos hacia abajo: la luz cae sobre el valle.
  float down = 0.35 + 0.65 * smoothstep( 0.3, -0.8, ring.y );
  float reach = uRaysReach * ( 0.6 + 0.8 * down );
  float fall = exp( - dist / reach ) * smoothstep( 0.02, 0.07, dist );
  return clamp( uSunGlow * ( uRays * streak * down * fall ), 0.0, 1.0 );
}
`;

interface SkyUniforms {
  uTopL: IUniform<Color>;
  uHorizonL: IUniform<Color>;
  uBandL: IUniform<Color>;
  uFog: IUniform<Color>;
  uDisc: IUniform<Color>;
  uDiscRim: IUniform<Color>;
  uHalo: IUniform<Color>;
  uCloudLit: IUniform<Color>;
  uCloudShade: IUniform<Color>;
  uBand: IUniform<number>;
  uTop: IUniform<number>;
  uCurve: IUniform<number>;
  uHazeHeight: IUniform<number>;
  uDiscCos: IUniform<number>;
  uDiscSoftCos: IUniform<number>;
  uCoronaCos: IUniform<number>;
  uCoronaStrength: IUniform<number>;
  uHaloPower: IUniform<number>;
  uRays: IUniform<number>;
  uRaysReach: IUniform<number>;
  uCloudThreshold: IUniform<number>;
  uCloudScale: IUniform<number>;
  uCloudAmount: IUniform<number>;
  uClearDir: IUniform<Vector3>;
  uClearCos: IUniform<number>;
  uClearSoftCos: IUniform<number>;
  [key: string]: IUniform;
}

const VERTEX = /* glsl */ `
varying vec3 vDirW;
void main() {
  // La esfera sigue a la cámara: la dirección es la posición en el mundo menos la cámara.
  vec4 world = modelMatrix * vec4( position, 1.0 );
  vDirW = world.xyz - cameraPosition;
  // Profundidad 1 (z = w): el cielo se dibuja después de lo opaco y solo pasa
  // donde no hay nada, así el early-Z descarta los píxeles tapados (Pulido 1).
  gl_Position = ( projectionMatrix * viewMatrix * world ).xyww;
}
`;

const FRAGMENT = /* glsl */ `
${HAZE_GLSL}
${SKY_COMMON_GLSL}
${RAYS_GLSL}
uniform vec3 uTopL;
uniform vec3 uHorizonL;
uniform vec3 uBandL;
uniform vec3 uFog;
uniform vec3 uDisc;
uniform vec3 uDiscRim;
uniform vec3 uHalo;
uniform vec3 uCloudLit;
uniform vec3 uCloudShade;
uniform float uBand;
uniform float uTop;
uniform float uCurve;
uniform float uHazeHeight;
uniform float uDiscCos;
uniform float uDiscSoftCos;
uniform float uCoronaCos;
uniform float uCoronaStrength;
uniform float uHaloPower;
uniform float uCloudThreshold;
uniform float uCloudScale;
uniform float uCloudAmount;
uniform vec3 uClearDir;
uniform float uClearCos;
uniform float uClearSoftCos;
varying vec3 vDirW;

vec3 ffScreen( vec3 a, vec3 b ) {
  return 1.0 - ( 1.0 - a ) * ( 1.0 - clamp( b, 0.0, 1.0 ) );
}

// Mismo cálculo que \`skyGradientAt\` (CPU).
vec3 ffSky( float h ) {
  float hc = clamp( h, 0.0, 1.0 );
  vec3 c = mix( uHorizonL, uBandL, smoothstep( 0.0, uBand, hc ) );
  return mix( c, uTopL, pow( smoothstep( uBand * 0.4, uTop, hc ), uCurve ) );
}

float ffFbm( vec2 p ) {
  float s = 0.0;
  float a = 0.5;
  for ( int i = 0; i < FF_CLOUD_OCTAVES; i++ ) {
    s += a * ffNoise( p );
    p = p * 2.03 + vec2( 17.1, 9.2 );
    a *= 0.5;
  }
  return s / ( 1.0 - pow( 0.5, float( FF_CLOUD_OCTAVES ) ) );
}

void main() {
  vec3 dir = normalize( vDirW );
  float h = dir.y;
  vec3 sky = ffToSrgb( ffSky( h ) );
  float toSun = dot( dir, uSunDir );

  // Nubes: pocas, bajas y medias, fuera del hueco del texto (título y mensaje).
  float band = smoothstep( 0.03, 0.09, h ) * ( 1.0 - smoothstep( 0.32, 0.62, h ) );
  float clear = smoothstep( uClearSoftCos, uClearCos, dot( dir, uClearDir ) );
  float allowed = band * ( 1.0 - clear ) * uCloudAmount;
  if ( allowed > 0.001 ) {
    // Alargadas a lo ancho (X): mirando hacia el camino se leen como bancos horizontales.
    vec2 q = dir.xz / ( h + 0.14 ) * uCloudScale * vec2( 0.45, 1.0 );
    float patches = smoothstep( 0.35, 0.65, ffNoise( q * 0.3 + vec2( 5.3, 1.7 ) ) );
    float cov = ffFbm( q );
    float dens = smoothstep( uCloudThreshold, uCloudThreshold + 0.14, cov ) * patches * allowed;
    if ( dens > 0.001 ) {
      // Iluminada desde abajo: si debajo (q más lejos del centro) hay menos nube, es su vientre.
      float below = ffFbm( q * 1.06 );
      float belly = clamp( ( cov - below ) * 7.0 + 0.5, 0.0, 1.0 );
      float thin = 1.0 - smoothstep( uCloudThreshold, uCloudThreshold + 0.3, cov );
      float near = pow( max( toSun, 0.0 ), 3.0 );
      float low = 1.0 - smoothstep( 0.05, 0.4, h );
      float lit = clamp( 0.1 + 0.5 * belly + 0.45 * near + 0.35 * low + 0.25 * thin, 0.0, 1.0 );
      sky = mix( sky, mix( uCloudShade, uCloudLit, lit ), dens );
    }
  }

  // Bruma: por debajo del horizonte y en la banda baja, el color de la niebla.
  float haze = 1.0 - smoothstep( 0.0, uHazeHeight, h );
  vec3 color = ffHaze( mix( sky, uFog, haze ), dir );

  // Halo cálido ancho, rayos y corona pegada al disco.
  color = ffScreen( color, uHalo * pow( max( toSun, 0.0 ), uHaloPower ) );
  color = ffScreen( color, ffRays( dir ) );
  float corona = smoothstep( uCoronaCos, uDiscSoftCos, toSun );
  color = ffScreen( color, uDisc * uCoronaStrength * corona * corona );
  // Disco: núcleo casi blanco y borde del color del sol.
  float disc = smoothstep( uDiscSoftCos, uDiscCos, toSun );
  float core = smoothstep( uDiscCos, 1.0, toSun );
  color = mix( color, mix( uDiscRim, uDisc, sqrt( core ) ), disc );
  // Tramado de ±½ nivel: sin bandas en un degradado tan largo.
  color += ( ffHash( gl_FragCoord.xy ) - 0.5 ) / 255.0;
  gl_FragColor = vec4( color, 1.0 );
}
`;

export interface SkyOptions {
  look?: SkyLook;
  cloudOctaves?: CloudOctaves;
  /**
   * Dirección (unitaria) que se deja sin nubes: la del título de la intro y del
   * mensaje final. Sin ella (el `/lab`), no hay hueco.
   */
  clearDirection?: Readonly<Vector3>;
}

const toCos = (deg: number) => Math.cos((deg * Math.PI) / 180);

/** El llamador es dueño del material: `dispose()` al terminar. */
export function createSkyMaterial(shading: WorldShading, options: SkyOptions = {}): ShaderMaterial {
  const look = options.look ?? SKY_LOOK;
  const uniforms: SkyUniforms = {
    uTopL: { value: new Color() },
    uHorizonL: { value: new Color() },
    uBandL: { value: new Color() },
    uFog: { value: new Color() },
    uDisc: { value: new Color() },
    uDiscRim: { value: new Color() },
    uHalo: { value: new Color() },
    uCloudLit: { value: new Color() },
    uCloudShade: { value: new Color() },
    uBand: { value: look.band },
    uTop: { value: look.top },
    uCurve: { value: look.curve },
    uHazeHeight: { value: look.haze },
    uDiscCos: { value: toCos(look.discDeg) },
    uDiscSoftCos: { value: toCos(look.discDeg + look.discSoftDeg) },
    uCoronaCos: { value: toCos(look.discDeg + look.coronaDeg) },
    uCoronaStrength: { value: look.coronaStrength },
    uHaloPower: { value: look.haloPower },
    uRays: { value: look.rays },
    uRaysReach: { value: look.raysReach },
    uCloudThreshold: { value: look.cloudThreshold },
    uCloudScale: { value: look.cloudScale },
    uCloudAmount: { value: 1 },
    uClearDir: { value: options.clearDirection ? new Vector3().copy(options.clearDirection) : new Vector3(0, -1, 0) },
    uClearCos: { value: options.clearDirection ? toCos(look.clearDeg) : 2 },
    uClearSoftCos: { value: options.clearDirection ? toCos(look.clearDeg + look.clearSoftDeg) : 1.5 },
    uSunDir: shading.uSunDir,
    uSunGlow: shading.uSunGlow,
  };
  return new ShaderMaterial({
    uniforms,
    defines: { FF_CLOUD_OCTAVES: options.cloudOctaves ?? 3 },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
}

const SCRATCH = new Color();
const WHITE = new Color(1, 1, 1);

/**
 * 0–1: cuánto se parece la atmósfera viva a la del final. En el final la niebla
 * sube (`fogDensity` 0.022 → 0.030) y las nubes se retiran a la vez que la
 * transición (D-083). Sin campo nuevo en el contrato: se deriva de un token que
 * ya existe.
 */
export function finaleAmount(fogDensity: number): number {
  return MathUtils.smoothstep(fogDensity, 0.022, 0.03);
}

/** Copia los colores de la atmósfera viva al cielo (sin asignar memoria). */
export function updateSkyMaterial(
  material: ShaderMaterial,
  live: LiveAtmosphere,
  sunStrength: number,
  look: SkyLook = SKY_LOOK,
): void {
  const u = material.uniforms as SkyUniforms;
  // El degradado se mezcla en lineal: los colores vivos ya lo son.
  u.uTopL.value.copy(live.skyTop);
  u.uHorizonL.value.copy(live.skyHorizon);
  const stops = gradientStops(live, look);
  u.uBandL.value.copy(live.skyHorizon).lerp(live.sun, stops.bandSun);
  u.uTop.value = stops.top;
  // El resto se mezcla en sRGB (componentes crudas en el uniform).
  deriveHorizonFog(live, SCRATCH, look).getRGB(u.uFog.value, SRGBColorSpace);
  // Disco: el sol hacia el blanco, más en el centro que en el borde (núcleo que quema).
  SCRATCH.copy(live.sun).lerp(WHITE, look.discWhite).getRGB(u.uDisc.value, SRGBColorSpace);
  SCRATCH.copy(live.sun).lerp(WHITE, look.discRimWhite).getRGB(u.uDiscRim.value, SRGBColorSpace);
  // Halo cálido: entre el sol y el horizonte, con la fuerza relativa del sol.
  SCRATCH.copy(live.sun).lerp(live.skyHorizon, 0.4).getRGB(u.uHalo.value, SRGBColorSpace);
  u.uHalo.value.multiplyScalar(look.halo * sunStrength);
  // Los rayos usan `uSunGlow`, que ya va escalado por la fuerza del sol.
  u.uRays.value = look.rays;
  // Nubes: vientre del sol hacia el horizonte; cuerpo del cenit con algo de sombra y de bruma.
  SCRATCH.copy(live.sun).lerp(live.skyHorizon, 0.45).lerp(WHITE, 0.25).getRGB(u.uCloudLit.value, SRGBColorSpace);
  SCRATCH.copy(live.skyTop).lerp(live.shadowTint, 0.25).lerp(live.fog, 0.3).getRGB(u.uCloudShade.value, SRGBColorSpace);
  const finale = finaleAmount(live.fogDensity);
  u.uCloudAmount.value = (1 - 0.4 * finale) * look.cloudOpacity;
}
