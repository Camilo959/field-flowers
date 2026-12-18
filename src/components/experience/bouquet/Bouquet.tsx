"use client";

import { useGSAP } from "@gsap/react";
import { useFrame } from "@react-three/fiber";
import gsap from "gsap";
import { useMemo, useRef, type RefObject } from "react";
import {
  Color,
  DynamicDrawUsage,
  MathUtils,
  Matrix4,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Group,
  type InstancedMesh,
  type Mesh,
} from "three";
import { buildCollar } from "@/engine/bouquet/collar";
import { BOUQUET_INPUT, softLimit } from "@/engine/bouquet/interaction";
import { BOUQUET_LOOK, BOUQUET_SHAPE, bouquetRecipeOverrides, layoutBouquet, type BouquetSlot } from "@/engine/bouquet/layout";
import { FLOWER_MATERIAL_PARAMS, FLOWER_TRANSLUCENCY } from "@/engine/flowers/material";
import { buildFlower, FLOWER_TYPES } from "@/engine/flowers/registry";
import type { WindUniforms } from "@/engine/flowers/wind";
import { OFFER_WINDOW, bunchMatrix } from "@/engine/hand/choreography";
import { blendMatrices } from "@/engine/hand/matrix";
import { createWorldMaterial, type WorldShading } from "@/engine/shading/worldShading";
import { useDisposeOnChange } from "@/hooks/useDisposeOnChange";
import type { JourneyRuntime } from "@/hooks/useJourney";
import type { FlowerType, JourneyConfig } from "@/types/journey";
import { MAX_DELTA_SEC } from "../frameOrder";
import type { HandSeam } from "../hand/handSeam";

gsap.registerPlugin(useGSAP);

/** Resplandor tardío: el ramo se sostiene cálido a contraluz (`lift`, D-060). */
const BOUQUET_LIFT = 0.16;
/** El eje del ramo se inclina hacia ti (rad): la cúpula se ve de frente. */
const ROOT_TILT = 0.16;
/** Al oler, todo el ramo se inclina un poco más hacia ti (rad). */
const SMELL_LEAN = 0.16;
/** Duración del brote de cada flor (s de `handoff`) y con reduced-motion, la fracción. */
const BLOOM_SEC = 1.15;
const REDUCED_TEMPO = 0.6;
/** Mecerse: amplitud (rad) por unidad de energía, frecuencia y caída. */
const SWAY_RAD = 0.15;
const SWAY_HZ = 1.1;
const SWAY_DECAY = 1.5;
/** Radio (NDC, corregido por aspecto) en que el puntero "toca" una cabeza. */
const TOUCH_RADIUS = 0.14;
const REDUCED_MOTION = 0.3;

interface Placed {
  slot: BouquetSlot;
  /** Índice dentro del `InstancedMesh` de su tipo. */
  instance: number;
  /** Matriz del manojo en el puño (solo las recogidas). */
  bunch: Matrix4 | null;
  head: Vector3;
  quaternion: Quaternion;
  scale: number;
}

interface Props {
  runtimeRef: RefObject<JourneyRuntime>;
  config: JourneyConfig;
  shading: WorldShading;
  wind: WindUniforms;
  seamRef: RefObject<HandSeam>;
  reducedMotion: boolean;
}

/** Altura (máx. Y) de una geometría: donde queda la cabeza respecto al pie. */
function topOf(geometry: BufferGeometry): number {
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  return geometry.boundingBox?.max.y ?? 1;
}

/**
 * Ramo de la entrega (H7): todas las flores héroe (`bouquetCount` por campo)
 * atadas en el puño del guante.
 *
 * - Desde `handoff`, las tres flores recogidas salen del manojo del puño hacia
 *   su hueco, y el resto **brota** del puño, del centro hacia fuera (timeline
 *   de GSAP en pausa, arrastrada por el tiempo de la etapa, como D-062).
 * - En `bouquet`, se mece al pasar el puntero o al tocarlo, se inclina hacia ti
 *   al olerlo y gira con el arrastre, con límites suaves.
 *
 * Un `InstancedMesh` por tipo más la corona de hojas: 4 draw calls, sin sombra
 * proyectada. Las matrices se escriben cada frame (21 flores) sin asignar memoria.
 */
export function Bouquet({ runtimeRef, config, shading, wind, seamRef, reducedMotion }: Props) {
  const slots = useMemo(() => layoutBouquet(config.chapters), [config.chapters]);
  const geometries = useMemo(() => {
    const out = {} as Record<FlowerType, BufferGeometry>;
    for (const type of FLOWER_TYPES) out[type] = buildFlower(type, "hero", bouquetRecipeOverrides(type));
    return out;
  }, []);
  const collar = useMemo(() => buildCollar(), []);
  const material = useMemo(
    () =>
      createWorldMaterial(shading, FLOWER_MATERIAL_PARAMS, {
        translucency: { value: FLOWER_TRANSLUCENCY },
        lift: { value: BOUQUET_LIFT },
      }),
    [shading],
  );
  const disposables = useMemo(() => [...Object.values(geometries), collar, material], [geometries, collar, material]);
  useDisposeOnChange(disposables);

  const counts = useMemo(() => {
    const out = { sunflower: 0, daisy: 0, tulip: 0 } as Record<FlowerType, number>;
    for (const slot of slots) out[slot.type]++;
    return out;
  }, [slots]);

  const placed = useMemo<Placed[]>(() => {
    const next = { sunflower: 0, daisy: 0, tulip: 0 } as Record<FlowerType, number>;
    // Altura de la flor héroe del recorrido (la que trae el guante), para que
    // la recogida salga del manojo exactamente donde la dejó `JourneyHand`.
    const heroHeight = {} as Record<FlowerType, number>;
    for (const type of FLOWER_TYPES) {
      const probe = buildFlower(type, "hero");
      heroHeight[type] = topOf(probe);
      probe.dispose();
    }
    return slots.map((slot) => {
      const head = new Vector3();
      const quaternion = new Quaternion();
      const scale = new Vector3();
      slot.matrix.decompose(head, quaternion, scale);
      return {
        slot,
        instance: next[slot.type]++,
        bunch:
          slot.picked >= 0
            ? bunchMatrix(slot.type, heroHeight[slot.type], slot.picked, topOf(geometries[slot.type]))
            : null,
        head: slot.head.clone(),
        quaternion,
        scale: scale.x,
      };
    });
  }, [slots, geometries]);

  const groupRef = useRef<Group>(null);
  const collarRef = useRef<Mesh>(null);
  const meshes = useRef<Record<FlowerType, InstancedMesh | null>>({ sunflower: null, daisy: null, tulip: null });
  const bloom = useRef(slots.map(() => ({ v: 0 })));
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const scratch = useRef({
    seenReset: -1,
    smell: 0,
    yaw: 0,
    pitch: 0,
    pokes: 0,
    focus: false,
    nearest: -1,
    energy: new Float32Array(slots.length),
    root: new Matrix4(),
    rootQ: new Quaternion(),
    tiltQ: new Quaternion(),
    position: new Vector3(),
    local: new Matrix4(),
    world: new Matrix4(),
    from: new Matrix4(),
    sway: new Matrix4(),
    swayQ: new Quaternion(),
    q: new Quaternion(),
    v: new Vector3(),
    s: new Vector3(),
    ndc: new Vector3(),
    axis: new Vector3(),
  });

  // Brote: del centro hacia fuera, en el tiempo de `handoff` (reduced: sin rebote, más corto).
  useGSAP(
    () => {
      const k = reducedMotion ? REDUCED_TEMPO : 1;
      const [start, end] = OFFER_WINDOW.bloom;
      const growing = slots.filter((slot) => slot.picked < 0).sort((a, b) => a.bloomOrder - b.bloomOrder);
      const stagger = (end - start - BLOOM_SEC) / Math.max(1, growing.length - 1);
      const tl = gsap.timeline({ paused: true });
      growing.forEach((slot, order) => {
        tl.fromTo(
          bloom.current[slots.indexOf(slot)],
          { v: 0 },
          { v: 1, duration: BLOOM_SEC * k, ease: reducedMotion ? "power2.out" : "back.out(1.6)" },
          (start + order * stagger) * k,
        );
      });
      timeline.current = tl;
      return () => {
        timeline.current = null;
      };
    },
    { dependencies: [reducedMotion, slots], revertOnUpdate: true },
  );

  useFrame((state, delta) => {
    const group = groupRef.current;
    const tl = timeline.current;
    const r = runtimeRef.current;
    const seam = seamRef.current;
    const x = scratch.current;
    const grip = seam.gripSocket;
    const showing = r.stage === "handoff" || r.stage === "bouquet";
    if (!group || !tl) return;
    group.visible = showing && grip !== null;
    if (r.resetCount !== x.seenReset) {
      x.seenReset = r.resetCount;
      x.smell = 0;
      x.yaw = 0;
      x.pitch = 0;
      x.pokes = r.bouquet.pokes;
      x.nearest = -1;
      x.energy.fill(0);
    }
    if (!showing || !grip) {
      seam.smell = 0;
      seam.turnYaw = 0;
      seam.pollenBurst = 0;
      return;
    }

    const dt = Math.min(delta, MAX_DELTA_SEC);
    const motion = reducedMotion ? REDUCED_MOTION : 1;
    const cue = r.bouquet;
    const interactive = r.stage === "bouquet";
    const handoffTime = r.stage === "handoff" ? r.stageTime : config.timing.handoffSec + r.stageTime;
    tl.seek(handoffTime, false);

    // Oler y girar, amortiguados (la UI solo dice qué se pide).
    const smelling = interactive && cue.smelling;
    x.smell = MathUtils.damp(x.smell, smelling ? 1 : 0, smelling ? 2.4 : 1.6, dt);
    const yawTarget = interactive ? softLimit(cue.turnYaw, BOUQUET_INPUT.yawLimit) : 0;
    const pitchTarget = interactive ? softLimit(cue.turnPitch, BOUQUET_INPUT.pitchLimit) : 0;
    x.yaw = MathUtils.damp(x.yaw, yawTarget, reducedMotion ? 9 : 5, dt);
    x.pitch = MathUtils.damp(x.pitch, pitchTarget, reducedMotion ? 9 : 5, dt);
    seam.smell = x.smell;
    seam.turnYaw = x.yaw;

    // Raíz del ramo: el atado en el puño, con la orientación de la cámara (la
    // cúpula te mira), inclinada hacia ti y girada por el arrastre.
    const camera = state.camera;
    grip.getWorldPosition(x.position);
    x.rootQ.copy(camera.quaternion);
    x.tiltQ.setFromAxisAngle(x.axis.set(1, 0, 0), ROOT_TILT + SMELL_LEAN * x.smell * motion + x.pitch);
    x.rootQ.multiply(x.tiltQ);
    x.tiltQ.setFromAxisAngle(x.axis.set(0, 1, 0), x.yaw);
    x.rootQ.multiply(x.tiltQ);
    x.root.compose(x.position, x.rootQ, x.s.set(1, 1, 1));

    // Toques: la cabeza más cercana al puntero se mece (y un poco sus vecinas).
    const aspect = state.size.width / Math.max(1, state.size.height);
    let nearest = -1;
    let nearestDist = TOUCH_RADIUS;
    if (interactive && (cue.hover || cue.focus)) {
      placed.forEach((p, i) => {
        x.ndc.copy(p.head).applyMatrix4(x.root).project(camera);
        const d = Math.hypot((x.ndc.x - cue.x) * aspect, x.ndc.y - cue.y);
        if (d < nearestDist) {
          nearestDist = d;
          nearest = i;
        }
      });
    }
    const kick = (index: number, amount: number) => {
      const origin = placed[index].head;
      placed.forEach((p, i) => {
        const d = p.head.distanceTo(origin);
        x.energy[i] = Math.min(1.6, x.energy[i] + amount * Math.max(0, 1 - d / 0.09));
      });
    };
    const center = placed.findIndex((p) => p.slot.bloomOrder === 0);
    if (interactive && cue.focus && !x.focus && center >= 0) kick(center, 0.8);
    x.focus = cue.focus;
    if (nearest >= 0 && nearest !== x.nearest) kick(nearest, 0.6);
    x.nearest = nearest;
    if (cue.pokes !== x.pokes) {
      x.pokes = cue.pokes;
      if (interactive) kick(nearest >= 0 ? nearest : Math.max(center, 0), 1);
    }

    // Matrices por flor.
    const t = state.clock.elapsedTime;
    const windT = wind.uWindTime.value;
    let blooming = 0;
    placed.forEach((p, i) => {
      const mesh = meshes.current[p.slot.type];
      if (!mesh) return;
      x.energy[i] *= Math.exp(-SWAY_DECAY * dt);
      // Brisa leve para todas + el balanceo del toque, sobre el atado.
      const breeze = 0.018 * Math.sin(windT * 1.3 + i * 2.1) * motion;
      const swing = SWAY_RAD * x.energy[i] * Math.sin(t * Math.PI * 2 * SWAY_HZ + i) * (reducedMotion ? 0.3 : 1);
      x.swayQ.setFromAxisAngle(x.axis.set(0, 0, 1), breeze + swing);
      x.q.setFromAxisAngle(x.axis.set(1, 0, 0), swing * 0.5);
      x.swayQ.multiply(x.q);
      x.sway.makeRotationFromQuaternion(x.swayQ);

      const look = BOUQUET_LOOK[p.slot.type];
      if (p.bunch) {
        // Recogida: del manojo del puño a su hueco, con `offered` (ya en el mundo).
        x.local.multiplyMatrices(x.sway, p.slot.matrix);
        x.world.multiplyMatrices(x.root, x.local);
        if (seam.offered < 1 && seam.bunchSocket) {
          x.from.multiplyMatrices(seam.bunchSocket.matrixWorld, p.bunch);
          blendMatrices(x.from, x.world, seam.offered, x.world, 0.04);
        }
      } else {
        // Brote: la cabeza sale del puño, crece y se abre hacia su sitio.
        const e = bloom.current[i].v;
        const grow = MathUtils.clamp(e, 0, 1);
        blooming += grow > 0 && grow < 1 ? 1 : 0;
        x.v.copy(p.head).multiplyScalar(grow);
        x.v.y = MathUtils.lerp(0.03, p.head.y, grow);
        x.q.identity().slerp(p.quaternion, grow);
        const k = Math.max(1e-4, p.scale * e);
        x.local.compose(x.v, x.q, x.s.set(k, k, k)).multiply(x.from.makeTranslation(0, -look.height, 0));
        x.local.premultiply(x.sway);
        x.world.multiplyMatrices(x.root, x.local);
      }
      mesh.setMatrixAt(p.instance, x.world);
    });
    for (const type of FLOWER_TYPES) {
      const mesh = meshes.current[type];
      if (mesh) mesh.instanceMatrix.needsUpdate = true;
    }
    const collarMesh = collarRef.current;
    if (collarMesh) {
      // La corona aparece con el brote (no estaba en el puño durante el camino).
      const first = bloom.current[center >= 0 ? center : 0]?.v ?? 1;
      const k = MathUtils.clamp(Math.max(first, seam.offered), 1e-4, 1.2);
      collarMesh.matrix.copy(x.root).scale(x.s.set(k, k, k));
      collarMesh.matrixWorldNeedsUpdate = true;
    }

    // Para el polen: dónde está la cúpula y cuánto suelta (brote + oler).
    seam.bouquetCenter.set(0, BOUQUET_SHAPE.centerY, BOUQUET_SHAPE.dome * 0.5 - BOUQUET_SHAPE.back).applyMatrix4(x.root);
    seam.pollenBurst = Math.max(Math.min(1, blooming / 4), x.smell);
  });

  const instanced = (type: FlowerType) => (mesh: InstancedMesh | null) => {
    meshes.current[type] = mesh;
    if (!mesh) return;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    // Leve variación de brillo por flor: ninguna calcada (neutro, no es un color nuevo).
    const tone = new Color();
    for (let i = 0; i < mesh.count; i++) {
      const b = 0.94 + 0.1 * ((Math.sin(i * 12.9898 + type.length * 78.233) * 43758.5453) % 1 + 1) % 1;
      mesh.setColorAt(i, tone.setScalar(b));
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };

  return (
    <group ref={groupRef} visible={false}>
      {FLOWER_TYPES.map((type) =>
        counts[type] > 0 ? (
          <instancedMesh
            key={type}
            ref={instanced(type)}
            args={[geometries[type], material, counts[type]]}
            frustumCulled={false}
            matrixAutoUpdate={false}
            dispose={null}
          />
        ) : null,
      )}
      <mesh ref={collarRef} geometry={collar} material={material} matrixAutoUpdate={false} frustumCulled={false} dispose={null} />
    </group>
  );
}
