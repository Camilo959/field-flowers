import { useEffect } from "react";

interface Disposable {
  dispose(): void;
}

/**
 * Libera (`dispose`) los recursos cuando la lista cambia y al desmontar (regla 9).
 * `resources` debe ser estable (memoizado): cada referencia nueva libera la anterior.
 *
 * Llámalo **dentro del `<Canvas>`**, en el árbol que dibuja los recursos. El Canvas
 * es otro reconciliador y aplica las props nuevas después que react-dom: si se
 * liberan desde fuera, three dibuja la geometría vieja un frame más, la vuelve a
 * subir a la GPU y ya nadie la libera (medido en H3: +6 geometrías por cambio, D-037).
 */
export function useDisposeOnChange(resources: readonly Disposable[]): void {
  useEffect(() => () => resources.forEach((resource) => resource.dispose()), [resources]);
}
