interface Props {
  message: string;
  visible: boolean;
}

/**
 * El mensaje final se ve escrito en el cielo, en el mundo 3D (H7,
 * `experience/bouquet/SkyMessage`). Este párrafo es su versión para lectores de
 * pantalla: invisible, anunciado con cortesía al llegar el ramo.
 */
export function FinalMessage({ message, visible }: Props) {
  return (
    <p aria-live="polite" className="sr-only">
      {visible ? message : ""}
    </p>
  );
}
