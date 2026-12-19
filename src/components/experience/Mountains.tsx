"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import { BufferAttribute, BufferGeometry, type Color } from "three";
import type { LiveAtmosphere } from "@/engine/atmosphere";
import { buildMountains, MOUNTAIN_LAYERS } from "@/engine/mountains";
import { createMountainMaterial, updateMountainMaterial } from "@/engine/shading/mountains";
import type { WorldShading } from "@/engine/shading/worldShading";
import { useDisposeOnChange } from "@/hooks/useDisposeOnChange";

interface Props {
  live: LiveAtmosphere;
  shading: WorldShading;
  eyeHeight: number;
  /** Token `leaf` (lineal): el verde de las laderas cercanas (Pulido 2). */
  leaf: Color;
}

/**
 * Montañas del fondo (pulido 1, D-084): 3 capas low-poly en una sola malla y
 * una draw call, sin sombras. El terreno, más cercano, tapa su pie.
 */
export function Mountains({ live, shading, eyeHeight, leaf }: Props) {
  const geometry = useMemo(() => {
    const built = buildMountains(eyeHeight);
    const mesh = new BufferGeometry();
    mesh.setAttribute("position", new BufferAttribute(built.positions, 3));
    mesh.setAttribute("aLayer", new BufferAttribute(built.layer, 1));
    mesh.setAttribute("aRidge", new BufferAttribute(built.ridge, 1));
    mesh.setIndex(new BufferAttribute(built.indices, 1));
    return mesh;
  }, [eyeHeight]);
  const material = useMemo(() => createMountainMaterial(shading, MOUNTAIN_LAYERS), [shading]);
  // Dentro del Canvas (D-037), al cambiar y al desmontar (regla 9).
  const geometries = useMemo(() => [geometry], [geometry]);
  const materials = useMemo(() => [material], [material]);
  useDisposeOnChange(geometries);
  useDisposeOnChange(materials);

  useFrame(() => {
    updateMountainMaterial(material, live, leaf);
  });

  // Siguen a la cámara en el vertex shader: el culling de three no sabría dónde están.
  // Después del terreno y antes del cielo: el early-Z descarta lo que tapan las colinas.
  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={900} dispose={null} />;
}
