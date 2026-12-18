"use client";

import { useGSAP } from "@gsap/react";
import { useFrame } from "@react-three/fiber";
import gsap from "gsap";
import { useMemo, useRef, type RefObject } from "react";
import { MathUtils, Matrix4, Quaternion, Vector3, type Group, type Mesh } from "three";
import { FLOWER_MATERIAL_PARAMS, FLOWER_TRANSLUCENCY } from "@/engine/flowers/material";
import { buildFlower } from "@/engine/flowers/registry";
import type { WindUniforms } from "@/engine/flowers/wind";
import {
  FLIGHT_ARC_M,
  FLIGHT_ARC_REDUCED_M,
  OFFER_WINDOW,
  PICKUP_WINDOW,
  collectedAt,
  pickupPhase,
  holdMatrices,
  pickupSpots,
  plantedMatrix,
  type PickupSpot,
} from "@/engine/hand/choreography";
import { GLOVE_DEFAULTS, buildGlove, createGloveMaterial, glovePalette } from "@/engine/hand/glove";
import { blendMatrices } from "@/engine/hand/matrix";
import {
  GLOVE_POSES,
  blendFingers,
  blendPlacement,
  blendPose,
  copyPose,
  createPose,
  poseQuaternion,
  portraitFraming,
  type Framing,
  type GlovePose,
} from "@/engine/hand/poses";
import type { JourneyPath } from "@/engine/pathCurve";
import { createWorldMaterial, type WorldShading } from "@/engine/shading/worldShading";
import { useDisposeOnChange } from "@/hooks/useDisposeOnChange";
import type { JourneyRuntime } from "@/hooks/useJourney";
import type { JourneyConfig } from "@/types/journey";
import { FRAME_ORDER, MAX_DELTA_SEC } from "../frameOrder";
import { GloveRig, type GloveSockets } from "./GloveRig";
import type { HandSeam } from "./handSeam";

gsap.registerPlugin(useGSAP);

const { float: FLOAT, beckon: BECKON, open: OPEN, shake: SHAKE, grip: GRIP, catch: CATCH, hold: HOLD, offer: OFFER } = GLOVE_POSES;

/** Con `prefers-reduced-motion`: flotación y vaivén a esta fracción. */
const REDUCED_MOTION = 0.3;
/** Y las coreografías por etapa duran esta fracción (transiciones más cortas). */
const REDUCED_TEMPO = 0.6;
/**
 * Realce leve de la flor héroe (H7, pendiente de H6): `lift` del sombreado del
 * mundo, como el guante pero más bajo. Destaca sin parecer de otro mundo.
 */
const HERO_LIFT = 0.12;
/** Oler: el guante acerca el ramo hacia ti y lo sube un poco (m, cámara). */
const SMELL_REACH: readonly [number, number, number] = [0, -0.035, 0.1];
/** Giro de muñeca que acompaña al giro del ramo (fracción del giro). */
const TURN_WRIST = 0.25;

/** Pesos que mezclan las poses. GSAP los anima; `useFrame` los lee. */
interface Channels {
  hand: { approach: number; close: number; squeeze: number; toWalk: number };
  pick: { release: number; lift: number; fly: number; close: number; tuck: number; regrip: number };
  offer: { release: number; present: number; bunch: number };
  hover: { wave: number };
}

const createChannels = (): Channels => ({
  hand: { approach: 0, close: 0, squeeze: 0, toWalk: 0 },
  pick: { release: 0, lift: 0, fly: 0, close: 0, tuck: 0, regrip: 0 },
  offer: { release: 0, present: 0, bunch: 0 },
  hover: { wave: 0 },
});

interface Timelines {
  /** Segundos de la etapa `hand`. */
  hand: gsap.core.Timeline;
  /** Metros de cámara desde `PICKUP_WINDOW.start`. */
  pick: gsap.core.Timeline;
  /** Segundos de la etapa `handoff`. */
  offer: gsap.core.Timeline;
}

/**
 * Coreografías en pausa: no corren con el reloj de GSAP, se **arrastran** cada
 * frame con el tiempo de la etapa o con la distancia recorrida. Así respetan la
 * pausa (`timeScale`), el reinicio y los saltos de `?debug` sin estado extra.
 */
function buildTimelines(c: Channels, reduced: boolean): Timelines {
  const k = reduced ? REDUCED_TEMPO : 1;
  const soft = "power2.inOut";

  const hand = gsap.timeline({ paused: true });
  hand
    .fromTo(c.hand, { approach: 0 }, { approach: 1, duration: 1.3 * k, ease: reduced ? soft : "power3.inOut" }, 0)
    .fromTo(c.hand, { close: 0 }, { close: 1, duration: 0.55 * k, ease: "power2.in" }, 1.2 * k)
    .fromTo(c.hand, { squeeze: 0 }, { squeeze: 1, duration: 0.16, ease: "power2.out" }, 1.75 * k)
    // De vuelta con rebote: `back` cruza el cero y la mano "late" una vez.
    .to(c.hand, { squeeze: 0, duration: 0.6, ease: reduced ? "power2.out" : "back.out(3)" }, 1.75 * k + 0.16)
    .fromTo(c.hand, { toWalk: 0 }, { toWalk: 1, duration: 2 * k, ease: soft }, 2.4 * k);

  const W = PICKUP_WINDOW;
  const at = (meters: number) => meters - W.start;
  const span = (window: readonly [number, number]) => window[1] - window[0];
  const pick = gsap.timeline({ paused: true });
  pick
    .fromTo(c.pick, { release: 0 }, { release: 1, duration: span(W.release), ease: soft }, at(W.release[0]))
    .fromTo(c.pick, { lift: 0 }, { lift: 1, duration: span(W.lift), ease: reduced ? soft : "back.out(2.5)" }, at(W.lift[0]))
    .fromTo(c.pick, { fly: 0 }, { fly: 1, duration: span(W.fly), ease: "power2.inOut" }, at(W.fly[0]))
    .fromTo(c.pick, { close: 0 }, { close: 1, duration: span(W.close), ease: reduced ? soft : "back.out(1.6)" }, at(W.close[0]))
    .fromTo(c.pick, { tuck: 0 }, { tuck: 1, duration: span(W.tuck), ease: soft }, at(W.tuck[0]))
    .fromTo(c.pick, { regrip: 0 }, { regrip: 1, duration: span(W.regrip), ease: soft }, at(W.regrip[0]));

  const O = OFFER_WINDOW;
  const offer = gsap.timeline({ paused: true });
  offer
    .fromTo(c.offer, { release: 0 }, { release: 1, duration: span(O.release) * k, ease: soft }, O.release[0] * k)
    .fromTo(c.offer, { present: 0 }, { present: 1, duration: span(O.present) * k, ease: soft }, O.present[0] * k)
    .fromTo(c.offer, { bunch: 0 }, { bunch: 1, duration: span(O.bunch) * k, ease: reduced ? soft : "power3.inOut" }, O.bunch[0] * k);

  return { hand, pick, offer };
}

interface HeldFlower {
  spot: PickupSpot;
  geometry: ReturnType<typeof buildFlower>;
  /** Plantada en el borde del camino (mundo). */
  planted: Matrix4;
  /** Locales al anclaje: agarrada en el puño y en el manojo. */
  held: Matrix4;
  bunch: Matrix4;
}

const Z_AXIS = new Vector3(0, 0, 1);

interface Props {
  runtimeRef: RefObject<JourneyRuntime>;
  path: JourneyPath;
  config: JourneyConfig;
  shading: WorldShading;
  wind: WindUniforms;
  heightAt(x: number, z: number): number;
  castShadow: boolean;
  reducedMotion: boolean;
  seamRef: RefObject<HandSeam>;
}

/**
 * El guante del recorrido (H6). Vive en el espacio de la cámara y resuelve su
 * pose cada frame como pose base de la etapa + pesos de GSAP + vaivén:
 *
 * - `intro`: flota detrás del botón; con hover/foco se inclina y saluda.
 * - `hand`: se acerca, gira la palma, te toma la mano y aprieta.
 * - `walking`: abajo a la derecha, tirando suave al ritmo del paso del rig. En
 *   cada campo atrapa una flor héroe y la guarda en el borde del puño.
 * - `handoff`/`bouquet`: te suelta y ofrece el ramo al centro. Desde aquí las
 *   flores las dibuja `Bouquet` (H7); el guante acerca el ramo al oler y
 *   acompaña el giro con la muñeca.
 */
export function JourneyHand({ runtimeRef, path, config, shading, wind, heightAt, castShadow, reducedMotion, seamRef }: Props) {
  const model = useMemo(() => buildGlove(GLOVE_DEFAULTS, glovePalette(), config.glove.fingerCount), [config.glove.fingerCount]);
  const gloveMaterial = useMemo(() => createGloveMaterial(shading).material, [shading]);
  const flowerMaterial = useMemo(
    () =>
      createWorldMaterial(shading, FLOWER_MATERIAL_PARAMS, {
        translucency: { value: FLOWER_TRANSLUCENCY },
        lift: { value: HERO_LIFT },
      }),
    [shading],
  );
  const flowers = useMemo<HeldFlower[]>(
    () =>
      pickupSpots(config.chapters).map((spot, k) => {
        const geometry = buildFlower(spot.flower, "hero");
        geometry.computeBoundingBox();
        const height = geometry.boundingBox?.max.y ?? 1;
        const planted = plantedMatrix(spot, path, heightAt);
        return { spot, geometry, planted, ...holdMatrices(spot.flower, height, k) };
      }),
    [config.chapters, path, heightAt],
  );

  const spots = useMemo(() => flowers.map((flower) => flower.spot), [flowers]);
  const disposables = useMemo(
    () => [model, gloveMaterial, flowerMaterial, ...flowers.map((flower) => flower.geometry)],
    [model, gloveMaterial, flowerMaterial, flowers],
  );
  useDisposeOnChange(disposables);

  const rootRef = useRef<Group>(null);
  const flowerGroups = useRef<(Group | null)[]>([]);
  const flowerMeshes = useRef<(Mesh | null)[]>([]);
  const poseRef = useRef<GlovePose>(createPose());
  const socketsRef = useRef<GloveSockets>({ grip: null, bunch: null });
  const channels = useRef<Channels>(createChannels());
  const timelines = useRef<Timelines | null>(null);
  const scratch = useRef({
    seenReset: -1,
    hover: 0,
    aimX: 0,
    aimY: 0,
    wasCued: false,
    wave: null as gsap.core.Timeline | null,
    offset: new Vector3(),
    framing: { depth: 1, x: 1 } as Framing,
    quaternion: new Quaternion(),
    a: new Matrix4(),
    b: new Matrix4(),
    m: new Matrix4(),
    sway: new Matrix4(),
    upright: new Matrix4(),
    roll: new Matrix4(),
    p: new Vector3(),
    q: new Quaternion(),
    sc: new Vector3(),
  });

  const { contextSafe } = useGSAP(
    () => {
      timelines.current = buildTimelines(channels.current, reducedMotion);
      return () => {
        timelines.current = null;
      };
    },
    { dependencies: [reducedMotion], revertOnUpdate: true },
  );

  /** Saludo de dedos al entrar el cursor o el foco. Reloj real: la intro no se pausa. */
  const playWave = contextSafe((hover: Channels["hover"], previous: gsap.core.Timeline | null) => {
    previous?.kill();
    return gsap
      .timeline()
      .fromTo(hover, { wave: 0 }, { wave: 1, duration: 0.25, ease: "power2.out" })
      .to(hover, { wave: 0, duration: 1.2, ease: "power2.inOut" });
  });

  useFrame((state, delta) => {
    const root = rootRef.current;
    const tl = timelines.current;
    if (!root || !tl) return;
    const r = runtimeRef.current;
    const c = channels.current;
    const x = scratch.current;
    const pose = poseRef.current;
    const dt = Math.min(delta, MAX_DELTA_SEC);
    const t = state.clock.elapsedTime;
    const motion = reducedMotion ? REDUCED_MOTION : 1;

    if (r.resetCount !== x.seenReset) {
      x.seenReset = r.resetCount;
      x.hover = 0;
      x.aimX = 0;
      x.aimY = 0;
      x.wave?.kill();
      c.hover.wave = 0;
    }

    // Hover y foco del botón de la intro (refs que escribe la UI 2D).
    const cued = r.stage === "intro" && (r.cue.hover || r.cue.focus);
    if (cued && !x.wasCued && !reducedMotion) x.wave = playWave(c.hover, x.wave);
    x.wasCued = cued;
    const hoverLambda = reducedMotion ? 10 : 5;
    x.hover = MathUtils.damp(x.hover, cued ? 1 : 0, hoverLambda, dt);
    x.aimX = MathUtils.damp(x.aimX, cued ? r.cue.aimX : 0, 4, dt);
    x.aimY = MathUtils.damp(x.aimY, cued ? r.cue.aimY : 0, 4, dt);

    // Flotación con el reloj real: sigue viva en pausa (regla 7).
    const bob = Math.sin(t * 1.6) * 0.022 * motion;
    const roll = Math.sin(t * 1.1) * 0.06 * motion;
    const nod = Math.sin(t * 1.3 + 1) * 0.035 * motion;

    const introBase = () => {
      blendPose(FLOAT, BECKON, x.hover, pose);
      pose.twist[1] += x.aimX * 0.35 * x.hover;
      pose.twist[0] -= x.aimY * 0.2 * x.hover;
      pose.offset[0] += x.aimX * 0.025 * x.hover;
      for (let i = 0; i < 4; i++) pose.curl[i] += c.hover.wave * 0.3 * Math.sin(t * 13 - i * 1.1);
    };

    let offered = 0;
    /** Cuánto se ha soltado el puño para atrapar la flor siguiente (0–1). */
    let reaching = 0;
    switch (r.stage) {
      case "intro":
        introBase();
        pose.offset[1] += bob;
        pose.twist[2] += roll;
        pose.twist[0] += nod;
        break;
      case "hand": {
        tl.hand.seek(r.stageTime, false);
        const h = c.hand;
        introBase();
        const still = 1 - h.close;
        pose.offset[1] += bob * still;
        pose.twist[2] += roll * still;
        blendPose(pose, OPEN, h.approach, pose);
        blendFingers(pose, SHAKE, h.close, pose);
        const q = h.squeeze * (reducedMotion ? 0.5 : 1);
        for (let i = 0; i < 4; i++) pose.curl[i] += 0.14 * q;
        pose.offset[1] -= 0.012 * q;
        pose.offset[2] += 0.012 * q;
        blendPose(pose, GRIP, h.toWalk, pose);
        break;
      }
      case "walking": {
        copyPose(pose, GRIP);
        // Al paso del rig: sube y baja con él y tira hacia delante en cada paso.
        const phase = r.stridePhase;
        const tug = Math.sin(phase) ** 2;
        pose.offset[1] += 0.009 * Math.sin(phase + 0.8) * motion + bob * 0.25;
        pose.offset[2] -= 0.02 * tug * motion;
        pose.offset[0] += 0.005 * Math.sin(phase * 0.5) * motion;
        pose.twist[0] -= 0.07 * tug * motion;
        pose.twist[2] += roll * 0.3;

        const active = activeSpot(flowers, r.distance, path.length);
        tl.pick.seek(active === null ? 0 : r.distance - active.spot.progress * path.length - PICKUP_WINDOW.start, false);
        if (active !== null) {
          const p = c.pick;
          const away = p.release * (1 - p.regrip);
          reaching = away;
          blendPose(pose, CATCH, away, pose);
          pose.offset[1] += bob * 0.5 * away;
          blendFingers(pose, HOLD, p.close * (1 - p.regrip), pose);
        }
        break;
      }
      case "handoff": {
        tl.offer.seek(r.stageTime, false);
        const o = c.offer;
        copyPose(pose, GRIP);
        blendFingers(pose, OPEN, o.release * (1 - o.bunch), pose);
        blendPlacement(pose, OFFER, o.present, pose);
        blendFingers(pose, OFFER, o.bunch, pose);
        pose.offset[1] += bob * 0.4 * o.present;
        pose.twist[2] += roll * 0.4 * o.present;
        offered = o.bunch;
        break;
      }
      case "bouquet":
        copyPose(pose, OFFER);
        pose.offset[1] += bob * 0.4;
        pose.twist[2] += roll * 0.4;
        offered = 1;
        break;
    }

    // Ramo (H7): al oler, el guante lo acerca; al girarlo, la muñeca acompaña.
    if (r.stage === "handoff" || r.stage === "bouquet") {
      const seam = seamRef.current;
      const reach = seam.smell * (reducedMotion ? 0.5 : 1);
      for (let i = 0; i < 3; i++) pose.offset[i] += SMELL_REACH[i] * reach;
      pose.twist[0] -= 0.12 * reach;
      pose.twist[1] += seam.turnYaw * TURN_WRIST;
    }

    // Colocación en el espacio de la cámara, con el encuadre vertical (D-078).
    const camera = state.camera;
    const framing = portraitFraming(state.size.width / Math.max(1, state.size.height), x.framing);
    x.offset.fromArray(pose.offset);
    x.offset.x *= framing.x;
    root.position.copy(x.offset.multiplyScalar(framing.depth).applyMatrix4(camera.matrixWorld));
    poseQuaternion(pose, x.quaternion);
    root.quaternion.copy(camera.quaternion).multiply(x.quaternion);
    root.updateMatrixWorld(true);

    // Flores: plantadas, en el aire, en el manojo u ofrecidas.
    const grip = socketsRef.current.grip;
    const bunch = socketsRef.current.bunch;
    if (grip && bunch) {
      const arc = reducedMotion ? FLIGHT_ARC_REDUCED_M : FLIGHT_ARC_M;
      flowers.forEach((flower, k) => {
        const group = flowerGroups.current[k];
        const mesh = flowerMeshes.current[k];
        if (!group || !mesh) return;
        const d = r.distance - flower.spot.progress * path.length;
        const phase = r.stage === "walking" ? pickupPhase(d) : r.stage === "intro" || r.stage === "hand" ? "planted" : "held";
        const out = group.matrix;
        // Vaivén leve con el reloj del viento (el campo se mueve igual).
        const w = wind.uWindTime.value;
        x.sway.makeRotationAxis(Z_AXIS, 0.035 * Math.sin(w * 1.3 + k * 2.1) * motion);
        if (phase === "planted") {
          out.multiplyMatrices(flower.planted, x.sway);
        } else if (phase === "moving" && c.pick.tuck <= 0) {
          x.a.multiplyMatrices(flower.planted, x.sway);
          x.a.elements[13] += 0.16 * c.pick.lift;
          x.b.multiplyMatrices(grip.matrixWorld, flower.held);
          blendMatrices(x.a, x.b, c.pick.fly, out, arc * (1 - c.pick.close));
        } else if (phase === "moving") {
          // Guardarla en el puño (H7, pendiente de H6). El guante sigue en la pose
          // de atrapar, con la manga en horizontal: ir directo al manojo la
          // tumbaba de lado. Primero va erguida al borde del puño y adopta la
          // orientación del manojo a medida que el guante te vuelve a tomar.
          x.a.multiplyMatrices(grip.matrixWorld, flower.held);
          x.b.multiplyMatrices(bunch.matrixWorld, flower.bunch);
          x.b.decompose(x.p, x.q, x.sc);
          x.roll.makeRotationZ(-0.25);
          x.upright.makeRotationFromQuaternion(camera.quaternion).multiply(x.roll).scale(x.sc).setPosition(x.p);
          blendMatrices(x.upright, x.b, c.pick.regrip, x.m);
          blendMatrices(x.a, x.m, c.pick.tuck, out);
        } else if (reaching > 0 && r.stage === "walking") {
          // Las ya guardadas, mientras el guante se abre para atrapar otra: el
          // puño gira con la palma hacia la flor y las tumbaba. Se quedan erguidas.
          x.b.multiplyMatrices(bunch.matrixWorld, flower.bunch);
          x.b.decompose(x.p, x.q, x.sc);
          x.roll.makeRotationZ(-0.25);
          x.upright.makeRotationFromQuaternion(camera.quaternion).multiply(x.roll).scale(x.sc).setPosition(x.p);
          blendMatrices(x.b, x.upright, reaching, out);
        } else {
          out.multiplyMatrices(bunch.matrixWorld, flower.bunch);
        }
        group.matrixWorldNeedsUpdate = true;
        // En la entrega las flores pasan al ramo (`Bouquet`), que parte de este
        // mismo manojo.
        group.visible = r.stage !== "handoff" && r.stage !== "bouquet";
        // Plantada proyecta sombra; en la mano no (presupuesto y escala).
        mesh.castShadow = castShadow && phase === "planted";
      });
    }

    const seam = seamRef.current;
    seam.gloveRoot = root;
    seam.gripSocket = grip;
    seam.bunchSocket = bunch;
    seam.collected = collectedAt(r.stage, r.distance, spots, path.length);
    seam.offered = offered;
  }, FRAME_ORDER.hand);

  return (
    <>
      <group ref={rootRef}>
        <GloveRig model={model} material={gloveMaterial} poseRef={poseRef} socketsRef={socketsRef} castShadow={castShadow} />
      </group>
      {flowers.map((flower, k) => (
        <group
          key={flower.spot.chapter}
          matrixAutoUpdate={false}
          ref={(group) => {
            flowerGroups.current[k] = group;
          }}
        >
          <mesh
            geometry={flower.geometry}
            material={flowerMaterial}
            dispose={null}
            // Solo proyecta sombra plantada: `Precompile` compila ese pase al cargar.
            userData={{ precompileShadow: true }}
            ref={(mesh) => {
              flowerMeshes.current[k] = mesh;
            }}
          />
        </group>
      ))}
    </>
  );
}

/** La flor cuya ventana de recogida contiene la distancia actual (las ventanas no se solapan). */
function activeSpot(flowers: readonly HeldFlower[], distance: number, pathLength: number): HeldFlower | null {
  for (const flower of flowers) {
    if (pickupPhase(distance - flower.spot.progress * pathLength) === "moving") return flower;
  }
  return null;
}
