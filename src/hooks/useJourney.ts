import { useCallback, useMemo, useRef, useState, type RefObject } from "react";
import type { JourneyStage } from "@/types/journey";

/**
 * Estado mutable por frame. Vive en un ref: el 3D lo lee y escribe en
 * `useFrame` sin provocar renders de React.
 */
export interface JourneyRuntime {
  /** Espejo de `stage` para leerlo desde `useFrame`. */
  stage: JourneyStage;
  paused: boolean;
  /** 0..1 sobre la curva del camino. */
  progress: number;
  /** 1 = tiempo normal, 0 = pausado. Se amortigua, nunca salta. */
  timeScale: number;
  /** Segundos (escalados) desde que empezó la etapa actual. */
  stageTime: number;
  chapterIndex: number;
  /** Sube en cada reinicio: el 3D lo usa para saltar sin interpolar. */
  resetCount: number;
  /**
   * Metros recorridos por la cámara, incluida la frenada de la entrega. Lo
   * escribe `FirstPersonRig`; la mano lo usa para recoger las flores.
   */
  distance: number;
  /** Fase del paso del rig (rad, π por paso): el vaivén de la mano va con ella. */
  stridePhase: number;
  /** Hover y foco del botón de la intro, para que el guante reaccione (H6). */
  cue: IntroCue;
  /** Lo que la UI del ramo le cuenta al 3D (H7). Lo escribe `ui/BouquetControls`. */
  bouquet: BouquetCue;
}

export interface BouquetCue {
  /** Puntero sobre el ramo (o primer toque). */
  hover: boolean;
  /** Foco de teclado en el botón del ramo. */
  focus: boolean;
  /** Puntero en NDC del canvas (−1..1, +Y arriba). */
  x: number;
  y: number;
  /** Sube con cada toque o clic: la flor más cercana se mece. */
  pokes: number;
  /** Oler: mantener presionado (puntero o Enter/Espacio). */
  smelling: boolean;
  /** Giro pedido (rad, sin límite): el 3D lo satura con suavidad. */
  turnYaw: number;
  turnPitch: number;
}

export interface IntroCue {
  hover: boolean;
  focus: boolean;
  /** −1..1 respecto al centro del botón (+Y arriba). */
  aimX: number;
  aimY: number;
}

export interface JourneyActions {
  begin(): void;
  advance(next: JourneyStage): void;
  setPaused(paused: boolean): void;
  togglePause(): void;
  setChapter(index: number): void;
  restart(): void;
  /** Hover/foco del botón de la intro (lo lee el guante 3D). */
  cue(change: Partial<IntroCue>): void;
  /** Entrada del ramo (lo lee el 3D). */
  bouquetCue(change: Partial<BouquetCue>): void;
}

/** Etapas en las que el mundo avanza y la pausa tiene sentido. */
export const MOVING_STAGES: ReadonlySet<JourneyStage> = new Set(["hand", "walking", "handoff"]);

const createRuntime = (resetCount = 0): JourneyRuntime => ({
  stage: "intro",
  paused: false,
  progress: 0,
  timeScale: 1,
  stageTime: 0,
  chapterIndex: 0,
  resetCount,
  distance: 0,
  stridePhase: 0,
  cue: { hover: false, focus: false, aimX: 0, aimY: 0 },
  bouquet: { hover: false, focus: false, x: 0, y: 0, pokes: 0, smelling: false, turnYaw: 0, turnPitch: 0 },
});

export function useJourney(): {
  stage: JourneyStage;
  paused: boolean;
  activeChapter: number;
  runtime: RefObject<JourneyRuntime>;
  actions: JourneyActions;
} {
  const [stage, setStage] = useState<JourneyStage>("intro");
  const [paused, setPausedState] = useState(false);
  const [activeChapter, setActiveChapter] = useState(0);
  const runtime = useRef<JourneyRuntime>(createRuntime());

  const setPaused = useCallback((next: boolean) => {
    const r = runtime.current;
    const value = next && MOVING_STAGES.has(r.stage);
    if (r.paused === value) return;
    r.paused = value;
    setPausedState(value);
  }, []);

  const advance = useCallback(
    (next: JourneyStage) => {
      const r = runtime.current;
      if (r.stage === next) return;
      r.stage = next;
      r.stageTime = 0;
      setStage(next);
      if (!MOVING_STAGES.has(next)) setPaused(false);
    },
    [setPaused],
  );

  const actions = useMemo<JourneyActions>(
    () => ({
      begin: () => {
        if (runtime.current.stage === "intro") advance("hand");
      },
      advance,
      setPaused,
      togglePause: () => setPaused(!runtime.current.paused),
      setChapter: (index) => {
        if (runtime.current.chapterIndex === index) return;
        runtime.current.chapterIndex = index;
        setActiveChapter(index);
      },
      cue: (change) => {
        Object.assign(runtime.current.cue, change);
      },
      bouquetCue: (change) => {
        Object.assign(runtime.current.bouquet, change);
      },
      restart: () => {
        runtime.current = createRuntime(runtime.current.resetCount + 1);
        setStage("intro");
        setPausedState(false);
        setActiveChapter(0);
      },
    }),
    [advance, setPaused],
  );

  return { stage, paused, activeChapter, runtime, actions };
}
