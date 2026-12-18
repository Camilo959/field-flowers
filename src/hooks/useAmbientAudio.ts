import { useCallback, useEffect, useRef, useState } from "react";
import type { JourneyConfig } from "@/types/journey";

type AudioConfig = NonNullable<JourneyConfig["audio"]>;

const MIME_BY_EXTENSION: Record<string, string> = {
  ogg: 'audio/ogg; codecs="vorbis"',
  m4a: 'audio/mp4; codecs="mp4a.40.2"',
  mp3: "audio/mpeg",
};

const MUTE_FADE_SEC = 0.4;

/** Primera fuente que el navegador dice poder reproducir (D-020). */
export function pickSource(sources: readonly string[]): string | null {
  const probe = document.createElement("audio");
  for (const source of sources) {
    const extension = source.split(".").pop()?.toLowerCase() ?? "";
    const mime = MIME_BY_EXTENSION[extension];
    if (mime && probe.canPlayType(mime) !== "") return source;
  }
  return null;
}

/**
 * Música ambiental. Se crea en el primer clic (política de autoplay), tolera
 * que falte el archivo, hace fade in/out y se pausa con la pestaña oculta.
 * Nada corre en el montaje, así que StrictMode no puede duplicarla.
 * Nota: iOS ignora `volume`; ahí los fades son cortes.
 */
export function useAmbientAudio(config: AudioConfig | null) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fadeFrame = useRef<number | null>(null);
  const wantsPlay = useRef(false);
  const mutedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [muted, setMuted] = useState(false);

  const cancelFade = useCallback(() => {
    if (fadeFrame.current !== null) cancelAnimationFrame(fadeFrame.current);
    fadeFrame.current = null;
  }, []);

  const fadeTo = useCallback(
    (target: number, seconds: number, onDone?: () => void) => {
      const audio = audioRef.current;
      if (!audio) return;
      cancelFade();
      const from = audio.volume;
      const startedAt = performance.now();
      const step = (now: number) => {
        // El timestamp de rAF puede ser anterior a `startedAt`: t < 0 daría volumen < 0.
        const t = Math.min(1, Math.max(0, (now - startedAt) / (seconds * 1000)));
        audio.volume = Math.min(1, Math.max(0, from + (target - from) * t));
        if (t < 1) {
          fadeFrame.current = requestAnimationFrame(step);
        } else {
          fadeFrame.current = null;
          onDone?.();
        }
      };
      fadeFrame.current = requestAnimationFrame(step);
    },
    [cancelFade],
  );

  const start = useCallback(() => {
    if (!config || wantsPlay.current) return;
    if (!audioRef.current) {
      const source = pickSource(config.sources);
      if (!source) return;
      const audio = new Audio(source);
      audio.loop = true;
      audio.preload = "auto";
      audio.volume = 0;
      audioRef.current = audio;
    }
    const audio = audioRef.current;
    wantsPlay.current = true;
    setStarted(true);
    audio
      .play()
      .then(() => fadeTo(mutedRef.current ? 0 : config.volume, config.fadeInSec))
      .catch(() => {
        // Archivo ausente o bloqueado: la experiencia sigue en silencio.
      });
  }, [config, fadeTo]);

  const stop = useCallback(() => {
    const audio = audioRef.current;
    wantsPlay.current = false;
    if (!audio || !config) return;
    fadeTo(0, config.fadeOutSec, () => {
      audio.pause();
      audio.currentTime = 0;
    });
  }, [config, fadeTo]);

  const toggleMute = useCallback(() => {
    if (!config) return;
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    if (wantsPlay.current) fadeTo(next ? 0 : config.volume, MUTE_FADE_SEC);
  }, [config, fadeTo]);

  useEffect(() => {
    const onVisibility = () => {
      const audio = audioRef.current;
      if (!audio) return;
      if (document.hidden) audio.pause();
      else if (wantsPlay.current) audio.play().catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      cancelFade();
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      }
      audioRef.current = null;
      wantsPlay.current = false;
    };
  }, [cancelFade]);

  return { start, stop, toggleMute, started, muted };
}
