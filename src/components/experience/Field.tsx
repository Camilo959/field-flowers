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
import { FLAT_SEA, layoutCover, layoutField, layoutFlat, type FieldChunk } from "@/engine/fieldLayout";
import { buildCover } from "@/engine/flowers/cover";
import { buildFlat, FLAT_RECIPES } from "@/engine/flowers/flat";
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
 * chunk de ~12 m y lado, para que el culling descarte lo que no se ve (regla 3),
 * y en los mismos chunks un `InstancedMesh` de relleno barato sin sombra propia.
 *
 * Nivel de detalle (Pulido 2): más allá de `lod` la flor 3D encoge y la sustituye
 * su tarjeta plana (`flat.ts`), que además llena el valle de lejos. Los chunks 3D
 * que quedan enteros más allá no se dibujan (tampoco en el pase de sombras): de
 * ahí sale el ahorro, porque encoger en el shader no baja los triángulos.
 * Una geometría y un material por tipo y capa, compartidos por todos sus chunks.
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
  const flat = useMemo(() => buildFlat(chapter.flower), [chapter.flower]);
  const lod = FLAT_RECIPES[chapter.flower].lod;
  const lodMid = (lod.start + lod.end) / 2;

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
        fade: { start: lodMid, end: lod.end },
      }),
    [wind, flower.height, strength, motion, shading, lodMid, lod.end],
  );
  // La tarjeta crece dentro de la flor 3D antes de que esta empiece a encoger.
  // Misma altura de viento que la 3D: las puntas se mueven igual.
  const flatMaterials = useMemo(
    () =>
      createFieldMaterials(wind, {
        height: flower.height,
        strength,
        motion,
        shading,
        translucency: FLOWER_TRANSLUCENCY,
        fadeIn: { start: lod.start, end: lodMid },
        billboard: true,
        headRoll: FLAT_RECIPES[chapter.flower].headRoll,
      }),
    [wind, flower.height, strength, motion, shading, lod.start, lodMid, chapter.flower],
  );
  // El mar: mismo fundido, con un desfase al azar por tarjeta.
  const seaMaterials = useMemo(
    () =>
      createFieldMaterials(wind, {
        height: flower.height,
        strength,
        motion,
        shading,
        translucency: FLOWER_TRANSLUCENCY,
        fadeIn: { start: lod.start, end: lodMid },
        fadeJitter: FLAT_SEA.ramp,
        billboard: true,
        headRoll: FLAT_RECIPES[chapter.flower].headRoll,
      }),
    [wind, flower.height, strength, motion, shading, lod.start, lodMid, chapter.flower],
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
  const geometries = useMemo(() => [flower.geometry, cover.geometry, flat], [flower, cover, flat]);
  const ownMaterials = useMemo(
    () => [
      materials.material,
      materials.depth,
      coverMaterials.material,
      coverMaterials.depth,
      flatMaterials.material,
      flatMaterials.depth,
      seaMaterials.material,
      seaMaterials.depth,
    ],
    [materials, coverMaterials, flatMaterials, seaMaterials],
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
  const flatChunks = useMemo(
    () => layoutFlat(path, chapter, { multiplier, exclude, heightAt }),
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
          drawWithin={lod.end}
        />
      ))}
      {flatChunks.replacements.map((chunk, index) => (
        <Chunk
          key={`p${index}:${chunk.count}`}
          chunk={chunk}
          geometry={flat}
          material={flatMaterials.material}
          depth={null}
          reach={flatMaterials.reach}
          castShadow={false}
          drawBeyond={lod.start}
        />
      ))}
      {flatChunks.sea.map((chunk, index) => (
        <Chunk
          key={`s${index}:${chunk.count}`}
          chunk={chunk}
          geometry={flat}
          material={seaMaterials.material}
          depth={null}
          reach={seaMaterials.reach}
          castShadow={false}
          drawBeyond={lod.start}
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
  /** Si queda entero más allá de esta distancia (m) a la cámara, el chunk no se dibuja. */
  drawWithin?: number;
  /** Si queda entero más cerca que esta distancia (m), no se dibuja (la capa plana). */
  drawBeyond?: number;
}

/**
 * Un chunk. `dispose={null}`: el `dispose` de R3F recorre las propiedades del
 * objeto y liberaría la geometría y los materiales que comparten todos los
 * chunks. Aquí solo se liberan los buffers de instancia propios.
 */
function Chunk({ chunk, geometry, material, depth, reach, castShadow, drawWithin, drawBeyond }: ChunkProps) {
  const meshRef = useRef<InstancedMesh>(null);

  // Lo que el shader ya encogió a cero (más allá de `drawWithin`, o más cerca de
  // `drawBeyond` en la capa plana) no se dibuja: el chunk entero se salta.
  useFrame(({ camera }) => {
    const mesh = meshRef.current;
    const sphere = mesh?.boundingSphere;
    if ((drawWithin === undefined && drawBeyond === undefined) || !mesh || !sphere) return;
    const distance = Math.hypot(sphere.center.x - camera.position.x, sphere.center.z - camera.position.z);
    mesh.visible =
      (drawWithin === undefined || distance - sphere.radius < drawWithin) &&
      (drawBeyond === undefined || distance + sphere.radius > drawBeyond);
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
