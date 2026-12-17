interface Props {
  title: string;
  visible: boolean;
  onBegin: () => void;
}

/**
 * "¿Me das la mano?". El botón es el área de la mano en pantalla (la esfera
 * del 3D queda justo detrás). Las variables `--c-*` las fija `JourneyApp`.
 *
 * Con el cielo en degradado (H5), detrás del título ya no está el cenit oscuro
 * sino el tramo medio: lleva el mismo scrim difuminado que el mensaje final.
 */
export function Intro({ title, visible, onBegin }: Props) {
  return (
    <div
      inert={!visible}
      className={`absolute inset-0 transition-opacity duration-[1200ms] ease-out ${
        visible ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      <div className="pointer-events-none absolute inset-x-0 top-[16%] flex justify-center px-6">
        <h1
          className="relative isolate text-center font-display text-[clamp(2.2rem,6vw,3.8rem)] leading-[1.05] tracking-[-0.015em] text-(--c-ink) [text-shadow:0_1px_3px_color-mix(in_srgb,var(--c-shade)_80%,transparent),0_2px_24px_color-mix(in_srgb,var(--c-shade)_60%,transparent)]"
          style={{ fontWeight: 560, fontVariationSettings: '"SOFT" 60, "WONK" 1' }}
        >
          <span aria-hidden className="absolute -inset-x-10 -inset-y-6 -z-10 rounded-[50%] bg-(--c-scrim) blur-[30px]" />
          {title}
        </h1>
      </div>
      <button
        type="button"
        aria-label={title}
        onClick={onBegin}
        className="absolute left-1/2 top-[59%] size-[22svh] -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full outline-none transition-shadow duration-500 hover:shadow-[0_0_0_1px_var(--c-ink)] focus-visible:shadow-[0_0_0_1px_var(--c-ink)]"
      />
    </div>
  );
}
