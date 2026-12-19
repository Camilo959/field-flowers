interface Props {
  visible: boolean;
  durationMs: number;
}

/**
 * Fundido al reiniciar (Pulido 3): al mismo cielo de la intro (`bg-ff-sky`, el de
 * la pantalla de carga), para que «Volver a empezar» se sienta como volver al
 * principio. Tiempos en `JourneyApp` (900 ms; 300 ms con reduced-motion).
 */
export function TransitionVeil({ visible, durationMs }: Props) {
  return (
    <div
      aria-hidden
      className={`absolute inset-0 bg-ff-sky transition-opacity ease-in-out ${
        visible ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
      style={{ transitionDuration: `${durationMs}ms` }}
    />
  );
}
