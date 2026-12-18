interface Props {
  /** El mundo 3D ya montó y precompiló sus programas (H9). */
  ready: boolean;
}

/**
 * Pantalla de carga (H10): el mismo cielo de la intro en CSS, con el sol que
 * respira, mientras llega el chunk del 3D (`next/dynamic` lo monta tras su
 * Suspense) y se precompilan los programas. Sin spinner: el título de la intro
 * ya está encima y el guante aparece al disolverse. Variables `--c-*` de `JourneyApp`.
 */
export function LoadingSky({ ready }: Props) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-0 bg-linear-to-b from-(--c-sky-top) from-15% to-(--c-sky-horizon) transition-opacity duration-[1400ms] ease-out motion-reduce:duration-300 ${
        ready ? "opacity-0" : "opacity-100"
      }`}
    >
      <div className="absolute left-[12%] top-[16%] size-[18vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,var(--c-sun)_0%,color-mix(in_srgb,var(--c-sun)_35%,transparent)_30%,transparent_70%)] motion-safe:animate-[ff-breathe_3.2s_ease-in-out_infinite]" />
    </div>
  );
}
