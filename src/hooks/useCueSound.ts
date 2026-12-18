import { useCallback, useEffect, useRef } from "react";
import { pickSource } from "./useAmbientAudio";

interface CueSoundConfig {
  sources: string[];
  volume: number;
}

const FADE_IN_SEC = 0.35;
const FADE_OUT_SEC = 0.9;

/**
 * Sonido corto y opcional ligado a un gesto (H7: oler el ramo, P-3). Mismas
 * reglas que la música (regla 11): se crea con el primer gesto, tolera que falte
 * el archivo (`play()` rechazado = silencio), hace fade in/out, respeta el
 * silencio y se pausa con la pestaña oculta. Nada corre al montar: StrictMode
 * no lo duplica.
 */
export function useCueSound(config: CueSoundConfig | null, muted: boolean) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const frame = useRef<number | null>(null);
  const failed = useRef(false);
  const mutedRef = useRef(muted);

  const cancel = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }, []);

  const fade = useCallback(
    (audio: HTMLAudioElement, target: number, seconds: number, onDone?: () => void) => {
      cancel();
      const from = audio.volume;
      const startedAt = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, Math.max(0, (now - startedAt) / (seconds * 1000)));
        audio.volume = Math.min(1, Math.max(0, from + (target - from) * t));
        if (t < 1) frame.current = requestAnimationFrame(step);
        else {
          frame.current = null;
          onDone?.();
        }
      };
      frame.current = requestAnimationFrame(step);
    },
    [cancel],
  );

  const start = useCallback(() => {
    if (!config || failed.current || mutedRef.current) return;
    if (!audioRef.current) {
      const source = pickSource(config.sources);
      if (!source) {
        failed.current = true;
        return;
      }
      const audio = new Audio(source);
      audio.preload = "auto";
      audio.volume = 0;
      // Archivo ausente: no se vuelve a intentar en esta sesión.
      audio.addEventListener("error", () => {
        failed.current = true;
      });
      audioRef.current = audio;
    }
    const audio = audioRef.current;
    if (audio.paused) audio.currentTime = 0;
    audio
      .play()
      .then(() => fade(audio, config.volume, FADE_IN_SEC))
      .catch(() => {
        failed.current = true;
      });
  }, [config, fade]);

  const stop = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || audio.paused) return;
    fade(audio, 0, FADE_OUT_SEC, () => audio.pause());
  }, [fade]);

  useEffect(() => {
    mutedRef.current = muted;
    if (muted) stop();
  }, [muted, stop]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) audioRef.current?.pause();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      cancel();
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      }
      audioRef.current = null;
    };
  }, [cancel]);

  return { start, stop };
}
