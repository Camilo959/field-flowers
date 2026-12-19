"use client";

import { Text } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import {
  Color,
  MathUtils,
  MeshBasicMaterial,
  PlaneGeometry,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
  type Group,
  type IUniform,
  type Mesh,
} from "three";
import { artFlowers } from "@/content/journey.config";
import { MESSAGE_START_SEC } from "@/engine/hand/choreography";
import type { JourneyPath } from "@/engine/pathCurve";
import { useDisposeOnChange } from "@/hooks/useDisposeOnChange";
import type { JourneyRuntime } from "@/hooks/useJourney";
import type { JourneyConfig } from "@/types/journey";
import { handoffDistance } from "../handoffMotion";

/**
 * Fuente para troika: Newsreader Italic 400, la misma de `next/font`, pasada a
 * woff estático (troika no lee woff2). Ver D-069.
 */
const MESSAGE_FONT = "/fonts/newsreader-italic-400.woff";
/** Distancia del texto a la cámara final (m) y altura angular de su centro sobre el horizonte. */
const DISTANCE_M = 9;
export const MESSAGE_ELEVATION_DEG = 17;
/** Tamaño del texto como fracción del alto visible a esa distancia (≈ 31 px a 1000 px de alto). */
const EM_OF_VIEW = 0.031;
/** Ancho máximo: ~34 caracteres (ART_DIRECTION §7) y nunca más que esta fracción del ancho visible. */
const MAX_EM = 15.5;
const MAX_VIEW_WIDTH = 0.8;
/**
 * En vertical el alto visible es el mismo pero el ancho no: a tamaño completo
 * el párrafo se iba a 6 líneas y lo tapaba el ramo. Se reduce con el aspecto,
 * con un mínimo (~20 px en un teléfono de 844 px de alto).
 */
const PORTRAIT_ASPECT = 0.75;
const PORTRAIT_MIN_SCALE = 0.76;
const PORTRAIT_VIEW_WIDTH = 0.88;
/** Aparición por palabras (ART_DIRECTION §7, llevada al mundo): retraso entre palabras y fundido (s). */
const WORD_STAGGER_SEC = 0.13;
const WORD_FADE_SEC = 0.9;
/** Sube al aparecer, en fracciones del tamaño de letra. */
const RISE_EM = 0.3;
/** Con `prefers-reduced-motion`: sin subida y más rápido. */
const REDUCED_STAGGER_SEC = 0.05;
const REDUCED_FADE_SEC = 0.5;
/**
 * Bruma detrás del texto (el scrim de ART_DIRECTION §3b llevado al mundo):
 * margen alrededor del párrafo en fracciones del tamaño de letra, inicio del
 * borde suave (distancia radial). Aparece al ritmo de las palabras: si se
 * adelanta, con medio párrafo encendido se lee como una mancha (ronda 2).
 */
const MIST_MARGIN_X_EM = 3.4;
const MIST_MARGIN_Y_EM = 3;
const MIST_PLATEAU = 0.3;
/** Fracción de la opacidad del token: a pleno se leía como mancha (como en D-054, ronda 1). */
const MIST_STRENGTH = 0.62;
/** Fracción de la aparición completa del párrafo que tarda la bruma. */
const MIST_FADE_OF_REVEAL = 0.75;

/** `rgba(r,g,b,a)` del token `textScrim` → color y opacidad. */
function parseScrim(rgba: string): { color: Color; alpha: number } {
  const parts = rgba.match(/[\d.]+/g)?.map(Number) ?? [];
  const [r = 0, g = 0, b = 0, a = 1] = parts;
  return {
    color: new Color().setRGB(r / 255, g / 255, b / 255, SRGBColorSpace),
    alpha: a,
  };
}

interface MistUniforms {
  uColor: IUniform<Color>;
  uOpacity: IUniform<number>;
  uPlateau: IUniform<number>;
}

/** Plano sin textura con caída radial suave: sin borde visible, color sombra. */
function createMistMaterial(uniforms: MistUniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...uniforms },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    vertexShader: /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
uniform float uPlateau;
varying vec2 vUv;
void main() {
  float d = length(vUv);
  float k = 1.0 - smoothstep(uPlateau, 1.0, d);
  gl_FragColor = vec4(uColor, uOpacity * k * k * (3.0 - 2.0 * k));
}`,
  });
}

function setMist(uniforms: MistUniforms, opacity: number): void {
  uniforms.uOpacity.value = opacity;
}

/** Lo que usamos de la malla de troika (drei la expone sin tipos). */
interface TroikaText extends Mesh {
  colorRanges: Record<number, number> | null;
  textRenderInfo: { blockBounds: [number, number, number, number] } | null;
  sync(callback?: () => void): void;
}

interface RevealUniforms {
  uFfTime: IUniform<number>;
  uFfStagger: IUniform<number>;
  uFfFade: IUniform<number>;
  uFfRise: IUniform<number>;
  uFfFill: IUniform<number>;
  uFfInk: IUniform<Color>;
}

function setReveal(
  uniforms: RevealUniforms,
  time: number,
  stagger: number,
  fade: number,
  rise: number,
  fill: number,
): void {
  uniforms.uFfTime.value = time;
  uniforms.uFfStagger.value = stagger;
  uniforms.uFfFade.value = fade;
  uniforms.uFfRise.value = rise;
  uniforms.uFfFill.value = fill;
}

/** Caja del mensaje en pantalla (px), para medir el contraste con `?debug`. */
export interface MessageBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Índice de palabra codificado en el color de cada glifo (canal R): troika lo
 * reparte por carácter y respeta las ligaduras ("fl"). El shader lo lee de
 * `aTroikaGlyphColor` y el color real sale de `uFfInk`.
 */
function wordRanges(message: string): Record<number, number> {
  const ranges: Record<number, number> = {};
  let word = -1;
  for (let i = 0; i < message.length; i++) {
    const starts = message[i] !== " " && (i === 0 || message[i - 1] === " ");
    if (starts) {
      word = Math.min(255, word + 1);
      ranges[i] = word << 16;
    }
  }
  return ranges;
}

/**
 * Material base del texto: marfil sin tone mapping ni niebla (contraste medido,
 * D-070), con la aparición por palabras en el shader. Troika deriva su material
 * de este y encadena este `onBeforeCompile` antes de su propio parche.
 */
function createMessageMaterial(uniforms: RevealUniforms): MeshBasicMaterial {
  const material = new MeshBasicMaterial({
    toneMapped: false,
    fog: false,
    transparent: true,
    depthWrite: false,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uFfTime;\nuniform float uFfStagger;\nuniform float uFfFade;\nuniform float uFfRise;\nvarying float vFfReveal;",
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
{
  float ffT = clamp( ( uFfTime - aTroikaGlyphColor.r * uFfStagger ) / uFfFade, 0.0, 1.0 );
  vFfReveal = ffT * ffT * ( 3.0 - 2.0 * ffT );
  transformed.y -= ( 1.0 - vFfReveal ) * uFfRise;
}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform bool uTroikaUseGlyphColors;\nuniform vec3 uFfInk;\nuniform float uFfFill;\nvarying float vFfReveal;",
      )
      .replace(
        "#include <color_fragment>",
        // El relleno usa la tinta; el halo (pase de contorno de troika) conserva su color.
        "#include <color_fragment>\nif ( uTroikaUseGlyphColors ) { diffuseColor.rgb = uFfInk; diffuseColor.a *= uFfFill; }\ndiffuseColor.a *= vFfReveal;",
      );
  };
  material.customProgramCacheKey = () => "ff-sky-message-1";
  return material;
}

interface Props {
  runtimeRef: RefObject<JourneyRuntime>;
  config: JourneyConfig;
  path: JourneyPath;
  reducedMotion: boolean;
  /** `?debug&msg=bg`: sin relleno, solo el halo (para medir el fondo real). */
  hideFill: boolean;
  /** Solo con `?debug`: caja en pantalla. */
  boxRef: RefObject<MessageBox | null> | null;
}

/**
 * El mensaje final escrito en el cielo, sobre el ramo (H7): sin caja ni modal,
 * fijo en el mundo frente a la cámara quieta del final. Aparece por palabras al
 * terminar de brotar el ramo y se queda. Tipografía del proyecto vía troika
 * (SDF), halo en `Shade` como el `text-shadow` del 2D.
 */
export function SkyMessage({ runtimeRef, config, path, reducedMotion, hideFill, boxRef }: Props) {
  const message = config.copy.finalMessage;
  const textRef = useRef<TroikaText>(null);
  const groupRef = useRef<Group>(null);
  const mistRef = useRef<Mesh>(null);
  const { camera, size } = useThree();
  const fov = "fov" in camera && typeof camera.fov === "number" ? camera.fov : config.camera.fov;

  const uniforms = useMemo<RevealUniforms>(
    () => ({
      uFfTime: { value: -1 },
      uFfStagger: { value: WORD_STAGGER_SEC },
      uFfFade: { value: WORD_FADE_SEC },
      uFfRise: { value: 0 },
      uFfFill: { value: 1 },
      uFfInk: { value: new Color(artFlowers.textOnSky) },
    }),
    [],
  );
  const material = useMemo(() => createMessageMaterial(uniforms), [uniforms]);
  const scrim = useMemo(() => parseScrim(artFlowers.textScrim), []);
  const mistUniforms = useMemo<MistUniforms>(
    () => ({
      uColor: { value: scrim.color },
      uOpacity: { value: 0 },
      uPlateau: { value: MIST_PLATEAU },
    }),
    [scrim],
  );
  const mistMaterial = useMemo(() => createMistMaterial(mistUniforms), [mistUniforms]);
  const mistGeometry = useMemo(() => new PlaneGeometry(1, 1), []);
  const resources = useMemo(() => [material, mistMaterial, mistGeometry], [material, mistMaterial, mistGeometry]);
  useDisposeOnChange(resources);

  // Dónde: la pose final de la cámara (FirstPersonRig en `bouquet`), hacia delante y arriba.
  const placement = useMemo(() => {
    const end = path.pointAt(1, new Vector3());
    const tangent = path.tangentAt(1, new Vector3());
    const eye = end.clone().addScaledVector(tangent, handoffDistance(path.length, config.timing.walkSec));
    eye.y = config.camera.eyeHeight;
    const forward = new Vector3(tangent.x, 0, tangent.z).normalize();
    const position = eye
      .clone()
      .addScaledVector(forward, DISTANCE_M)
      .setY(eye.y + DISTANCE_M * Math.tan(MathUtils.degToRad(MESSAGE_ELEVATION_DEG)));
    return { eye, position, distance: position.distanceTo(eye) };
  }, [path, config.timing.walkSec, config.camera.eyeHeight]);

  // Cuánto: en proporción a lo que se ve a esa distancia; en vertical se estrecha.
  const layout = useMemo(() => {
    const viewH = 2 * placement.distance * Math.tan(MathUtils.degToRad(fov) / 2);
    const aspect = size.width / Math.max(1, size.height);
    const fontSize = viewH * EM_OF_VIEW * MathUtils.clamp(aspect / PORTRAIT_ASPECT, PORTRAIT_MIN_SCALE, 1);
    const widthShare = aspect < 1 ? PORTRAIT_VIEW_WIDTH : MAX_VIEW_WIDTH;
    return {
      fontSize,
      maxWidth: Math.min(fontSize * MAX_EM, viewH * aspect * widthShare),
    };
  }, [placement.distance, fov, size.width, size.height]);

  const ranges = useMemo(() => wordRanges(message), [message]);
  const wordCount = Object.keys(ranges).length;

  useLayoutEffect(() => {
    const text = textRef.current;
    if (!text) return;
    text.colorRanges = ranges;
    text.sync();
  }, [ranges]);

  useLayoutEffect(() => {
    groupRef.current?.lookAt(placement.eye);
  }, [placement]);

  useFrame((state) => {
    const text = textRef.current;
    const mist = mistRef.current;
    if (!text || !mist) return;
    const r = runtimeRef.current;
    const t =
      r.stage === "handoff"
        ? r.stageTime - MESSAGE_START_SEC
        : r.stage === "bouquet"
          ? config.timing.handoffSec - MESSAGE_START_SEC + r.stageTime
          : -1;
    text.visible = t > 0;
    const bounds = text.textRenderInfo?.blockBounds;
    mist.visible = text.visible && bounds !== undefined;
    if (bounds) {
      const em = layout.fontSize;
      mist.scale.set(
        bounds[2] - bounds[0] + 2 * MIST_MARGIN_X_EM * em,
        bounds[3] - bounds[1] + 2 * MIST_MARGIN_Y_EM * em,
        1,
      );
      mist.position.set((bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2, 0);
    }
    const stagger = reducedMotion ? REDUCED_STAGGER_SEC : WORD_STAGGER_SEC;
    const reveal = (wordCount - 1) * stagger + (reducedMotion ? REDUCED_FADE_SEC : WORD_FADE_SEC);
    const mistIn = MathUtils.clamp(t / (reveal * MIST_FADE_OF_REVEAL), 0, 1);
    setMist(mistUniforms, scrim.alpha * MIST_STRENGTH * mistIn * mistIn * (3 - 2 * mistIn));
    setReveal(
      uniforms,
      t,
      reducedMotion ? REDUCED_STAGGER_SEC : WORD_STAGGER_SEC,
      reducedMotion ? REDUCED_FADE_SEC : WORD_FADE_SEC,
      reducedMotion ? 0 : layout.fontSize * RISE_EM,
      hideFill ? 0 : 1,
    );

    const box = boxRef?.current;
    if (boxRef && bounds && text.visible) {
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      for (const [bx, by] of [
        [bounds[0], bounds[1]],
        [bounds[2], bounds[1]],
        [bounds[0], bounds[3]],
        [bounds[2], bounds[3]],
      ]) {
        const p = new Vector3(bx, by, 0).applyMatrix4(text.matrixWorld).project(state.camera);
        const sx = ((p.x + 1) / 2) * state.size.width;
        const sy = ((1 - p.y) / 2) * state.size.height;
        x0 = Math.min(x0, sx);
        y0 = Math.min(y0, sy);
        x1 = Math.max(x1, sx);
        y1 = Math.max(y1, sy);
      }
      const next = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
      if (box) Object.assign(box, next);
      else boxRef.current = next;
    }
  });

  return (
    <group ref={groupRef} position={placement.position}>
      <mesh ref={mistRef} geometry={mistGeometry} material={mistMaterial} frustumCulled={false} renderOrder={19} />
      <Text
        ref={textRef}
        font={MESSAGE_FONT}
        fontSize={layout.fontSize}
        maxWidth={layout.maxWidth}
        lineHeight={1.4}
        textAlign="center"
        anchorX="center"
        anchorY="middle"
        material={material}
        outlineWidth={0}
        outlineBlur="45%"
        outlineColor={config.finale.atmosphere.shadowTint}
        outlineOpacity={0.55}
        sdfGlyphSize={64}
        frustumCulled={false}
        renderOrder={20}
      >
        {message}
      </Text>
    </group>
  );
}
