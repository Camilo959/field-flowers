interface Props {
  label: string;
  visible: boolean;
}

export function PauseHint({ label, visible }: Props) {
  return (
    <p
      aria-hidden={!visible}
      className={`pointer-events-none absolute inset-x-0 bottom-[6%] text-center font-body text-[0.8rem] uppercase tracking-[0.14em] text-(--c-ink) [text-shadow:0_1px_10px_var(--c-shade)] transition-opacity duration-700 motion-reduce:duration-200 ${
        visible ? "opacity-80" : "opacity-0"
      }`}
    >
      {label}
    </p>
  );
}
