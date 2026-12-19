import type { BouquetPhrase } from "@/types/journey";

/** Una frase en pantalla. `leaving`: la reemplazó otra y se está yendo. */
export interface ShownPhrase {
  id: number;
  index: number;
  leaving: boolean;
}

interface Props {
  phrases: readonly BouquetPhrase[];
  shown: readonly ShownPhrase[];
  /** La frase terminó de irse (o de flotar): se retira de la lista. */
  onDone: (id: number) => void;
}

/*
 * Dónde aparece cada frase, anclada al botón del ramo (`top-52%`,
 * `size-[min(50svh,86vw)]`). En apaisado, a los lados de la cúpula, a media
 * altura y alternando: ahí detrás está el campo, no la bruma junto al sol. En vertical el ramo ocupa el ancho: van en la
 * franja libre entre el mensaje del cielo y la cúpula. Nunca sobre el mensaje
 * (arriba) ni sobre «Volver a empezar» y la pista (abajo).
 */
const SLOTS = [
  "landscape:right-[calc(50%+min(50svh,86vw)*0.56)] landscape:top-[calc(52%+min(50svh,86vw)*0.02)] landscape:text-right portrait:-translate-x-[5vw]",
  "landscape:left-[calc(50%+min(50svh,86vw)*0.56)] landscape:top-[calc(52%+min(50svh,86vw)*0.12)] landscape:text-left portrait:translate-x-[5vw]",
] as const;

/**
 * Frases del ramo (Pulido 2), en 2D porque troika no pinta emojis de color.
 * Sin caja: marfil con halo en `textShade` (azul noche) y un scrim elíptico difuminado detrás,
 * como el mensaje. Flotan y se desvanecen en ~2.8 s (con `prefers-reduced-motion`,
 * solo fundido). Como mucho 2 a la vez: la anterior se va en 300 ms.
 */
export function BouquetPhrases({ phrases, shown, onDone }: Props) {
  const latest = shown.findLast((item) => !item.leaving);
  return (
    <>
      <p aria-live="polite" className="sr-only">
        {latest ? phrases[latest.index]?.text : ""}
      </p>
      {shown.map((item) => {
        const phrase = phrases[item.index];
        if (!phrase) return null;
        return (
          <div
            key={item.id}
            aria-hidden
            onTransitionEnd={() => item.leaving && onDone(item.id)}
            className={`pointer-events-none absolute max-w-[min(32vw,26rem)] transition-opacity duration-300 portrait:inset-x-[8vw] portrait:bottom-[65%] portrait:max-w-none portrait:text-center ${
              SLOTS[item.id % SLOTS.length]
            } ${item.leaving ? "opacity-0" : "opacity-100"}`}
          >
            <p
              onAnimationEnd={() => onDone(item.id)}
              className="relative isolate animate-[ff-phrase-float_2.8s_ease-out_forwards] font-body text-[clamp(1.2rem,2.3vw,1.6rem)] font-medium leading-snug text-(--c-ink) [text-shadow:0_0_2px_var(--c-text-shade),0_0_6px_var(--c-text-shade),0_0_12px_var(--c-text-shade),0_0_22px_var(--c-text-shade),0_0_40px_var(--c-text-shade)] before:absolute before:-inset-x-[2.2em] before:-inset-y-[1.6em] before:-z-10 before:bg-[radial-gradient(closest-side,var(--c-scrim),transparent)] before:content-[''] motion-reduce:animate-[ff-phrase-fade_2.8s_ease-out_forwards]"
            >
              {phrase.text}{" "}
              <span className="whitespace-nowrap [text-shadow:none]">{phrase.emoji}</span>
            </p>
          </div>
        );
      })}
    </>
  );
}
