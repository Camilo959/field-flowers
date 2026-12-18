import { Component, type ReactNode } from "react";

interface FallbackProps {
  message: string;
}

/**
 * Sin WebGL (o si el mundo 3D falla): el cielo de la intro y el mensaje final en
 * 2D. El regalo llega igual, sin explicaciones técnicas.
 */
export function WorldFallback({ message }: FallbackProps) {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-linear-to-b from-(--c-sky-top) from-15% to-(--c-sky-horizon) px-8">
      <p className="relative isolate max-w-[34ch] text-center font-message text-[clamp(1.25rem,4.4vw,2.4rem)] italic leading-snug text-(--c-ink) [text-shadow:0_1px_3px_color-mix(in_srgb,var(--c-shade)_80%,transparent)]">
        <span aria-hidden className="absolute -inset-x-10 -inset-y-8 -z-10 rounded-[50%] bg-(--c-scrim) blur-[30px]" />
        {message}
      </p>
    </div>
  );
}

interface BoundaryProps {
  message: string;
  children: ReactNode;
}

interface BoundaryState {
  failed: boolean;
}

/**
 * Error boundary del mundo 3D (H10). React solo los ofrece como clase. Si el
 * `<Canvas>` no puede crear el contexto o algo del 3D lanza, se muestra
 * `WorldFallback` en vez de una pantalla rota.
 */
export class WorldErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false };

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error("field-flowers: el mundo 3D falló", error);
  }

  render() {
    return this.state.failed ? <WorldFallback message={this.props.message} /> : this.props.children;
  }
}
