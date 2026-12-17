"use client";

import { useFrame } from "@react-three/fiber";
import { useRef, type RefObject } from "react";
import { MathUtils, type Group, type Material } from "three";
import type { GloveDigit, GloveModel } from "@/engine/hand/glove";
import { CURL_MAX_DEG, THUMB_CURL_MAX_DEG, THUMB_OPP_MAX_DEG, type GlovePose } from "@/engine/hand/poses";

/** Grupos que el dueño del guante necesita: la muñeca y los anclajes. */
export interface GloveSockets {
  grip: Group | null;
  bunch: Group | null;
}

interface Props {
  model: GloveModel;
  material: Material;
  /** Lo escribe el dueño en su `useFrame`; aquí solo se aplica a los dedos. */
  poseRef: RefObject<GlovePose>;
  socketsRef?: RefObject<GloveSockets>;
  castShadow: boolean;
}

const CURL_RAD = CURL_MAX_DEG.map((d) => MathUtils.degToRad(d));
const THUMB_RAD = THUMB_CURL_MAX_DEG.map((d) => MathUtils.degToRad(d));
const THUMB_OPP_RAD = MathUtils.degToRad(THUMB_OPP_MAX_DEG);

/**
 * Guante como jerarquía de grupos (ART_DIRECTION §5): carcasa rígida y, por
 * dedo, una cadena de falanges que giran en X (curl). Sin esqueleto ni estado
 * de React: la pose llega por ref y se aplica cada frame. La colocación
 * (muñeca, hueco) la hace el dueño sobre el grupo padre.
 */
export function GloveRig({ model, material, poseRef, socketsRef, castShadow }: Props) {
  const fingerJoints = useRef<(Group | null)[][]>(model.fingers.map(() => [null, null, null]));
  const thumbJoints = useRef<(Group | null)[]>([null, null]);

  useFrame(() => {
    const pose = poseRef.current;
    model.fingers.forEach((digit, i) => {
      const joints = fingerJoints.current[i];
      const curl = pose.curl[Math.min(i, 3)];
      for (let k = 0; k < joints.length; k++) {
        const joint = joints[k];
        if (!joint) continue;
        if (k === 0) joint.rotation.set(curl * CURL_RAD[0], 0, digit.fan * pose.spread);
        else joint.rotation.x = curl * CURL_RAD[k];
      }
    });
    const [base, tip] = thumbJoints.current;
    if (base) base.rotation.set(pose.thumbCurl * THUMB_RAD[0], pose.thumbOpp * THUMB_OPP_RAD, model.thumb.fan);
    if (tip) tip.rotation.x = pose.thumbCurl * THUMB_RAD[1];
  });

  return (
    <>
      <mesh geometry={model.shell} material={material} castShadow={castShadow} dispose={null} />
      {model.fingers.map((digit, i) => (
        <Digit
          key={i}
          digit={digit}
          material={material}
          castShadow={castShadow}
          // Nudillo: abanico (Z) y luego curl (X) en el marco ya abierto.
          order="ZXY"
          onJoint={(k, group) => {
            fingerJoints.current[i][k] = group;
          }}
        />
      ))}
      <Digit
        digit={model.thumb}
        material={material}
        castShadow={castShadow}
        // Pulgar: oposición (Y) hacia la palma, apertura (Z), curl (X).
        order="YZX"
        onJoint={(k, group) => {
          thumbJoints.current[k] = group;
        }}
      />
      <group
        position={model.sockets.grip}
        ref={(group) => {
          if (socketsRef) socketsRef.current.grip = group;
        }}
      />
      <group
        position={model.sockets.bunch}
        ref={(group) => {
          if (socketsRef) socketsRef.current.bunch = group;
        }}
      />
    </>
  );
}

interface DigitProps {
  digit: GloveDigit;
  material: Material;
  castShadow: boolean;
  order: "ZXY" | "YZX";
  onJoint(index: number, group: Group | null): void;
}

/** Cadena de falanges: cada articulación cuelga de la anterior, a su largo. */
function Digit({ digit, material, castShadow, order, onJoint }: DigitProps) {
  const chain = (k: number) => {
    const segment = digit.segments[k];
    if (!segment) return null;
    return (
      <group
        position={k === 0 ? digit.root : [0, digit.segments[k - 1].length, 0]}
        rotation={k === 0 ? [0, 0, digit.fan, order] : [0, 0, 0]}
        ref={(group) => onJoint(k, group)}
      >
        <mesh geometry={segment.geometry} material={material} castShadow={castShadow} dispose={null} />
        {chain(k + 1)}
      </group>
    );
  };
  return chain(0);
}
