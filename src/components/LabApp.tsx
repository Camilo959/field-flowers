"use client";

import { button, folder, Leva, useControls } from "leva";
import { useMemo, useRef, useState, type CSSProperties } from "react";
import { artFlowers, journey } from "@/content/journey.config";
import { triangleCount } from "@/engine/flowers/builder";
import { FLOWER_RECIPES, FLOWER_TYPES, buildFlower } from "@/engine/flowers/registry";
import { FLOWER_DETAILS, type FlowerDetail, type ParamRange } from "@/engine/flowers/types";
import { GLOVE_BUDGET, GLOVE_DEFAULTS, GLOVE_LIFT, GLOVE_RANGES, buildGlove, glovePalette, type GloveParams } from "@/engine/hand/glove";
import { GLOVE_POSES, createPose, isGlovePoseName, type GlovePose, type GlovePoseName } from "@/engine/hand/poses";
import FlowerLab, { JOURNEY_SUN_AZIMUTH, type LabFlower } from "./experience/lab/FlowerLab";
import type { LabHero } from "./experience/lab/HandSpecimen";
import {
  LAB_BACKGROUND_OPTIONS,
  LAB_SLOTS,
  LAB_VIEW_OPTIONS,
  isLabBackground,
  isLabView,
  type LabBackground,
  type LabView,
} from "./experience/lab/labLayout";
import { LabReadout, type LabReadoutRow } from "./ui/LabReadout";

const DETAIL_LABEL: Record<FlowerDetail, string> = { field: "campo", hero: "héroe" };

/** Tokens de color de la UI 2D del lab, como en `JourneyApp` (sin hex en `ui/`). */
const COLOR_VARS = {
  "--c-ink": artFlowers.textOnSky,
  "--c-shade": journey.finale.atmosphere.shadowTint,
  "--c-alert": journey.chapters[0].atmosphere.skyHorizon,
} as CSSProperties;

const SEPARATOR = "__";
const slotKey = (type: string, detail: string) => `${type}:${detail}`;

interface NumberControl extends ParamRange {
  value: number;
}

/**
 * Esquema de Leva generado desde `recipe.ranges`: una flor nueva aparece sola.
 * "copiar parámetros" lee con `get(ruta)` y deja el JSON en el portapapeles
 * (y en la consola) para pasarlo a los `defaults` de la receta.
 */
function recipeSchema() {
  const schema: Record<string, ReturnType<typeof folder> | ReturnType<typeof button>> = {};
  const paths: { path: string; type: string; detail: string; param: string }[] = [];
  for (const type of FLOWER_TYPES) {
    const recipe = FLOWER_RECIPES[type];
    const ranges: Readonly<Record<string, ParamRange>> = recipe.ranges;
    for (const detail of FLOWER_DETAILS) {
      const defaults: Readonly<Record<string, number>> = recipe.defaults[detail];
      const folderName = `${recipe.label} · ${DETAIL_LABEL[detail]}`;
      const controls: Record<string, NumberControl> = {};
      for (const [param, value] of Object.entries(defaults)) {
        const key = [type, detail, param].join(SEPARATOR);
        controls[key] = { value, ...ranges[param] };
        paths.push({ path: `${folderName}.${key}`, type, detail, param });
      }
      schema[folderName] = folder(controls, { collapsed: true });
    }
  }
  schema["copiar parámetros"] = button((get) => {
    const out: Record<string, Record<string, Record<string, number>>> = {};
    for (const { path, type, detail, param } of paths) {
      const value: unknown = get(path);
      if (typeof value !== "number") continue;
      out[type] ??= {};
      out[type][detail] ??= {};
      out[type][detail][param] = value;
    }
    const json = JSON.stringify(out, null, 2);
    console.info(json);
    void navigator.clipboard?.writeText(json).catch(() => undefined);
  });
  return schema;
}

/** `{ "sunflower:field": { height: 1.55, … }, … }` a partir de los valores planos de Leva. */
function groupBySlot(values: Readonly<Record<string, unknown>>): Record<string, Record<string, number>> {
  const grouped: Record<string, Record<string, number>> = {};
  for (const [key, value] of Object.entries(values)) {
    const [type, detail, param] = key.split(SEPARATOR);
    if (!param || typeof value !== "number") continue;
    const slot = slotKey(type, detail);
    grouped[slot] ??= {};
    grouped[slot][param] = value;
  }
  return grouped;
}

const GLOVE_KEY = "glove";
const GLOVE_FOLDER = "Guante · receta";
const POSE_FOLDER = "Guante · pose";

/** Receta del guante en Leva, como las flores: generada desde `GLOVE_RANGES`. */
function gloveSchema() {
  const ranges: Readonly<Record<string, ParamRange>> = GLOVE_RANGES;
  const controls: Record<string, NumberControl> = {};
  for (const [param, value] of Object.entries(GLOVE_DEFAULTS)) {
    controls[[GLOVE_KEY, param].join(SEPARATOR)] = { value, ...ranges[param] };
  }
  return {
    [GLOVE_FOLDER]: folder(controls, { collapsed: true }),
    "copiar guante": button((get) => {
      const out: Record<string, number> = {};
      for (const param of Object.keys(GLOVE_DEFAULTS)) {
        const value: unknown = get(`${GLOVE_FOLDER}.${[GLOVE_KEY, param].join(SEPARATOR)}`);
        if (typeof value === "number") out[param] = value;
      }
      const json = JSON.stringify(out, null, 2);
      console.info(json);
      void navigator.clipboard?.writeText(json).catch(() => undefined);
    }),
  };
}

function gloveParams(values: Readonly<Record<string, unknown>>): GloveParams {
  const params: GloveParams = { ...GLOVE_DEFAULTS };
  for (const key of Object.keys(GLOVE_DEFAULTS) as (keyof GloveParams)[]) {
    const value = values[[GLOVE_KEY, key].join(SEPARATOR)];
    if (typeof value === "number") params[key] = value;
  }
  return params;
}

const POSE_OPTIONS: Record<string, GlovePoseName> = {
  "flota (intro)": "float",
  "hover / foco": "beckon",
  "abierta (tomar)": "open",
  "apretón": "shake",
  "te lleva (caminar)": "grip",
  atrapa: "catch",
  "agarra la flor": "hold",
  ofrece: "offer",
};

/** Controles manuales de la pose: solo se muestran con "manual". */
function manualControl(value: number, min: number, max: number) {
  return { value, min, max, step: 0.01, render: (get: (path: string) => unknown) => get(`${POSE_FOLDER}.manual`) === true };
}

interface LabQuery {
  view: LabView;
  background: LabBackground;
  sunAzimuth: number;
  wireframe: boolean;
  spin: boolean;
  /** Sin panel de Leva (capturas). */
  clean: boolean;
  /** Además sin tabla de triángulos. */
  bare: boolean;
  /** Vista "guante": pose, flores en el puño y `lift`. */
  pose: GlovePoseName;
  bunch: number;
  offering: boolean;
  lift: number;
  animate: boolean;
}

/**
 * `?view=sunflower&bg=neutral&sun=30&wire&spin&clean&bare`; con la vista del
 * guante, `&pose=grip&bunch=3&offer&lift=0.2&animate`. Solo cliente (sin SSR).
 */
function readQuery(): LabQuery {
  const query = new URLSearchParams(window.location.search);
  const view = query.get("view");
  const background = query.get("bg");
  const sun = Number(query.get("sun") ?? Number.NaN);
  const pose = query.get("pose");
  const bunch = Number(query.get("bunch") ?? 0);
  const lift = Number(query.get("lift") ?? Number.NaN);
  return {
    view: isLabView(view) ? view : "overview",
    background: isLabBackground(background) ? background : "chapter",
    sunAzimuth: Number.isFinite(sun) ? sun : JOURNEY_SUN_AZIMUTH,
    wireframe: query.has("wire"),
    spin: query.has("spin"),
    clean: query.has("clean"),
    bare: query.has("bare"),
    pose: isGlovePoseName(pose) ? pose : "float",
    bunch: Number.isFinite(bunch) ? Math.min(3, Math.max(0, Math.round(bunch))) : 0,
    offering: query.has("offer"),
    lift: Number.isFinite(lift) ? lift : GLOVE_LIFT,
    animate: query.has("animate"),
  };
}

/**
 * Orquestador del `/lab` (como `JourneyApp`, D-024): Leva, geometrías, mundo
 * 3D y tabla 2D. Solo se carga en desarrollo y en cliente (`app/lab/`).
 */
export default function LabApp() {
  const [initial] = useState(readQuery);

  const scene = useControls("Escena", {
    vista: { value: initial.view, options: LAB_VIEW_OPTIONS },
    fondo: { value: initial.background, options: LAB_BACKGROUND_OPTIONS },
    sol: { value: initial.sunAzimuth, min: -180, max: 180, step: 1, label: `sol ° (camino ${JOURNEY_SUN_AZIMUTH})` },
    malla: initial.wireframe,
    girar: initial.spin,
  });
  const [schema] = useState(recipeSchema);
  const flowerValues: Readonly<Record<string, unknown>> = useControls(schema);

  const params = useMemo(() => groupBySlot(flowerValues), [flowerValues]);

  const [gloveControls] = useState(gloveSchema);
  const gloveValues: Readonly<Record<string, unknown>> = useControls(gloveControls);
  const start = GLOVE_POSES[initial.pose];
  const handPose = useControls(POSE_FOLDER, {
    pose: { value: initial.pose, options: POSE_OPTIONS },
    manual: false,
    "curl índice": manualControl(start.curl[0], -0.2, 1.2),
    "curl medio": manualControl(start.curl[1], -0.2, 1.2),
    "curl anular": manualControl(start.curl[2], -0.2, 1.2),
    "curl meñique": manualControl(start.curl[3], -0.2, 1.2),
    abanico: manualControl(start.spread, 0, 2),
    "pulgar curl": manualControl(start.thumbCurl, -0.3, 1.2),
    "pulgar oposición": manualControl(start.thumbOpp, -0.5, 1.2),
    "muñeca +x °": { value: 0, min: -90, max: 90, step: 1 },
    "muñeca +y °": { value: 0, min: -90, max: 90, step: 1 },
    "muñeca +z °": { value: 0, min: -90, max: 90, step: 1 },
    lift: { value: initial.lift, min: 0, max: 0.6, step: 0.01 },
    manojo: { value: initial.bunch, min: 0, max: 3, step: 1 },
    ofrecer: initial.offering,
    animar: initial.animate,
  });

  const glove = useMemo(() => buildGlove(gloveParams(gloveValues), glovePalette()), [gloveValues]);
  const pose = useMemo<GlovePose>(() => {
    const name = isGlovePoseName(handPose.pose) ? handPose.pose : "float";
    const out = createPose(GLOVE_POSES[name]);
    if (handPose.manual) {
      out.curl = [handPose["curl índice"], handPose["curl medio"], handPose["curl anular"], handPose["curl meñique"]];
      out.spread = handPose.abanico;
      out.thumbCurl = handPose["pulgar curl"];
      out.thumbOpp = handPose["pulgar oposición"];
    }
    const deg = Math.PI / 180;
    out.twist = [handPose["muñeca +x °"] * deg, handPose["muñeca +y °"] * deg, handPose["muñeca +z °"] * deg];
    return out;
  }, [handPose]);
  useControls(
    POSE_FOLDER,
    {
      "copiar pose": button(() => {
        const json = JSON.stringify(pose);
        console.info(json);
        void navigator.clipboard?.writeText(json).catch(() => undefined);
      }),
    },
    [pose],
  );

  // Se construyen aquí porque la tabla necesita los conteos; las libera
  // `FlowerLab` desde dentro del `<Canvas>`, que es quien las dibuja (D-037).
  const flowers = useMemo<LabFlower[]>(
    () =>
      LAB_SLOTS.map((slot) => ({
        ...slot,
        geometry: buildFlower(slot.type, slot.detail, params[slotKey(slot.type, slot.detail)]),
      })),
    [params],
  );
  const heroes = useMemo<LabHero[]>(
    () => flowers.filter((flower) => flower.detail === "hero").map(({ type, geometry }) => ({ type, geometry })),
    [flowers],
  );
  const rows = useMemo<LabReadoutRow[]>(
    () => [
      ...flowers.map(({ type, detail, geometry }) => ({
        key: slotKey(type, detail),
        flower: FLOWER_RECIPES[type].label,
        detail: DETAIL_LABEL[detail],
        triangles: triangleCount(geometry),
        budget: FLOWER_RECIPES[type].budget[detail],
      })),
      {
        key: "glove",
        flower: "Guante",
        detail: `${journey.glove.fingerCount} + pulgar`,
        triangles: glove.triangles,
        budget: GLOVE_BUDGET,
      },
    ],
    [flowers, glove],
  );

  const probeRef = useRef<HTMLPreElement>(null);
  const view = isLabView(scene.vista) ? scene.vista : initial.view;
  const background = isLabBackground(scene.fondo) ? scene.fondo : initial.background;

  return (
    <main style={{ ...COLOR_VARS, position: "relative", height: "100svh", overflow: "hidden" }}>
      <FlowerLab
        flowers={flowers}
        view={view}
        background={background}
        sunAzimuth={scene.sol}
        wireframe={scene.malla}
        spin={scene.girar}
        probeRef={probeRef}
        glove={{
          model: glove,
          pose,
          lift: handPose.lift,
          bunch: handPose.manojo,
          offering: handPose.ofrecer,
          animate: handPose.animar,
          heroes,
        }}
      />
      <LabReadout rows={rows} panelRef={probeRef} hidden={initial.bare} />
      <Leva hidden={initial.clean} titleBar={{ title: "laboratorio de flores y guante" }} />
    </main>
  );
}
