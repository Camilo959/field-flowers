"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type RefObject } from "react";
import { Object3D, Vector3, type BufferGeometry, type Group, type InstancedMesh } from "three";
import { journey } from "@/content/journey.config";
import { createLiveAtmosphere, type LiveAtmosphere } from "@/engine/atmosphere";
import { FLOWER_MATERIAL_PARAMS } from "@/engine/flowers/material";
import { useDisposeOnChange } from "@/hooks/useDisposeOnChange";
import { mulberry32, hashString } from "@/engine/prng";
import type { FlowerType } from "@/types/journey";
import { Ground } from "../Ground";
import { Lighting, SUN_OFFSET } from "../Lighting";
import { Sky } from "../Sky";
import { LabProbe } from "./LabProbe";
import {
  LAB_CAMERAS,
  LAB_PATCHES,
  LAB_SCALE_JITTER,
  type LabBackground,
  type LabSlot,
  type LabView,
} from "./labLayout";

const CHAPTER = journey.chapters[0].atmosphere;
const SHADOW_MAP_SIZE = 2048;
const SPIN_RAD_PER_SEC = 0.35;
/**
 * Los girasoles de la parcela miran a la cámara ± este ángulo, como en la ref. 5
 * (a contraluz). El brief dice "hacia el sol": con el sol del recorrido (a la
 * izquierda) se verían de perfil. En el recorrido miran al camino, cada uno con
 * su desviación (D-040, `FIELD_ORIENTATION`).
 */
const SUNFLOWER_YAW_SPREAD = 0.45;

const SUN_REACH = Math.hypot(SUN_OFFSET.x, SUN_OFFSET.z);

/** Azimut del sol del recorrido, en grados desde +Z (detrás de la cámara) hacia −X. */
export const JOURNEY_SUN_AZIMUTH = Math.round((Math.atan2(-SUN_OFFSET.x, SUN_OFFSET.z) * 180) / Math.PI);

/** Mismo sol (altura y distancia) girado a otro azimut. */
function sunOffsetAt(azimuthDeg: number): Vector3 {
  const a = (azimuthDeg * Math.PI) / 180;
  return new Vector3(-Math.sin(a) * SUN_REACH, SUN_OFFSET.y, Math.cos(a) * SUN_REACH);
}

/**
 * Atmósfera del capítulo 1 sin color: cada tono pasa a su gris de igual
 * luminancia y no hay niebla. Sirve para juzgar el valor de las flores sin el
 * tinte del atardecer, y no introduce colores nuevos.
 */
function neutralAtmosphere(): LiveAtmosphere {
  const live = createLiveAtmosphere(CHAPTER);
  for (const color of [live.skyTop, live.skyHorizon, live.sun, live.fog, live.ground, live.path, live.shadowTint]) {
    const y = 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;
    color.setRGB(y, y, y);
  }
  live.fogDensity = 0;
  return live;
}

export interface LabFlower extends LabSlot {
  geometry: BufferGeometry;
}

export interface FlowerLabProps {
  flowers: readonly LabFlower[];
  view: LabView;
  background: LabBackground;
  /** Grados; `JOURNEY_SUN_AZIMUTH` reproduce la luz del recorrido. */
  sunAzimuth: number;
  wireframe: boolean;
  spin: boolean;
  probeRef: RefObject<HTMLPreElement | null>;
}

/** Mundo 3D del `/lab`. Solo cliente: lo carga `app/lab/LabLoader` sin SSR. */
export default function FlowerLab({ flowers, view, background, sunAzimuth, wireframe, spin, probeRef }: FlowerLabProps) {
  const [chapterLive] = useState(() => createLiveAtmosphere(CHAPTER));
  const [neutralLive] = useState(neutralAtmosphere);
  const live = background === "neutral" ? neutralLive : chapterLive;
  const sunOffset = useMemo(() => sunOffsetAt(sunAzimuth), [sunAzimuth]);
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const start = LAB_CAMERAS[view];

  return (
    <Canvas
      style={{ position: "absolute", inset: 0 }}
      shadows="percentage"
      dpr={[1, 2]}
      camera={{ fov: journey.camera.fov, near: 0.05, far: 220, position: start.position }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
    >
      <DisposeReplaced flowers={flowers} />
      <Sky live={live} />
      <Lighting live={live} shadowMapSize={SHADOW_MAP_SIZE} sunOffset={sunOffset} />
      <Ground live={live} center={[0, -12]} />

      {flowers.map((flower) => (
        <Specimen
          key={`${flower.type}:${flower.detail}`}
          flower={flower}
          wireframe={wireframe}
          spin={spin}
        />
      ))}
      {flowers
        .filter((flower) => flower.detail === "field")
        .map((flower) => (
          <Patch key={flower.type} type={flower.type} geometry={flower.geometry} />
        ))}

      <OrbitControls ref={controlsRef} makeDefault enableDamping={false} />
      <CameraRig view={view} controlsRef={controlsRef} />
      <LabProbe panelRef={probeRef} />
    </Canvas>
  );
}

/** Libera las geometrías que se reemplazan, desde dentro del `<Canvas>` (ver `useDisposeOnChange`). */
function DisposeReplaced({ flowers }: { flowers: readonly LabFlower[] }) {
  const geometries = useMemo(() => flowers.map((flower) => flower.geometry), [flowers]);
  useDisposeOnChange(geometries);
  return null;
}

function Specimen({ flower, wireframe, spin }: { flower: LabFlower; wireframe: boolean; spin: boolean }) {
  const groupRef = useRef<Group>(null);

  useFrame((_, delta) => {
    if (spin && groupRef.current) groupRef.current.rotation.y += delta * SPIN_RAD_PER_SEC;
  });

  return (
    <group ref={groupRef} position={flower.position}>
      <mesh geometry={flower.geometry} castShadow receiveShadow>
        <meshStandardMaterial {...FLOWER_MATERIAL_PARAMS} />
      </mesh>
      {wireframe && (
        <mesh geometry={flower.geometry}>
          <meshBasicMaterial wireframe color={CHAPTER.shadowTint} />
        </mesh>
      )}
    </group>
  );
}

/**
 * Parcela de prueba: un `InstancedMesh` por flor, dispersión con semilla y
 * escala ±18 %. No es el campo del recorrido (`Field.tsx`: sin chunks, viento ni tinte).
 */
function Patch({ type, geometry }: { type: FlowerType; geometry: BufferGeometry }) {
  const meshRef = useRef<InstancedMesh>(null);
  const { center, radius, count } = LAB_PATCHES[type];

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const random = mulberry32(hashString(`lab:${type}`));
    const dummy = new Object3D();
    for (let i = 0; i < count; i++) {
      // Disco uniforme: raíz cuadrada en el radio.
      const r = Math.sqrt(random()) * radius;
      const a = random() * Math.PI * 2;
      const scale = 1 + (random() * 2 - 1) * LAB_SCALE_JITTER;
      const yaw =
        type === "sunflower" ? (random() * 2 - 1) * SUNFLOWER_YAW_SPREAD : random() * Math.PI * 2;
      dummy.position.set(center[0] + Math.cos(a) * r, 0, center[1] + Math.sin(a) * r);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [type, center, radius, count, geometry]);

  return (
    <instancedMesh key={geometry.uuid} ref={meshRef} args={[geometry, undefined, count]} castShadow receiveShadow>
      <meshStandardMaterial {...FLOWER_MATERIAL_PARAMS} />
    </instancedMesh>
  );
}

/** Coloca la cámara cuando cambia la vista; entre cambios manda `OrbitControls`. */
function CameraRig({
  view,
  controlsRef,
}: {
  view: LabView;
  controlsRef: RefObject<ComponentRef<typeof OrbitControls> | null>;
}) {
  const applied = useRef<LabView | null>(null);

  useFrame(({ camera }) => {
    if (applied.current === view) return;
    applied.current = view;
    const { position, target } = LAB_CAMERAS[view];
    camera.position.set(...position);
    const controls = controlsRef.current;
    if (controls) {
      controls.target.set(...target);
      controls.update();
    } else {
      camera.lookAt(...target);
    }
  });

  return null;
}
