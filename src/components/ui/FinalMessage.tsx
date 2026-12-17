interface Props {
  message: string;
  visible: boolean;
}

/** Retraso entre palabras (docs/ART_DIRECTION.md §7). */
const WORD_STAGGER_MS = 90;
/** Deja que el ramo se asiente antes de la primera palabra. */
const START_DELAY_MS = 600;

/**
 * Provisional (H2): overlay sin caja. En H7 el mensaje pasa a vivir en el mundo 3D.
 *
 * Scrim (ART_DIRECTION §3b, H5): `Shade` al 55 % con meseta detrás de todo el
 * texto: una elipse del tamaño del párrafo, difuminada (sin borde visible).
 * `text-shadow` doble de ART_PROPOSAL §3a, también en `Shade`.
 */
export function FinalMessage({ message, visible }: Props) {
  if (!visible) return null;
  const words = message.split(" ");

  return (
    <div className="pointer-events-none absolute inset-x-0 top-[11%] flex justify-center px-6">
      <p
        aria-label={message}
        className="relative isolate max-w-[34ch] text-center font-body text-[clamp(1.15rem,2.6vw,1.65rem)] italic leading-[1.4] text-(--c-ink) [text-shadow:0_1px_3px_color-mix(in_srgb,var(--c-shade)_80%,transparent),0_2px_24px_color-mix(in_srgb,var(--c-shade)_60%,transparent)]"
      >
        <span
          aria-hidden
          className="absolute -inset-x-12 -inset-y-8 -z-10 rounded-[50%] bg-(--c-scrim) blur-[34px]"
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
