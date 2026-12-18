"use client";

import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import {
  InstancedBufferAttribute,
  type BufferGeometry,
  type InstancedMesh,
  type MeshDepthMaterial,
  type MeshStandardMaterial,
} from "three";
import { layoutCover, layoutField, type FieldChunk } from "@/engine/fieldLayout";
import { buildCover } from "@/engine/flowers/cover";
import { FLOWER_TRANSLUCENCY } from "@/engine/flowers/material";
import { buildFlower } from "@/engine/flowers/registry";
import { createFieldMaterials, type WindUniforms } from "@/engine/flowers/wind";
import type { JourneyPath } from "@/engine/pathCurve";
import type { ExclusionCircle } from "@/engine/scatter";
import type { WorldShading } from "@/engine/shading/worldShading";
import { useDisposeOnChange } from "@/hooks/useDisposeOnChange";
import type { Chapter } from "@/types/journey";

/** Fuerza del viento si el capítulo no la declara (`ambient.wind`). */
const DEFAULT_WIND = 0.5;
/** Con `prefers-reduced-motion` el campo se mueve, pero apenas. */
const REDUCED_MOTION_WIND = 0.25;
/** Las briznas son más finas que un pétalo: dejan pasar más. */
const COVER_TRANSLUCENCY = 1;
/** El relleno encoge entre estas distancias a la cámara (m) y luego no se dibuja (D-052). */
const COVER_FADE = { start: 24, end: 36 } as const;

interface Props {
  path: JourneyPath;
  chapter: Chapter;
  /** Multiplicador del tier sobre `chapter.count` y sobre el relleno. */
  multiplier: number;
  exclude: readonly ExclusionCircle[];
  wind: WindUniforms;
  shading: WorldShading;
  /** Altura del suelo dibujado, para posar el relleno en la ladera. */
  heightAt(x: number, z: number): number;
  reducedMotion: boolean;
  /** Tier: si las flores proyectan sombra (en `medium` no, D-077). */
  castShadow: boolean;
}

/**
 * Campo de un capítulo: la receta de campo de su flor en un `InstancedMesh` por
 * chunk de ~12 m, para que el culling descarte lo que no se ve (regla 3), y en
 * los mismos chunks un `InstancedMesh` de relleno barato sin sombra propia.
 * Una geometría y un material por tipo, compartidos por todos sus chunks.
 */
export function Field({ path, chapter, multiplier, exclude, wind, shading, heightAt, reducedMotion, castShadow }: Props) {
  const flower = useMemo(() => {
    const geometry = buildFlower(chapter.flower, "field");
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return { geometry, height: geometry.boundingBox?.max.y ?? 1 };
  }, [chapter.flower]);
  const cover = useMemo(() => {
    const geometry = buildCover(chapter.flower);
    return { geometry, height: geometry.boundingBox?.max.y ?? 0.3 };
  }, [chapter.flower]);

  const strength = chapter.ambient?.wind ?? DEFAULT_WIND;
  const motion = reducedMotion ? REDUCED_MOTION_WIND : 1;
  const materials = useMemo(
    () =>
      createFieldMaterials(wind, {
        height: flower.height,
        strength,
        motion,
        shading,
        translucency: FLOWER_TRANSLUCENCY,
      }),
    [wind, flower.height, strength, motion, shading],
  );
  const coverMaterials = useMemo(
    () =>
      createFieldMaterials(wind, {
        height: cover.height,
        strength,
        motion,
        shading,
        translucency: COVER_TRANSLUCENCY,
        fade: COVER_FADE,
      }),
    [wind, cover.height, strength, motion, shading],
  );

  // Se libera dentro del Canvas (D-037), al cambiar y al desmontar (regla 9).
  const geometries = useMemo(() => [flower.geometry, cover.geometry], [flower, cover]);
  const ownMaterials = useMemo(
    () => [materials.material, materials.depth, coverMaterials.material, coverMaterials.depth],
    [materials, coverMaterials],
  );
  useDisposeOnChange(geometries);
  useDisposeOnChange(ownMaterials);

  const chunks = useMemo(
    () => layoutField(path, chapter, { multiplier, exclude }),
    [path, chapter, multiplier, exclude],
  );
  const coverChunks = useMemo(
    () => layoutCover(path, chapter, { multiplier, exclude, heightAt }),
    [path, chapter, multiplier, exclude, heightAt],
  );

  return (
    <>
      {chunks.map((chunk, index) => (
        <Chunk
          key={`f${index}:${chunk.count}`}
          chunk={chunk}
          geometry={flower.geometry}
          material={materials.material}
          depth={materials.depth}
          reach={materials.reach}
          castShadow={castShadow}
        />
      ))}
      {coverChunks.map((chunk, index) => (
        <Chunk
          key={`c${index}:${chunk.count}`}
          chunk={chunk}
          geometry={cover.geometry}
          material={coverMaterials.material}
          depth={null}
          reach={coverMaterials.reach}
          castShadow={false}
          drawWithin={COVER_FADE.end}
        />
      ))}
    </>
  );
}

interface ChunkProps {
  chunk: FieldChunk;
  geometry: BufferGeometry;
  material: MeshStandardMaterial;
  depth: MeshDepthMaterial | null;
  /** Margen del viento para la esfera de culling. */
  reach: number;
  castShadow: boolean;
  /** Solo el relleno: más allá de esta distancia (m) a la cámara el chunk no se dibuja. */
  drawWithin?: number;
}

/**
 * Un chunk. `dispose={null}`: el `dispose` de R3F recorre las propiedades del
 * objeto y liberaría la geometría y los materiales que comparten todos los
 * chunks. Aquí solo se liberan los buffers de instancia propios.
 */
function Chunk({ chunk, geometry, material, depth, reach, castShadow, drawWithin }: ChunkProps) {
  const meshRef = useRef<InstancedMesh>(null);

  // El relleno ya encogió a cero en `drawWithin`: el chunk entero se puede saltar.
  useFrame(({ camera }) => {
    const mesh = meshRef.current;
    const sphere = mesh?.boundingSphere;
    if (drawWithin === undefined || !mesh || !sphere) return;
    const distance = Math.hypot(sphere.center.x - camera.position.x, sphere.center.z - camera.position.z);
    mesh.visible = distance - sphere.radius < drawWithin;
  });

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
      customDepthMaterial={depth ?? undefined}
      dispose={null}
      castShadow={castShadow}
      receiveShadow
    />
  );
}
