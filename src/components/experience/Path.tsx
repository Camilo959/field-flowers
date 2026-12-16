"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { BufferAttribute, BufferGeometry, type MeshStandardMaterial } from "three";
import type { LiveAtmosphere } from "@/engine/atmosphere";
import { buildRibbon, type JourneyPath } from "@/engine/pathCurve";
import type { ExclusionCircle } from "@/engine/scatter";

const HALF_WIDTH_M = 0.9;
const SEGMENTS = 240;
/** Un pelo sobre el suelo para evitar z-fighting. */
const LIFT_M = 0.015;

interface Props {
  path: JourneyPath;
  live: LiveAtmosphere;
  clearing: ExclusionCircle;
}

/** Camino de tierra + claro final donde se entrega el ramo. */
export function Path({ path, live, clearing }: Props) {
  const ribbonMaterial = useRef<MeshStandardMaterial>(null);
  const clearingMaterial = useRef<MeshStandardMaterial>(null);

  const ribbon = useMemo(() => {
    const { positions, indices } = buildRibbon(path, HALF_WIDTH_M, SEGMENTS);
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    geometry.setIndex(new BufferAttribute(indices, 1));
    geometry.computeVertexNormals();
    return geometry;
  }, [path]);

  useEffect(() => () => ribbon.dispose(), [ribbon]);

  useFrame(() => {
    ribbonMaterial.current?.color.copy(live.path);
    clearingMaterial.current?.color.copy(live.path);
  });

  return (
    <>
      <mesh geometry={ribbon} position-y={LIFT_M} receiveShadow>
        <meshStandardMaterial ref={ribbonMaterial} flatShading />
      </mesh>
      <mesh
        rotation-x={-Math.PI / 2}
        position={[clearing.x, LIFT_M * 0.8, clearing.z]}
        receiveShadow
      >
        <circleGeometry args={[clearing.radius * 0.7, 20]} />
        <meshStandardMaterial ref={clearingMaterial} flatShading />
      </mesh>
    </>
  );
}
