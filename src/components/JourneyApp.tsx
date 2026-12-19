"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { artFlowers, journey } from "@/content/journey.config";
import { createPhraseBag, visitSeed, type PhraseBag } from "@/engine/bouquet/phrases";
import { useAmbientAudio } from "@/hooks/useAmbientAudio";
import { useCueSound } from "@/hooks/useCueSound";
import { MOVING_STAGES, useJourney } from "@/hooks/useJourney";
import { useDebugFlag, useMediaQuery } from "@/hooks/useMediaQuery";
import { useWebGL } from "@/hooks/useWebGL";
import { BouquetControls } from "./ui/BouquetControls";
import { BouquetPhrases, type ShownPhrase } from "./ui/BouquetPhrases";
import { DebugPanel } from "./ui/DebugPanel";
import { FinalMessage } from "./ui/FinalMessage";
import { Intro } from "./ui/Intro";
import { LoadingSky } from "./ui/LoadingSky";
import { MuteButton } from "./ui/MuteButton";
import { PauseHint } from "./ui/PauseHint";
import { RestartButton } from "./ui/RestartButton";
import { TransitionVeil } from "./ui/TransitionVeil";
import { Vignette } from "./ui/Vignette";
import { WorldErrorBoundary, WorldFallback } from "./ui/WorldFallback";

// `next/dynamic` monta el chunk tras su propio Suspense; su fallback no cubriría
// la precompilación, así que la carga la cubre `LoadingSky` hasta `onReady` (H10).
const FlowerJourney = dynamic(() => import("./experience/FlowerJourney"), { ssr: false, loading: () => null });

const VEIL_MS = 900;
/** Con `prefers-reduced-motion`, el velo del reinicio es corto. */
const VEIL_REDUCED_MS = 300;
/** Mantener presionado en táctil: por debajo de esto es un toque, no una pausa. */
const HOLD_TO_PAUSE_MS = 200;
const HANDSHAKE_VIBRATION_MS = 25;
/** Frases del ramo a la vez: la que llega y la que se está yendo. */
const MAX_PHRASES = 2;

/** Tokens de color para la UI 2D, como variables CSS (sin hex en `ui/`). */
const COLOR_VARS = {
  "--c-ink": artFlowers.textOnSky,
  "--c-scrim": artFlowers.textScrim,
  "--c-shade": journey.finale.atmosphere.shadowTint,
  "--c-text-shade": artFlowers.textShade,
  "--c-veil": journey.finale.atmosphere.skyTop,
  "--c-sky-top": journey.chapters[0].atmosphere.skyTop,
  "--c-sky-horizon": journey.chapters[0].atmosphere.skyHorizon,
  "--c-sun": journey.chapters[0].atmosphere.sun,
  "--c-petal": artFlowers.sunflower,
  "--c-seed": artFlowers.sunflowerCenter,
  "--c-stem": artFlowers.stem,
} as CSSProperties;

/**
 * Orquestador: une el estado (`useJourney`), el audio, el mundo 3D y la UI 2D.
 * No dibuja nada propio; por eso no vive ni en `experience/` ni en `ui/`.
 */
export function JourneyApp() {
  const { stage, paused, runtime, actions } = useJourney();
  const audio = useAmbientAudio(journey.audio);
  const coarsePointer = useMediaQuery("(pointer: coarse)");
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const smellSound = useCueSound(journey.audio?.smell ?? null, audio.muted);
  const veilMs = reducedMotion ? VEIL_REDUCED_MS : VEIL_MS;
  const debug = useDebugFlag();
  const webgl = useWebGL();
  /** El mundo 3D montó y precompiló (una vez): la intro deja de esperar. */
  const [worldReady, setWorldReady] = useState(false);
  const handleWorldReady = useCallback(() => setWorldReady(true), []);
  const debugPanelRef = useRef<HTMLPreElement>(null);
  const [veiled, setVeiled] = useState(false);
  const veilTimer = useRef<number | null>(null);
  const holdTimer = useRef<number | null>(null);
  /** Bolsa de frases del ramo: una por visita, sobrevive a «Volver a empezar». */
  const phraseBag = useRef<PhraseBag | null>(null);
  const phraseId = useRef(0);
  const [phrases, setPhrases] = useState<ShownPhrase[]>([]);

  const handleBegin = useCallback(() => {
    audio.start();
    actions.begin();
    if (coarsePointer) navigator.vibrate?.(HANDSHAKE_VIBRATION_MS);
  }, [audio, actions, coarsePointer]);

  const handleRestart = useCallback(() => {
    if (veilTimer.current !== null) return;
    setVeiled(true);
    setPhrases([]);
    audio.stop();
    smellSound.stop();
    veilTimer.current = window.setTimeout(() => {
      veilTimer.current = null;
      actions.restart();
      setVeiled(false);
    }, veilMs);
  }, [audio, smellSound, actions, veilMs]);

  const handleSmell = useCallback(
    (smelling: boolean) => {
      if (smelling) smellSound.start();
      else smellSound.stop();
    },
    [smellSound],
  );

  // Cambia por toque, no por frame: estado de React.
  const handleBouquetTap = useCallback(() => {
    phraseBag.current ??= createPhraseBag(journey.copy.bouquetPhrases.length, visitSeed());
    const next: ShownPhrase = { id: phraseId.current++, index: phraseBag.current.next(), leaving: false };
    setPhrases((shown) => [...shown.slice(-(MAX_PHRASES - 1)).map((item) => ({ ...item, leaving: true })), next]);
  }, []);
  const handlePhraseDone = useCallback((id: number) => {
    setPhrases((shown) => shown.filter((item) => item.id !== id));
  }, []);

  // Escritorio: Espacio alterna la pausa.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat) return;
      if (!MOVING_STAGES.has(runtime.current.stage)) return;
      event.preventDefault();
      actions.togglePause();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [actions, runtime]);

  useEffect(
    () => () => {
      if (veilTimer.current !== null) window.clearTimeout(veilTimer.current);
      if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    },
    [],
  );

  // Táctil: pausa mientras se mantiene presionado.
  const clearHold = () => {
    if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };
  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType !== "touch" || !MOVING_STAGES.has(runtime.current.stage)) return;
    clearHold();
    holdTimer.current = window.setTimeout(() => actions.setPaused(true), HOLD_TO_PAUSE_MS);
  };
  const onPointerEnd = (event: PointerEvent) => {
    if (event.pointerType !== "touch") return;
    clearHold();
    actions.setPaused(false);
  };

  const shell: CSSProperties = {
    ...COLOR_VARS,
    position: "relative",
    height: "100svh",
    overflow: "hidden",
  };

  if (!webgl) {
    return (
      <main style={shell}>
        <WorldFallback message={journey.copy.finalMessage} />
      </main>
    );
  }

  return (
    <main
      style={{
        ...shell,
        userSelect: "none",
        touchAction: "none",
        WebkitTouchCallout: "none",
      }}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onContextMenu={(event) => event.preventDefault()}
    >
      <WorldErrorBoundary message={journey.copy.finalMessage}>
        <FlowerJourney
          runtimeRef={runtime}
          actions={actions}
          reducedMotion={reducedMotion}
          debugPanelRef={debug ? debugPanelRef : null}
          onReady={handleWorldReady}
        />
        <Vignette />
        <LoadingSky ready={worldReady} label={journey.copy.loadingLabel} />
      </WorldErrorBoundary>

      <Intro
        title={journey.copy.introTitle}
        visible={stage === "intro"}
        ready={worldReady}
        onBegin={handleBegin}
        onCue={actions.cue}
      />
      <PauseHint
        label={coarsePointer ? journey.copy.pauseHintTouch : journey.copy.pauseHintDesktop}
        visible={paused || stage === "hand"}
      />
      <FinalMessage message={journey.copy.finalMessage} visible={stage === "bouquet"} />
      {stage === "bouquet" && !veiled && (
        <BouquetControls
          label={journey.copy.bouquetLabel}
          hint={coarsePointer ? journey.copy.bouquetHintTouch : journey.copy.bouquetHintDesktop}
          onCue={actions.bouquetCue}
          onSmell={handleSmell}
          onTap={handleBouquetTap}
        />
      )}
      {stage === "bouquet" && !veiled && (
        <BouquetPhrases phrases={journey.copy.bouquetPhrases} shown={phrases} onDone={handlePhraseDone} />
      )}
      <RestartButton
        label={journey.copy.restartLabel}
        visible={stage === "bouquet" && !veiled}
        onRestart={handleRestart}
      />
      {audio.started && (
        <MuteButton
          muted={audio.muted}
          muteLabel={journey.copy.muteLabel}
          unmuteLabel={journey.copy.unmuteLabel}
          onToggle={audio.toggleMute}
        />
      )}
      <TransitionVeil visible={veiled} durationMs={veilMs} />
      {debug && <DebugPanel panelRef={debugPanelRef} />}
    </main>
  );
}
