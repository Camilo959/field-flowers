import type { PointerEvent } from "react";

/** Lo que el guante 3D necesita saber del botón (H6). */
export interface IntroCueChange {
  hover?: boolean;
  focus?: boolean;
  /** −1..1 respecto al centro del botón, +Y arriba. */
  aimX?: number;
  aimY?: number;
}

interface Props {
  title: string;
  visible: boolean;
  /** Hasta que el mundo 3D está listo, el título se ve pero la mano no se puede tocar. */
  ready: boolean;
  onBegin: () => void;
  /** Hover, foco y apuntado: el guante se inclina y saluda. */
  onCue: (change: IntroCueChange) => void;
}

function aim(event: PointerEvent<HTMLButtonElement>): IntroCueChange {
  const box = event.currentTarget.getBoundingClientRect();
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  return {
    aimX: clamp(((event.clientX - box.left) / box.width) * 2 - 1),
    aimY: clamp(1 - ((event.clientY - box.top) / box.height) * 2),
  };
}

/**
 * "¿Me das la mano?". El botón es el área de la mano en pantalla (el guante
 * del 3D queda justo detrás y reacciona a su hover y su foco, H6). Las
 * variables `--c-*` las fija `JourneyApp`.
 *
 * Con el cielo en degradado (H5), detrás del título ya no está el cenit oscuro
 * sino el tramo medio: lleva el mismo scrim difuminado que el mensaje final.
 */
export function Intro({ title, visible, ready, onBegin, onCue }: Props) {
  return (
    <div
      inert={!visible}
      className={`absolute inset-0 transition-opacity duration-[1200ms] ease-out motion-reduce:duration-300 ${
        visible ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      <div className="pointer-events-none absolute inset-x-0 top-[16%] flex justify-center px-6">
        <h1
          className="relative isolate text-center font-display text-[clamp(2.2rem,6vw,3.8rem)] leading-[1.05] tracking-[-0.015em] text-(--c-ink) [text-shadow:0_1px_3px_color-mix(in_srgb,var(--c-text-shade)_80%,transparent),0_2px_24px_color-mix(in_srgb,var(--c-text-shade)_60%,transparent)]"
          style={{ fontWeight: 560, fontVariationSettings: '"SOFT" 60, "WONK" 1' }}
        >
          <span aria-hidden className="absolute -inset-x-10 -inset-y-6 -z-10 rounded-[50%] bg-(--c-scrim) blur-[30px]" />
          {title}
        </h1>
      </div>
      <button
        type="button"
        aria-label={title}
        inert={!ready}
        onClick={onBegin}
        onPointerEnter={(event) => onCue({ hover: true, ...aim(event) })}
        onPointerMove={(event) => onCue(aim(event))}
        onPointerLeave={() => onCue({ hover: false })}
        // Táctil: el primer contacto equivale al hover (STORYBOARD §2).
        onPointerDown={(event) => onCue({ hover: true, ...aim(event) })}
        onFocus={() => onCue({ focus: true })}
        onBlur={() => onCue({ focus: false })}
        // Sin anillo en hover: ahora responde el guante. El de foco se queda (teclado).
        className="absolute left-1/2 top-[59%] size-[min(22svh,44vw)] -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full outline-none transition-shadow duration-500 focus-visible:shadow-[0_0_0_1px_var(--c-ink)]"
      />
    </div>
  );
}
