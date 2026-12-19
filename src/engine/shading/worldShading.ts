import {
  Color,
  MeshStandardMaterial,
  ShaderChunk,
  Vector2,
  Vector3,
  type IUniform,
  type MeshStandardMaterialParameters,
  type WebGLProgramParametersWithUniforms,
} from "three";

/**
 * Sombreado común del mundo (H5, D-046/D-047): se inyecta con `onBeforeCompile`
 * sobre `MeshStandardMaterial`, así que luces, sombras y niebla siguen siendo las
 * de three, con tres añadidos:
 *
 * 1. **Niebla con resplandor**: el color de la niebla se aclara hacia el sol con
 *    la misma función que usa el cielo (`HAZE_GLSL`). En el horizonte, suelo con
 *    niebla y cielo dan el mismo color: no hay línea.
 * 2. **Sombra con tinte**: lo que la sombra proyectada oscurece gira hacia el
 *    tono de `shadowTint` (misma luminancia, otro matiz): sombras ciruela, nunca
 *    grises (ART_DIRECTION §2).
 * 3. **Translucidez** (solo pétalos, hojas y briznas): la luz del sol que llega
 *    por detrás de la lámina la atraviesa. A contraluz, la flor brilla en vez de
 *    caer a negro.
 *
 * Three aplica la niebla *después* del tone mapping y en sRGB (`fogColor` llega
 * en el espacio de salida). Por eso el resplandor también se calcula en sRGB.
 */

/** Uniforms compartidos por todos los materiales del mundo: uno por `<Canvas>`. */
export interface WorldShading {
  /** Mundo, unitario, hacia el disco solar. */
  uSunDir: IUniform<Vector3>;
  /** sRGB: color del resplandor, ya escalado por la fuerza del sol. */
  uSunGlow: IUniform<Color>;
  /** Lineal: matiz de la sombra a valor pleno (de `shadowTint`). */
  uShadowTint: IUniform<Color>;
  /** 0–1: cuánto gira la sombra proyectada hacia `uShadowTint`. */
  uShadowTintAmount: IUniform<number>;
}

export function createWorldShading(): WorldShading {
  return {
    uSunDir: { value: new Vector3(0, 1, 0) },
    uSunGlow: { value: new Color(0, 0, 0) },
    uShadowTint: { value: new Color(1, 1, 1) },
    uShadowTintAmount: { value: 0 },
  };
}

/** 0–1: cuánto gira la sombra proyectada hacia `uShadowTint` (0 sin sombras). */
export function setShadowTintAmount(shading: WorldShading, amount: number): void {
  shading.uShadowTintAmount.value = amount;
}

/**
 * Resplandor del sol sobre la bruma, en sRGB. Lo comparten la niebla de los
 * materiales y el cielo: así el horizonte casa a la fuerza. Mezcla en pantalla
 * (`screen`): aclara sin pasar de 1.
 */
export const HAZE_GLSL = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uSunGlow;
vec3 ffHaze( vec3 base, vec3 dirW ) {
  float s = max( dot( normalize( dirW ), uSunDir ), 0.0 );
  float glow = 0.55 * pow( s, 6.0 ) + 0.45 * pow( s, 48.0 );
  return 1.0 - ( 1.0 - base ) * ( 1.0 - clamp( uSunGlow * glow, 0.0, 1.0 ) );
}
`;

const COMMON_GLSL = /* glsl */ `
${HAZE_GLSL}
uniform vec3 uShadowTint;
uniform float uShadowTintAmount;
// La caja de sombras sigue a la cámara y es pequeña (D-047): cerca de su borde la
// sombra se desvanece, así no se ve la línea donde deja de haber sombras.
float ffShadowFade( const in float lit, const in vec4 coord ) {
  vec3 c = coord.xyz / coord.w;
  vec3 edge = min( c, 1.0 - c );
  return mix( 1.0, lit, smoothstep( 0.0, 0.12, min( min( edge.x, edge.y ), edge.z ) ) );
}
`;

/** Pétalos (D-085): cuánto se blanquea la luz, transmisión extra y borde a contraluz. */
const PETAL_WHITEN = 0.5;
const PETAL_GLOW = 1.6;
const PETAL_RIM = 1.4;

const TRANSMIT_GLSL = /* glsl */ `
#ifdef FF_TRANSLUCENT
uniform float uTranslucency;
// Pétalo amarillo (pulido 1, D-085): peso 1 en tonos amarillo-naranja saturados
// y con valor; 0 en hojas y briznas (verde: g > r) y en margaritas (blanco).
float ffPetal( const in vec3 c ) {
  float hi = max( c.r, max( c.g, c.b ) );
  float lo = min( c.r, min( c.g, c.b ) );
  float sat = ( hi - lo ) / max( hi, 1e-3 );
  return smoothstep( 0.6, 0.9, sat ) * step( c.g, c.r ) * smoothstep( 0.08, 0.3, hi );
}
// El sol dorado sobre un pétalo dorado multiplica el amarillo dos veces y lo
// vira a mostaza. En el pétalo, la luz se acerca a su gris de igual luminancia:
// amarillo limón-dorado, como en la ref. 5.
vec3 ffPetalLight( const in vec3 light, const in vec3 albedo ) {
  float lum = dot( light, vec3( 0.2126, 0.7152, 0.0722 ) );
  return mix( light, vec3( lum ), ${PETAL_WHITEN.toFixed(2)} * ffPetal( albedo ) );
}
// Contraluz: la luz que llega por la otra cara de la lámina la atraviesa. Con
// \`flatShading\` la normal siempre mira a la cámara, así que "por detrás" es
// dot(n, l) < 0. Más fuerte cuando se mira hacia el sol (dispersión hacia delante).
// \`lit\` es la sombra proyectada: una lámina fina tapa su propia cara trasera en
// el mapa de sombras, así que la sombra solo atenúa la luz que pasa, no la apaga.
void ffTransmit( const in IncidentLight directLight, const in float lit, const in vec3 n, const in vec3 viewDir, const in PhysicalMaterial mat, inout ReflectedLight reflected ) {
  float petal = ffPetal( mat.diffuseColor );
  vec3 light = ffPetalLight( directLight.color, mat.diffuseColor );
  float back = saturate( - dot( n, directLight.direction ) );
  float toward = saturate( dot( - viewDir, directLight.direction ) );
  float scatter = 0.35 + 0.65 * toward * toward * toward;
  float through = mix( 0.6, 1.0, lit ) * RECIPROCAL_PI * uTranslucency;
  // Un pétalo es más fino que una hoja: deja pasar más.
  reflected.directDiffuse += light * mat.diffuseColor * ( through * back * scatter * ( 1.0 + ${PETAL_GLOW.toFixed(2)} * petal ) );
  // Borde a contraluz: las caras vistas de canto, con el sol detrás, se encienden.
  float edge = 1.0 - saturate( abs( dot( n, viewDir ) ) );
  reflected.directDiffuse += light * mat.diffuseColor * ( through * petal * ${PETAL_RIM.toFixed(2)} * edge * edge * edge * toward * toward );
}
#endif
`;

const FOG_GLSL = /* glsl */ `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  vec3 ffViewW = transpose( mat3( viewMatrix ) ) * ( - vViewPosition );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, ffHaze( fogColor, ffViewW ), fogFactor );
#endif
`;

const SHADOW_TINT_GLSL = /* glsl */ `
{
  vec3 ffLuma = vec3( 0.2126, 0.7152, 0.0722 );
  float ffY = dot( outgoingLight, ffLuma );
  vec3 ffTinted = uShadowTint * ( ffY / max( dot( uShadowTint, ffLuma ), 1e-4 ) );
  // Una lámina translúcida en sombra sigue dejando pasar luz cálida: menos tinte,
  // o un pétalo dorado vira a salmón.
  #ifdef FF_TRANSLUCENT
  float ffTintK = 0.35;
  #else
  float ffTintK = 1.0;
  #endif
  outgoingLight = mix( outgoingLight, ffTinted, ffShade * uShadowTintAmount * ffTintK );
}
`;

const DIR_LIGHTS_START = "#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )";
const LOOP_END = "#pragma unroll_loop_end";
const RE_DIRECT_CALL =
  "RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );";
const DIR_SHADOW =
  /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\( directionalShadowMap\[ i \][^;]*?) : 1\.0;/;

let lightsChunk: string | null = null;

/**
 * `lights_fragment_begin` de three 0.186.1 con dos cambios en el bucle de luces
 * direccionales: guarda cuánto tapa la sombra (`ffShade`) y llama a la
 * translucidez después de la luz directa (ya sombreada). Si three cambia el
 * chunk, falla en voz alta en vez de pintar mal en silencio.
 */
function patchedLightsChunk(): string {
  if (lightsChunk) return lightsChunk;
  const source = ShaderChunk.lights_fragment_begin;
  const start = source.indexOf(DIR_LIGHTS_START);
  const end = start < 0 ? -1 : source.indexOf(LOOP_END, start);
  const section = start < 0 || end < 0 ? "" : source.slice(start, end);
  if (!DIR_SHADOW.test(section) || !section.includes(RE_DIRECT_CALL)) {
    throw new Error("worldShading: lights_fragment_begin de three cambió; revisa el parche (D-047)");
  }
  const patched = section
    .replace(
      DIR_SHADOW,
      "ffLit = ( directLight.visible && receiveShadow ) ? ffShadowFade( $1, vDirectionalShadowCoord[ i ] ) : 1.0; directLight.color *= ffLit; ffShade = max( ffShade, 1.0 - ffLit );",
    )
    .replace(
      RE_DIRECT_CALL,
      // Translucidez con la luz sin sombrear (se relee de \`directionalLight\`) y la
      // sombra aparte. \`ffLit\` vuelve a 1 para la siguiente luz.
      `#ifdef FF_TRANSLUCENT\n\t\tdirectLight.color = ffPetalLight( directLight.color, material.diffuseColor );\n\t\t#endif\n\t\t${RE_DIRECT_CALL}\n\t\t#ifdef FF_TRANSLUCENT\n\t\t{ IncidentLight ffRaw; getDirectionalLightInfo( directionalLight, ffRaw ); ffTransmit( ffRaw, ffLit, geometryNormal, geometryViewDir, material, reflectedLight ); }\n\t\t#endif\n\t\tffLit = 1.0;`,
    );
  lightsChunk = `float ffShade = 0.0;\nfloat ffLit = 1.0;\n${source.slice(0, start)}${patched}${source.slice(end)}`;
  return lightsChunk;
}

function replaceOnce(shader: string, search: string, replacement: string): string {
  if (!shader.includes(search)) throw new Error(`worldShading: falta "${search}" en el shader`);
  return shader.replace(search, replacement);
}

export interface WorldPatchOptions {
  /** Uniform propio de translucidez. Sin él, la lámina no deja pasar la luz. */
  translucency?: IUniform<number>;
  /**
   * Solo el terreno: entre estas distancias a la cámara (m) el color por vértice
   * gira hacia el atributo `ffCarpet` (el pétalo del capítulo). De lejos, donde
   * el relleno ya no se dibuja, el suelo se lee como campo lleno (D-052).
   */
  carpet?: { start: number; end: number };
  /**
   * Autoiluminación proporcional al color por vértice (H6, la mano). El guante
   * vive a un metro de la cámara y casi siempre a contraluz: solo con el relleno
   * frío, el marfil se lee gris-lavanda. Sumar `color × uLift` a la emisiva lo
   * sostiene sin aplanar las facetas y sin cambiar el matiz del puño ni de las
   * costuras (una emisiva plana sí lo haría).
   */
  lift?: IUniform<number>;
}

const CARPET_PARS_GLSL = /* glsl */ `
attribute vec3 ffCarpet;
uniform vec2 uCarpetRange;
`;

const CARPET_VERTEX_GLSL = /* glsl */ `
{
  vec4 ffWorld = modelMatrix * vec4( position, 1.0 );
  float ffFar = smoothstep( uCarpetRange.x, uCarpetRange.y, distance( ffWorld.xz, cameraPosition.xz ) );
  vColor.rgb = mix( vColor.rgb, ffCarpet, ffFar );
}
`;

/** Aplica el sombreado del mundo a un shader de `MeshStandardMaterial`. */
export function patchWorldShader(
  shader: WebGLProgramParametersWithUniforms,
  shading: WorldShading,
  options: WorldPatchOptions = {},
): void {
  Object.assign(shader.uniforms, shading);
  let fragment = shader.fragmentShader;
  if (options.translucency) {
    shader.uniforms.uTranslucency = options.translucency;
    fragment = `#define FF_TRANSLUCENT\n${fragment}`;
  }
  fragment = replaceOnce(fragment, "#include <common>", `#include <common>\n${COMMON_GLSL}`);
  fragment = replaceOnce(
    fragment,
    "#include <lights_physical_pars_fragment>",
    `#include <lights_physical_pars_fragment>\n${TRANSMIT_GLSL}`,
  );
  fragment = replaceOnce(fragment, "#include <lights_fragment_begin>", patchedLightsChunk());
  fragment = replaceOnce(fragment, "#include <opaque_fragment>", `${SHADOW_TINT_GLSL}\n#include <opaque_fragment>`);
  fragment = replaceOnce(fragment, "#include <fog_fragment>", FOG_GLSL);
  if (options.lift) {
    shader.uniforms.uLift = options.lift;
    fragment = replaceOnce(fragment, "#include <common>", "#include <common>\nuniform float uLift;");
    fragment = replaceOnce(
      fragment,
      "#include <emissivemap_fragment>",
      "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uLift;",
    );
  }
  shader.fragmentShader = fragment;

  if (options.carpet) {
    shader.uniforms.uCarpetRange = { value: new Vector2(options.carpet.start, options.carpet.end) };
    let vertex = replaceOnce(shader.vertexShader, "#include <common>", `#include <common>\n${CARPET_PARS_GLSL}`);
    vertex = replaceOnce(vertex, "#include <color_vertex>", `#include <color_vertex>\n${CARPET_VERTEX_GLSL}`);
    shader.vertexShader = vertex;
  }
}

/** Clave de programa: una variante por combinación de defines. */
export function worldProgramKey(options: WorldPatchOptions = {}): string {
  return `ff-world-4:${options.translucency ? "t" : "-"}:${options.carpet ? `c${options.carpet.start}-${options.carpet.end}` : "-"}:${options.lift ? "l" : "-"}`;
}

/**
 * Material del mundo sin viento (suelo, camino, flores del `/lab`). El llamador
 * es dueño del material: `dispose()` al terminar.
 */
export function createWorldMaterial(
  shading: WorldShading,
  parameters: MeshStandardMaterialParameters,
  options: WorldPatchOptions = {},
): MeshStandardMaterial {
  const material = new MeshStandardMaterial(parameters);
  material.onBeforeCompile = (shader) => patchWorldShader(shader, shading, options);
  material.customProgramCacheKey = () => worldProgramKey(options);
  return material;
}
