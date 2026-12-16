"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { BoxGeometry, Object3D, type InstancedMesh } from "three";
import { FLOWER_BLOCKOUT } from "@/engine/flowers/registry";
import type { JourneyPath } from "@/engine/pathCurve";
import { hashString } from "@/engine/prng";
import { SCATTER_STRIDE, scatterAlongPath, type ExclusionCircle } from "@/engine/scatter";
import type { Chapter } from "@/types/journey";

interface Props {
  path: JourneyPath;
  chapter: Chapter;
  tint: string;
  multiplier: number;
  exclude: readonly ExclusionCircle[];
}

/**
 * Blockout de un campo: cubos con el volumen de su flor en un único
 * InstancedMesh por capítulo. H4 lo parte en chunks de ~12 m.
 */
export function Field({ path, chapter, tint, multiplier, exclude }: Props) {
  const meshRef = useRef<InstancedMesh>(null);

  const layout = useMemo(
    () =>
      scatterAlongPath(path, {
        range: chapter.range,
        count: Math.max(1, Math.round(chapter.count * multiplier)),
        spread: chapter.spread,
        seed: hashString(chapter.id),
        exclude,
      }),
    [path, chapter, multiplier, exclude],
  );
  const instances = layout.length / SCATTER_STRIDE;

  const geometry = useMemo(() => {
    const { height, width } = FLOWER_BLOCKOUT[chapter.flower];
    const box = new BoxGeometry(width, height, width);
    box.translate(0, height / 2, 0);
    return box;
  }, [chapter.flower]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new Object3D();
    for (let i = 0; i < instances; i++) {
      const o = i * SCATTER_STRIDE;
      const scale = layout[o + 2];
      dummy.position.set(layout[o], 0, layout[o + 1]);
      dummy.rotation.set(0, layout[o + 3], 0);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [layout, instances]);

  return (
    <instancedMesh
      key={instances}
      ref={meshRef}
      args={[geometry, undefined, instances]}
      castShadow
      receiveShadow
    >
      <meshStandardMaterial color={tint} flatShading />
    </instancedMesh>
  );
}
