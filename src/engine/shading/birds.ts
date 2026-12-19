import { Color, DoubleSide, MathUtils, ShaderMaterial, SRGBColorSpace, Vector3, type IUniform } from "three";
import type { LiveAtmosphere } from "@/engine/atmosphere";
import { MAX_FLOCKS, type BirdSchedule } from "@/engine/birds";
import type { BirdsConfig } from "@/types/journey";

/**
 * Material de los pájaros (Pulido 4). Todo el vuelo va en el vertex shader con
 * el reloj del viento (`uWindTime`, que sigue en pausa): cruce por turnos,
 * formación suelta con bamboleo propio, ráfagas de aleteo y tramos de planeo.
 *
 * Color: una silueta cálida (`shadowTint` con algo de `fog`) y **transparente**.
 * La perspectiva aérea es la opacidad: se mezcla con lo que hay detrás (cielo,
 * nubes, bruma o montaña), así que los lejanos y los del final, con más
 * niebla, se ven más tenues sin calcular el cielo otra vez. La niebla de three
 * no sirve: a 100 m ya es total (como en las montañas, D-084).
 */

interface BirdUniforms {
  uWindTime: IUniform<number>;
  uTimeOffset: IUniform<number>;
  uCycle: IUniform<number>;
  uFlockStart: IUniform<number[]>;
  uFlockDur: IUniform<number[]>;
  uFlockFrom: IUniform<number[]>;
  uFlockTo: IUniform<number[]>;
  uFlockElev: IUniform<number[]>;
  uFlockDist: IUniform<number[]>;
  uFlockWeight: IUniform<number[]>;
  uSpan: IUniform<number>;
  uFlap: IUniform<number>;
  uFollow: IUniform<number>;
  uEyeHeight: IUniform<number>;
  uClearDir: IUniform<Vector3>;
  uClearCos: IUniform<number>;
  uClearSoftCos: IUniform<number>;
  uClearAmount: IUniform<number>;
  uFogDensity: IUniform<number>;
  uAerial: IUniform<number>;
  uOpacity: IUniform<number>;
  uColor: IUniform<Color>;
  [key: string]: IUniform;
}

const VERTEX = /* glsl */ `
#define MAX_FLOCKS ${MAX_FLOCKS}
attribute float aWing;
attribute vec4 aBird;
attribute vec3 aForm;
uniform float uWindTime;
uniform float uTimeOffset;
uniform float uCycle;
uniform float uFlockStart[ MAX_FLOCKS ];
uniform float uFlockDur[ MAX_FLOCKS ];
uniform float uFlockFrom[ MAX_FLOCKS ];
uniform float uFlockTo[ MAX_FLOCKS ];
uniform float uFlockElev[ MAX_FLOCKS ];
uniform float uFlockDist[ MAX_FLOCKS ];
uniform float uFlockWeight[ MAX_FLOCKS ];
uniform float uSpan;
uniform float uFlap;
uniform float uFollow;
uniform float uEyeHeight;
uniform vec3 uClearDir;
uniform float uClearCos;
uniform float uClearSoftCos;
uniform float uClearAmount;
uniform float uFogDensity;
uniform float uAerial;
uniform float uOpacity;
varying float vAlpha;
void main() {
  int f = int( aBird.x + 0.5 );
  float seed = aBird.y;
  float t = uWindTime + uTimeOffset;
  // Dónde va el cruce de su bandada (0–1); cada pájaro con su pequeño retraso.
  float u = ( mod( t - uFlockStart[ f ], uCycle ) - aBird.z ) / uFlockDur[ f ];
  float alive = step( 0.0, u ) * step( u, 1.0 );
  float fade = smoothstep( 0.0, 0.12, u ) * ( 1.0 - smoothstep( 0.88, 1.0, u ) );

  // Trayectoria: un arco a distancia fija alrededor de la cámara, con un rumbo
  // que serpentea un poco y una altura que ondula.
  float from = uFlockFrom[ f ];
  float to = uFlockTo[ f ];
  float az = mix( from, to, u ) + 0.035 * sin( u * 8.0 + float( f ) * 2.1 );
  vec3 dir = vec3( -sin( az ), 0.0, -cos( az ) );
  float dist = uFlockDist[ f ];
  // Siguen a la cámara en XZ, como las montañas: al caminar no se acercan.
  vec3 center = vec3( cameraPosition.x * uFollow, 0.0, cameraPosition.z * uFollow ) + dir * dist;
  center.y = uEyeHeight + dist * uFlockElev[ f ] * ( 1.0 + 0.07 * sin( u * 9.0 + float( f ) * 1.3 ) );
  vec3 fwd = vec3( -cos( az ), 0.0, sin( az ) ) * sign( to - from );
  vec3 side = vec3( fwd.z, 0.0, -fwd.x );
  vec3 up = vec3( 0.0, 1.0, 0.0 );

  // Formación suelta: cada uno se mece en su sitio (sin boids).
  vec3 form = aForm + vec3(
    sin( t * 0.7 + seed * 6.3 ) * 0.5,
    sin( t * 0.9 + seed * 4.1 ) * 0.35,
    sin( t * 0.5 + seed * 2.7 ) * 0.6
  );
  vec3 base = center + side * form.x + up * form.y - fwd * form.z;

  // Ráfagas de aleteo y tramos de planeo (alas quietas con un diedro leve).
  float gate = smoothstep( -0.1, 0.5, sin( t * 0.6 + seed * 17.0 ) );
  float beat = sin( t * uFlap * ( 0.9 + 0.2 * seed ) + seed * 6.2832 );
  float w = abs( aWing );
  vec2 p = position.xy;
  p.y += mix( 0.14, 0.4 * beat, gate ) * w;
  p.x *= 1.0 - 0.12 * gate * abs( beat ) * w;
  // Alabeo suave, propio de cada uno.
  float roll = 0.16 * sin( t * 0.8 + seed * 11.0 );
  p = vec2( cos( roll ) * p.x - sin( roll ) * p.y, sin( roll ) * p.x + cos( roll ) * p.y );
  // El plano del pájaro mira a la cámara (en horizontal): siempre se lee la «V».
  vec3 toBird = base - cameraPosition;
  vec3 across = normalize( vec3( -toBird.z, 0.0, toBird.x ) );
  float span = uSpan * aBird.w * alive;
  vec3 world = base + ( across * p.x + up * p.y ) * span;
  gl_Position = projectionMatrix * viewMatrix * vec4( world, 1.0 );

  // Opacidad: cruce, perspectiva aérea, zona del texto y etapa.
  vec3 look = world - cameraPosition;
  float range = length( look );
  float clearZone = smoothstep( uClearSoftCos, uClearCos, dot( look / max( range, 1e-3 ), uClearDir ) );
  float aerial = 1.0 - exp( - uFogDensity * range * uAerial );
  vAlpha = uOpacity * fade * alive * ( 1.0 - aerial ) * ( 1.0 - clearZone * uClearAmount ) * uFlockWeight[ f ];
}
`;

const FRAGMENT = /* glsl */ `
uniform vec3 uColor;
varying float vAlpha;
void main() {
  if ( vAlpha < 0.004 ) discard;
  gl_FragColor = vec4( uColor, vAlpha );
}
`;

/** Hueco del texto (título y mensaje, ~14° de semiancho): limpio hasta 16°, fundido hasta 24°. */
const CLEAR_DEG = 16;
const CLEAR_SOFT_DEG = 8;
/** Cuánto siguen a la cámara (las montañas: 0.86–0.97). */
const FOLLOW = 0.95;

const toCos = (deg: number) => Math.cos(MathUtils.degToRad(deg));
const pad = (values: number[]) => [...values, ...Array<number>(Math.max(0, MAX_FLOCKS - values.length)).fill(0)];

export interface BirdMaterialOptions {
  windTime: IUniform<number>;
  schedule: BirdSchedule;
  config: BirdsConfig;
  eyeHeight: number;
  /** Factor del aleteo (< 1 con `prefers-reduced-motion`). */
  flap: number;
  /** Dirección del título y del mensaje: ahí no pasan. Sin ella, no hay hueco. */
  clearDirection?: Readonly<Vector3>;
}

/** El llamador es dueño del material: `dispose()` al terminar. */
export function createBirdMaterial({ windTime, schedule, config, eyeHeight, flap, clearDirection }: BirdMaterialOptions): ShaderMaterial {
  const flocks = schedule.flocks;
  const uniforms: BirdUniforms = {
    uWindTime: windTime,
    uTimeOffset: { value: 0 },
    uCycle: { value: schedule.cycle },
    uFlockStart: { value: pad(flocks.map((s) => s.start)) },
    uFlockDur: { value: pad(flocks.map((s) => s.duration)) },
    uFlockFrom: { value: pad(flocks.map((s) => MathUtils.degToRad(s.flock.azimuthDeg[0]))) },
    uFlockTo: { value: pad(flocks.map((s) => MathUtils.degToRad(s.flock.azimuthDeg[1]))) },
    uFlockElev: { value: pad(flocks.map((s) => Math.tan(MathUtils.degToRad(s.flock.elevationDeg)))) },
    uFlockDist: { value: pad(flocks.map((s) => s.flock.distance)) },
    uFlockWeight: { value: pad(flocks.map(() => 1)) },
    uSpan: { value: config.wingspan },
    uFlap: { value: config.flapHz * Math.PI * 2 * flap },
    uFollow: { value: FOLLOW },
    uEyeHeight: { value: eyeHeight },
    uClearDir: { value: clearDirection ? new Vector3().copy(clearDirection) : new Vector3(0, -1, 0) },
    uClearCos: { value: clearDirection ? toCos(CLEAR_DEG) : 2 },
    uClearSoftCos: { value: clearDirection ? toCos(CLEAR_DEG + CLEAR_SOFT_DEG) : 1.5 },
    uClearAmount: { value: 0 },
    uFogDensity: { value: 0 },
    uAerial: { value: config.aerial },
    uOpacity: { value: config.opacity },
    uColor: { value: new Color() },
  };
  return new ShaderMaterial({
    uniforms,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
}

const SCRATCH = new Color();

export interface BirdFrame {
  /** 0–1: peso de la zona del texto (intro y final). */
  clear: number;
  /** 0–1: cuánto se está en la entrega o el ramo. Solo la bandada `finale` sigue. */
  ending: number;
}

/** Colores y pesos desde la atmósfera viva (sin asignar memoria). */
export function updateBirdMaterial(
  material: ShaderMaterial,
  live: LiveAtmosphere,
  schedule: BirdSchedule,
  config: BirdsConfig,
  frame: BirdFrame,
): void {
  const u = material.uniforms as BirdUniforms;
  SCRATCH.copy(live.shadowTint).lerp(live.fog, config.fogInShade).getRGB(u.uColor.value, SRGBColorSpace);
  u.uFogDensity.value = live.fogDensity;
  u.uClearAmount.value = frame.clear;
  const weights = u.uFlockWeight.value;
  schedule.flocks.forEach((slot, i) => {
    weights[i] = slot.flock.finale ? 1 : 1 - frame.ending;
  });
}

/** `?debug&birds=k`: la bandada `k` empieza a cruzar a los 2 s (para capturar). */
export function setBirdTimeOffset(material: ShaderMaterial, offset: number): void {
  (material.uniforms as BirdUniforms).uTimeOffset.value = offset;
}
