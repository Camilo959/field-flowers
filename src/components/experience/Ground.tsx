"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import { BufferAttribute, BufferGeometry, PlaneGeometry } from "three";
import type { LiveAtmosphere } from "@/engine/atmosphere";
import { createWorldMaterial, type WorldShading } from "@/engine/shading/worldShading";
import type { Terrain } from "@/engine/terrain";
import { useDisposeOnChange } from "@/hooks/useDisposeOnChange";

/** Lado del plano del `/lab`: la niebla lo esconde mucho antes del borde. */
const FLAT_SIZE = 440;
/** El suelo gira hacia la alfombra lejana entre estas distancias a la cámara (m). */
const CARPET = { start: 14, end: 34 } as const;

interface Props {
  live: LiveAtmosphere;
  shading: WorldShading;
  /** Recorrido: terreno con valle y color por vértice. Sin él, plano (el `/lab`). */
  terrain?: Terrain;
  /** Centro del plano cuando no hay terreno. */
  center?: readonly [number, number];
}

/** Suelo. El color de la atmósfera viva multiplica los tintes por vértice del terreno. */
export function Ground({ live, shading, terrain, center = [0, 0] }: Props) {
  const [cx, cz] = center;
  const geometry = useMemo(() => {
    if (!terrain) {
      const plane = new PlaneGeometry(FLAT_SIZE, FLAT_SIZE);
      plane.rotateX(-Math.PI / 2);
      plane.translate(cx, 0, cz);
      return plane;
    }
    const mesh = new BufferGeometry();
    mesh.setAttribute("position", new BufferAttribute(terrain.positions, 3));
    mesh.setAttribute("color", new BufferAttribute(terrain.colors, 3));
    mesh.setAttribute("ffCarpet", new BufferAttribute(terrain.carpet, 3));
    mesh.setIndex(new BufferAttribute(terrain.indices, 1));
    // `flatShading` no usa las normales para iluminar, pero el `normalBias` de la sombra sí.
    mesh.computeVertexNormals();
    return mesh;
  }, [terrain, cx, cz]);
  const material = useMemo(
    () =>
      createWorldMaterial(
        shading,
        { vertexColors: terrain !== undefined, flatShading: true },
        terrain ? { carpet: CARPET } : {},
      ),
    [shading, terrain],
  );
  // Dentro del Canvas (D-037), al cambiar y al desmontar (regla 9).
  const geometries = useMemo(() => [geometry], [geometry]);
  const materials = useMemo(() => [material], [material]);
  useDisposeOnChange(geometries);
  useDisposeOnChange(materials);

  useFrame(() => {
    material.color.copy(live.ground);
  });

  return <mesh geometry={geometry} material={material} receiveShadow dispose={null} />;
}
