interface Props {
  label: string;
  visible: boolean;
  onRestart: () => void;
}

/** Píldora de contorno; aparece con fade de 800 ms tras 3 s del ramo (CSS, sin timers). */
export function RestartButton({ label, visible, onRestart }: Props) {
  return (
    <button
      type="button"
      inert={!visible}
      onClick={onRestart}
      className={`absolute bottom-[7%] left-1/2 -translate-x-1/2 cursor-pointer whitespace-nowrap rounded-full border border-(--c-ink)/70 px-5 py-2 font-body text-[0.85rem] uppercase tracking-[0.14em] text-(--c-ink) outline-none [text-shadow:0_1px_10px_var(--c-shade)] transition-[opacity,background-color] duration-[800ms] motion-reduce:duration-200 hover:bg-(--c-ink)/10 focus-visible:bg-(--c-ink)/10 ${
        visible ? "opacity-100 delay-[3000ms]" : "pointer-events-none opacity-0 delay-0"
      }`}
    >
      {label}
    </button>
  );
}
