"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { PerspectiveCamera, Quaternion, Vector3, type BufferGeometry, type Group, type Material } from "three";
import { holdMatrices } from "@/engine/hand/choreography";
import { createGloveMaterial, setGloveLift, type GloveModel } from "@/engine/hand/glove";
import { GLOVE_POSES, blendPose, copyPose, createPose, poseQuaternion, type GlovePose, type GlovePoseName } from "@/engine/hand/poses";
import type { WorldShading } from "@/engine/shading/worldShading";
import { useDisposeOnChange } from "@/hooks/useDisposeOnChange";
import type { FlowerType } from "@/types/journey";
import { GloveRig, type GloveSockets } from "../hand/GloveRig";
import { LAB_HAND_EYE } from "./labLayout";

export interface LabHero {
  type: FlowerType;
  geometry: BufferGeometry;
}

export interface LabGlove {
  model: GloveModel;
  /** Pose de Leva (ya con los ajustes manuales). */
  pose: GlovePose;
  lift: number;
  /** Flores en el puño (0–3). */
  bunch: number;
  /** Las flores en el puño cerrado, abiertas en abanico (pose de entrega). */
  offering: boolean;
  /** Recorre las poses con mezcla, para ver las transiciones. */
  animate: boolean;
  heroes: readonly LabHero[];
}

const ANIMATION: readonly GlovePoseName[] = ["float", "beckon", "open", "grip", "catch", "hold", "offer"];
const HOLD_SEC = 1.1;
const BLEND_SEC = 0.9;

interface Props extends LabGlove {
  shading: WorldShading;
  flowerMaterial: Material;
  castShadow: boolean;
}

/**
 * El guante en el `/lab` (H6), colocado igual que en el recorrido: las poses
 * están en el espacio de una cámara virtual que es la del ojo en `/`.
 */
export function HandSpecimen({ model, pose, lift, bunch, offering, animate, heroes, shading, flowerMaterial, castShadow }: Props) {
  const handle = useMemo(() => createGloveMaterial(shading), [shading]);
  const materials = useMemo(() => [handle.material], [handle]);
  useDisposeOnChange(materials);

  const eye = useMemo(() => {
    // Una cámara (no un Object3D): su `lookAt` orienta −Z hacia el objetivo.
    const camera = new PerspectiveCamera();
    camera.position.set(...LAB_HAND_EYE.position);
    camera.lookAt(...LAB_HAND_EYE.target);
    camera.updateMatrixWorld(true);
    return camera;
  }, []);

  const rootRef = useRef<Group>(null);
  const poseRef = useRef<GlovePose>(createPose());
  const socketsRef = useRef<GloveSockets>({ grip: null, bunch: null });
  const flowerRefs = useRef<(Group | null)[]>([]);
  const scratch = useRef({ offset: new Vector3(), quaternion: new Quaternion(), time: 0 });

  const holds = useMemo(
    () =>
      heroes.map((hero, k) => {
        hero.geometry.computeBoundingBox();
        return holdMatrices(hero.type, hero.geometry.boundingBox?.max.y ?? 1, k);
      }),
    [heroes],
  );

  useFrame((_, delta) => {
    const root = rootRef.current;
    if (!root) return;
    const x = scratch.current;
    setGloveLift(handle, lift);
    const target = poseRef.current;
    if (animate) {
      x.time += delta;
      const step = HOLD_SEC + BLEND_SEC;
      const i = Math.floor(x.time / step) % ANIMATION.length;
      const local = x.time % step;
      const t = Math.max(0, (local - HOLD_SEC) / BLEND_SEC);
      const ease = t * t * (3 - 2 * t);
      blendPose(GLOVE_POSES[ANIMATION[i]], GLOVE_POSES[ANIMATION[(i + 1) % ANIMATION.length]], ease, target);
    } else {
      copyPose(target, pose);
    }
    root.position.copy(x.offset.fromArray(target.offset).applyMatrix4(eye.matrixWorld));
    poseQuaternion(target, x.quaternion);
    root.quaternion.copy(eye.quaternion).multiply(x.quaternion);
    root.updateMatrixWorld(true);

    const { grip, bunch: socket } = socketsRef.current;
    if (!grip || !socket) return;
    holds.forEach((hold, k) => {
      const group = flowerRefs.current[k];
      if (!group) return;
      group.visible = k < bunch;
      // El ramo completo de la entrega es de H7 (`Bouquet`); aquí, la flor agarrada.
      group.matrix.multiplyMatrices(offering ? grip.matrixWorld : socket.matrixWorld, offering ? hold.held : hold.bunch);
      group.matrixWorldNeedsUpdate = true;
    });
  });

  return (
    <>
      <group ref={rootRef}>
        <GloveRig model={model} material={handle.material} poseRef={poseRef} socketsRef={socketsRef} castShadow={castShadow} />
      </group>
      {heroes.map((hero, k) => (
        <group
          key={hero.type}
          matrixAutoUpdate={false}
          ref={(group) => {
            flowerRefs.current[k] = group;
          }}
        >
          <mesh geometry={hero.geometry} material={flowerMaterial} dispose={null} />
        </group>
      ))}
    </>
  );
}
