interface Props {
  visible: boolean;
  durationMs: number;
}

/** Fundido a color de atardecer para reiniciar sin cortes. */
export function TransitionVeil({ visible, durationMs }: Props) {
  return (
    <div
      aria-hidden
      className={`absolute inset-0 bg-(--c-veil) transition-opacity ease-in-out ${
        visible ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
      style={{ transitionDuration: `${durationMs}ms` }}
    />
  );
}
