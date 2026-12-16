"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import {
  InstancedBufferAttribute,
  type BufferGeometry,
  type InstancedMesh,
  type MeshDepthMaterial,
  type MeshStandardMaterial,
} from "three";
import { layoutField, type FieldChunk } from "@/engine/fieldLayout";
import { buildFlower } from "@/engine/flowers/registry";
import { createFieldMaterials, type WindUniforms } from "@/engine/flowers/wind";
import type { JourneyPath } from "@/engine/pathCurve";
import type { ExclusionCircle } from "@/engine/scatter";
import { useDisposeOnChange } from "@/hooks/useDisposeOnChange";
import type { Chapter } from "@/types/journey";

/** Fuerza del viento si el capítulo no la declara (`ambient.wind`). */
const DEFAULT_WIND = 0.5;
/** Con `prefers-reduced-motion` el campo se mueve, pero apenas. */
const REDUCED_MOTION_WIND = 0.25;

interface Props {
  path: JourneyPath;
  chapter: Chapter;
  /** Multiplicador del tier sobre `chapter.count`. */
  multiplier: number;
  exclude: readonly ExclusionCircle[];
  wind: WindUniforms;
  reducedMotion: boolean;
}

/**
 * Campo de un capítulo: la receta de campo de su flor en un `InstancedMesh` por
 * chunk de ~12 m, para que el culling descarte lo que no se ve (regla 3). Una
 * geometría y un material por campo, compartidos por todos sus chunks.
 */
export function Field({ path, chapter, multiplier, exclude, wind, reducedMotion }: Props) {
  const flower = useMemo(() => {
    const geometry = buildFlower(chapter.flower, "field");
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return { geometry, height: geometry.boundingBox?.max.y ?? 1 };
  }, [chapter.flower]);

  const strength = chapter.ambient?.wind ?? DEFAULT_WIND;
  const materials = useMemo(
    () =>
      createFieldMaterials(wind, {
        height: flower.height,
        strength,
        motion: reducedMotion ? REDUCED_MOTION_WIND : 1,
      }),
    [wind, flower.height, strength, reducedMotion],
  );

  // Se libera dentro del Canvas (D-037), al cambiar y al desmontar (regla 9).
  const geometries = useMemo(() => [flower.geometry], [flower]);
  const ownMaterials = useMemo(() => [materials.material, materials.depth], [materials]);
  useDisposeOnChange(geometries);
  useDisposeOnChange(ownMaterials);

  const chunks = useMemo(
    () => layoutField(path, chapter, { multiplier, exclude }),
    [path, chapter, multiplier, exclude],
  );

  return (
    <>
      {chunks.map((chunk, index) => (
        <Chunk
          key={`${index}:${chunk.count}`}
          chunk={chunk}
          geometry={flower.geometry}
          material={materials.material}
          depth={materials.depth}
          reach={materials.reach}
        />
      ))}
    </>
  );
}

interface ChunkProps {
  chunk: FieldChunk;
  geometry: BufferGeometry;
  material: MeshStandardMaterial;
  depth: MeshDepthMaterial;
  /** Margen del viento para la esfera de culling. */
  reach: number;
}

/**
 * Un chunk. `dispose={null}`: el `dispose` de R3F recorre las propiedades del
 * objeto y liberaría la geometría y los materiales que comparten todos los
 * chunks. Aquí solo se liberan los buffers de instancia propios.
 */
function Chunk({ chunk, geometry, material, depth, reach }: ChunkProps) {
  const meshRef = useRef<InstancedMesh>(null);

  // Antes del primer frame: el programa se compila ya con color por instancia.
  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    mesh.instanceMatrix.array.set(chunk.matrices);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor = new InstancedBufferAttribute(chunk.colors, 3);
    mesh.computeBoundingSphere();
    if (mesh.boundingSphere) mesh.boundingSphere.radius += reach;
    // `InstancedMesh.dispose` solo avisa al renderer: borra instanceMatrix e instanceColor.
    return () => mesh.dispose();
  }, [chunk, reach]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, chunk.count]}
      customDepthMaterial={depth}
      dispose={null}
      castShadow
      receiveShadow
    />
  );
}
