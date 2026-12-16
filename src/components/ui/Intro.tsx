interface Props {
  title: string;
  visible: boolean;
  onBegin: () => void;
}

/**
 * "¿Me das la mano?". El botón es el área de la mano en pantalla (la esfera
 * del 3D queda justo detrás). Las variables `--c-*` las fija `JourneyApp`.
 */
export function Intro({ title, visible, onBegin }: Props) {
  return (
    <div
      inert={!visible}
      className={`absolute inset-0 transition-opacity duration-[1200ms] ease-out ${
        visible ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      <h1
        className="pointer-events-none absolute inset-x-0 top-[16%] px-6 text-center font-display text-[clamp(2.2rem,6vw,3.8rem)] leading-[1.05] tracking-[-0.015em] text-(--c-ink) [text-shadow:0_2px_18px_var(--c-shade)]"
        style={{ fontWeight: 560, fontVariationSettings: '"SOFT" 60, "WONK" 1' }}
      >
        {title}
      </h1>
      <button
        type="button"
        aria-label={title}
        onClick={onBegin}
        className="absolute left-1/2 top-[59%] size-[22svh] -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full outline-none transition-shadow duration-500 hover:shadow-[0_0_0_1px_var(--c-ink)] focus-visible:shadow-[0_0_0_1px_var(--c-ink)]"
      />
    </div>
  );
}
