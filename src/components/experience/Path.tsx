"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import { BufferAttribute, BufferGeometry, Color } from "three";
import type { LiveAtmosphere } from "@/engine/atmosphere";
import {
  buildClearingDisc,
  buildPathStrip,
  type FringeTint,
  type JourneyPath,
  type StripGeometry,
} from "@/engine/pathCurve";
import { hashString } from "@/engine/prng";
import type { ExclusionCircle } from "@/engine/scatter";
import { createWorldMaterial, type WorldShading } from "@/engine/shading/worldShading";
import type { Terrain } from "@/engine/terrain";
import { useDisposeOnChange } from "@/hooks/useDisposeOnChange";

const SEGMENTS = 240;
const CLEARING_SIDES = 40;
/** El claro dibujado ocupa esta fracción del radio libre de flores. */
const CLEARING_FILL = 0.7;
/** Un pelo sobre el suelo para evitar z-fighting. */
const LIFT_M = 0.015;

interface Props {
  path: JourneyPath;
  live: LiveAtmosphere;
  shading: WorldShading;
  clearing: ExclusionCircle;
  terrain: Terrain;
  /** Tokens de referencia (`ground`, `path`) para casar la franja con el suelo. */
  reference: { ground: string; path: string };
}

function toGeometry(strip: StripGeometry): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(strip.positions, 3));
  geometry.setAttribute("color", new BufferAttribute(strip.colors, 3));
  geometry.setIndex(new BufferAttribute(strip.indices, 1));
  geometry.computeVertexNormals();
  return geometry;
}

/** Camino de tierra + claro final donde se entrega el ramo (D-051). */
export function Path({ path, live, shading, clearing, terrain, reference }: Props) {
  const geometries = useMemo(() => {
    // La franja exterior vale lo mismo que el suelo en ese punto: tinte del
    // terreno × ground / path (el material del camino multiplica por `path`).
    const ground = new Color(reference.ground);
    const dirt = new Color(reference.path);
    const fringe: FringeTint = (x, z, target) =>
      terrain.tintAt(x, z, target).multiply(ground).multiply(new Color(1 / dirt.r, 1 / dirt.g, 1 / dirt.b));
    return [
      toGeometry(buildPathStrip(path, SEGMENTS, hashString("path"), fringe)),
      toGeometry(buildClearingDisc(clearing, clearing.radius * CLEARING_FILL, CLEARING_SIDES, hashString("clearing"), fringe)),
    ];
  }, [path, clearing, terrain, reference.ground, reference.path]);
  const material = useMemo(
    () => createWorldMaterial(shading, { vertexColors: true, flatShading: true }),
    [shading],
  );
  // Dentro del Canvas (D-037), al cambiar y al desmontar (regla 9).
  const materials = useMemo(() => [material], [material]);
  useDisposeOnChange(geometries);
  useDisposeOnChange(materials);

  useFrame(() => {
    material.color.copy(live.path);
  });

  return (
    <>
      {geometries.map((geometry, index) => (
        <mesh
          key={geometry.uuid}
          geometry={geometry}
          material={material}
          position-y={LIFT_M * (index === 0 ? 1 : 0.8)}
          receiveShadow
          dispose={null}
        />
      ))}
    </>
  );
}
