import { useCallback, useSyncExternalStore } from "react";

/** `matchMedia` reactivo. En el servidor devuelve `false`. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

const subscribeNever = () => () => {};

/** `?debug` en la URL. Desactivado por defecto y en el servidor. */
export function useDebugFlag(): boolean {
  return useSyncExternalStore(
    subscribeNever,
    () => new URLSearchParams(window.location.search).has("debug"),
    () => false,
  );
}
