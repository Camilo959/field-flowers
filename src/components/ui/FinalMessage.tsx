interface Props {
  message: string;
  visible: boolean;
}

/** Retraso entre palabras (docs/ART_DIRECTION.md §7). */
const WORD_STAGGER_MS = 90;
/** Deja que el ramo se asiente antes de la primera palabra. */
const START_DELAY_MS = 600;

/**
 * Provisional (H2): overlay sin caja, scrim elíptico difuminado. En H7 el
 * mensaje pasa a vivir en el mundo 3D.
 */
export function FinalMessage({ message, visible }: Props) {
  if (!visible) return null;
  const words = message.split(" ");

  return (
    <div className="pointer-events-none absolute inset-x-0 top-[11%] flex justify-center px-6">
      <p
        aria-label={message}
        className="relative isolate max-w-[34ch] text-center font-body text-[clamp(1.15rem,2.6vw,1.65rem)] italic leading-[1.4] text-(--c-ink) [text-shadow:0_1px_12px_var(--c-shade)]"
      >
        <span
          aria-hidden
          className="absolute -inset-x-20 -inset-y-14 -z-10 [background:radial-gradient(ellipse_closest-side,var(--c-scrim)_0%,transparent_100%)]"
        />
        {words.map((word, i) => (
          <span
            key={i}
            aria-hidden
            className="ff-word"
            style={{ animationDelay: `${START_DELAY_MS + i * WORD_STAGGER_MS}ms` }}
          >
            {word}
            {i < words.length - 1 ? " " : ""}
          </span>
        ))}
      </p>
    </div>
  );
}
