import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { BOUQUET_INPUT, clampTurn } from "@/engine/bouquet/interaction";

/** Lo que el ramo 3D necesita saber de este botón (H7). */
export interface BouquetCueChange {
  hover?: boolean;
  focus?: boolean;
  x?: number;
  y?: number;
  pokes?: number;
  smelling?: boolean;
  turnYaw?: number;
  turnPitch?: number;
}

interface Props {
  label: string;
  hint: string;
  onCue: (change: BouquetCueChange) => void;
  onSmell: (smelling: boolean) => void;
  /** Toque corto: ni arrastre ni mantener para oler (Pulido 2, frases). */
  onTap: () => void;
}

interface Gesture {
  id: number;
  startX: number;
  startY: number;
  startYaw: number;
  startPitch: number;
  dragging: boolean;
  touch: boolean;
}

const ndc = (event: PointerEvent) => ({
  x: (event.clientX / window.innerWidth) * 2 - 1,
  y: 1 - (event.clientY / window.innerHeight) * 2,
});

/**
 * El ramo como botón (H7), igual que la mano de la intro: el 3D queda detrás y
 * reacciona. Pasar el puntero o tocar mece la flor más cercana; mantener
 * presionado huele; arrastrar gira con límites; un toque corto suelta una
 * frase (`onTap`). Con teclado, igual: Enter o Espacio cortos dan una frase,
 * mantenidos huelen, y las flechas giran. Solo escribe refs (`onCue`): ningún
 * estado de React por frame.
 */
export function BouquetControls({ label, hint, onCue, onSmell, onTap }: Props) {
  const [touched, setTouched] = useState(false);
  const turn = useRef({ yaw: 0, pitch: 0 });
  const pokes = useRef(0);
  const gesture = useRef<Gesture | null>(null);
  const holdTimer = useRef<number | null>(null);
  const smelling = useRef(false);

  const clearHold = () => {
    if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };
  const setSmelling = (next: boolean) => {
    if (smelling.current === next) return;
    smelling.current = next;
    onCue({ smelling: next });
    onSmell(next);
  };
  const setTurn = (yaw: number, pitch: number) => {
    turn.current.yaw = clampTurn(yaw, BOUQUET_INPUT.yawLimit);
    turn.current.pitch = clampTurn(pitch, BOUQUET_INPUT.pitchLimit);
    onCue({ turnYaw: turn.current.yaw, turnPitch: turn.current.pitch });
  };
  const interacted = () => {
    if (!touched) setTouched(true);
  };

  // Al desmontar (reinicio): nada queda oliendo ni con temporizadores vivos.
  useEffect(
    () => () => {
      if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    },
    [],
  );

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startYaw: turn.current.yaw,
      startPitch: turn.current.pitch,
      dragging: false,
      touch: event.pointerType !== "mouse",
    };
    pokes.current++;
    onCue({ hover: true, ...ndc(event), pokes: pokes.current });
    clearHold();
    holdTimer.current = window.setTimeout(() => setSmelling(true), BOUQUET_INPUT.holdToSmellMs);
    interacted();
  };

  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    onCue({ hover: true, ...ndc(event) });
    const g = gesture.current;
    if (!g || g.id !== event.pointerId) return;
    const dx = event.clientX - g.startX;
    const dy = event.clientY - g.startY;
    if (!g.dragging && Math.hypot(dx, dy) > BOUQUET_INPUT.dragThresholdPx) {
      g.dragging = true;
      clearHold();
      setSmelling(false);
    }
    if (g.dragging) {
      setTurn(
        g.startYaw + (dx / window.innerWidth) * BOUQUET_INPUT.dragYawPerWidth,
        g.startPitch + (dy / window.innerHeight) * BOUQUET_INPUT.dragPitchPerHeight,
      );
    }
  };

  const endGesture = (event: PointerEvent<HTMLButtonElement>, cancelled: boolean) => {
    const g = gesture.current;
    if (!g || g.id !== event.pointerId) return;
    gesture.current = null;
    // Toque: soltó antes de que el temporizador empezara a oler y sin arrastrar.
    const tapped = !cancelled && !g.dragging && !smelling.current;
    clearHold();
    setSmelling(false);
    if (g.touch) onCue({ hover: false });
    if (tapped) onTap();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = BOUQUET_INPUT.keyStep;
    switch (event.key) {
      case "Enter":
      case " ":
        event.preventDefault();
        if (!event.repeat) {
          pokes.current++;
          onCue({ pokes: pokes.current });
          // Como con el puntero: mantener huele; soltar antes es un toque.
          clearHold();
          holdTimer.current = window.setTimeout(() => setSmelling(true), BOUQUET_INPUT.holdToSmellMs);
        }
        break;
      case "ArrowLeft":
        event.preventDefault();
        setTurn(turn.current.yaw - step, turn.current.pitch);
        break;
      case "ArrowRight":
        event.preventDefault();
        setTurn(turn.current.yaw + step, turn.current.pitch);
        break;
      case "ArrowUp":
        event.preventDefault();
        setTurn(turn.current.yaw, turn.current.pitch - step / 2);
        break;
      case "ArrowDown":
        event.preventDefault();
        setTurn(turn.current.yaw, turn.current.pitch + step / 2);
        break;
      case "Home":
        event.preventDefault();
        setTurn(0, 0);
        break;
      default:
        return;
    }
    interacted();
  };

  const onKeyUp = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const tapped = holdTimer.current !== null && !smelling.current;
      clearHold();
      setSmelling(false);
      if (tapped) onTap();
    }
  };

  return (
    <>
      <button
        type="button"
        aria-label={label}
        onPointerEnter={(event) => onCue({ hover: true, ...ndc(event) })}
        onPointerMove={onPointerMove}
        onPointerLeave={() => {
          if (!gesture.current) onCue({ hover: false });
        }}
        onPointerDown={onPointerDown}
        onPointerUp={(event) => endGesture(event, false)}
        onPointerCancel={(event) => endGesture(event, true)}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onFocus={() => onCue({ focus: true })}
        onBlur={() => {
          onCue({ focus: false });
          clearHold();
          setSmelling(false);
        }}
        // Mismo trato que la mano de la intro: sin anillo en hover (reacciona el
        // ramo), anillo fino con el foco de teclado.
        className="absolute left-1/2 top-[52%] size-[min(50svh,86vw)] -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none rounded-full outline-none transition-shadow duration-500 focus-visible:shadow-[0_0_0_1px_var(--c-ink)] active:cursor-grabbing motion-reduce:duration-150"
      />
      <p
        aria-hidden
        className={`pointer-events-none absolute inset-x-0 bottom-[2.5%] whitespace-nowrap text-center font-body text-[clamp(0.6rem,2.7vw,0.8rem)] uppercase tracking-[0.14em] portrait:tracking-[0.08em] text-(--c-ink) [text-shadow:0_1px_10px_var(--c-shade)] transition-opacity duration-1000 motion-reduce:duration-200 ${
          touched ? "opacity-0" : "animate-[ff-hint-in_1s_ease-out_1.5s_backwards] opacity-75"
        }`}
      >
        {hint}
      </p>
    </>
  );
}
