import type { CSSProperties } from "react";

interface Props {
  /** El mundo 3D ya montó y precompiló sus programas (H9). */
  ready: boolean;
  /** «Cultivando flores…» (`copy.loadingLabel`). */
  label: string;
}

const PETALS = 12;
/** Retraso entre pétalos al abrirse (ms): se abren en espiral. */
const PETAL_STAGGER_MS = 90;

/**
 * Pantalla de carga (H10, Pulido 3): el mismo cielo de la intro en CSS, con el
 * sol que respira, y un girasol que abre sus pétalos poco a poco mientras llega
 * el chunk del 3D (`next/dynamic` lo monta tras su Suspense) y se precompilan
 * los programas. Sin barra ni porcentaje: se disuelve en cuanto el mundo está
 * listo, ni antes ni después. Con `prefers-reduced-motion` la flor ya está
 * abierta y quieta. Variables `--c-*` de `JourneyApp`.
 */
export function LoadingSky({ ready, label }: Props) {
  return (
    <div
      className={`pointer-events-none absolute inset-0 bg-ff-sky transition-opacity duration-[1400ms] ease-out motion-reduce:duration-300 ${
        ready ? "opacity-0" : "opacity-100"
      }`}
    >
      <div
        aria-hidden
        className="absolute left-[12%] top-[16%] size-[18vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,var(--c-sun)_0%,color-mix(in_srgb,var(--c-sun)_35%,transparent)_30%,transparent_70%)] motion-safe:animate-[ff-breathe_3.2s_ease-in-out_infinite]"
      />
      <div aria-hidden className="absolute inset-x-0 top-[31%] flex flex-col items-center gap-3">
        <svg viewBox="-50 -50 100 128" className="h-[min(15svh,7.5rem)] overflow-visible">
          <path d="M0 14 C 2 40, -2 58, 0 78" fill="none" stroke="var(--c-stem)" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M0 56 C 8 44, 20 42, 26 46 C 18 54, 8 56, 0 56 Z" fill="var(--c-stem)" />
          <g className="motion-safe:animate-[ff-turn_40s_linear_infinite]">
            {Array.from({ length: PETALS }, (_, i) => (
              <g key={i} transform={`rotate(${(360 / PETALS) * i})`}>
                <ellipse
                  cx="0"
                  cy="-24"
                  rx="6.5"
                  ry="15"
                  fill="var(--c-petal)"
                  className="[transform-origin:0_0] motion-safe:animate-[ff-bloom_3.6s_cubic-bezier(0.2,0.7,0.2,1)_both]"
                  style={{ animationDelay: `${i * PETAL_STAGGER_MS}ms` } as CSSProperties}
                />
              </g>
            ))}
            <circle r="12.5" fill="var(--c-seed)" />
          </g>
        </svg>
        <p className="relative isolate font-body text-[clamp(1.05rem,2.4vw,1.35rem)] tracking-[0.04em] text-(--c-ink) [text-shadow:0_0_2px_var(--c-text-shade),0_0_8px_var(--c-text-shade),0_0_18px_var(--c-text-shade)] before:absolute before:-inset-x-[3.4em] before:-inset-y-[2.6em] before:-z-10 before:bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--c-text-shade)_90%,transparent),color-mix(in_srgb,var(--c-text-shade)_66%,transparent)_42%,color-mix(in_srgb,var(--c-text-shade)_22%,transparent)_74%,transparent)] before:blur-[10px] before:content-['']">
          {label}
        </p>
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {ready ? "" : label}
      </p>
    </div>
  );
}
