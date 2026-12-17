import { Vector3 } from "three";

/**
 * Sol del atardecer (D-045): delante a la izquierda del rumbo (−Z) y bajo, en
 * cuadro como en las refs. 4 y 5. Una sola dirección para la luz, el disco del
 * cielo, el resplandor de la niebla y la translucidez de pétalos y hojas.
 */

/** Grados desde −Z (el rumbo del camino) hacia −X (izquierda). */
export const SUN_AZIMUTH_DEG = 32;
/** Altura del disco sobre el horizonte. */
export const SUN_ELEVATION_DEG = 14;

/** Dirección unitaria hacia el sol. `azimuthDeg` desde −Z hacia −X. */
export function sunDirectionAt(azimuthDeg: number, elevationDeg: number, target = new Vector3()): Vector3 {
  const a = (azimuthDeg * Math.PI) / 180;
  const e = (elevationDeg * Math.PI) / 180;
  return target.set(-Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
}

/**
 * Altura de la luz direccional: unos grados por encima del disco, mismo azimut.
 * A 14° el suelo recibe sen 14° ≈ 0.24 de la luz y las sombras de los tallos
 * cruzan el campo como rayas; a 22° recibe un 55 % más y la diferencia con el
 * disco no se percibe (D-045).
 */
export const LIGHT_ELEVATION_DEG = 22;

/** El sol del recorrido (disco y resplandor). Solo lectura: quien lo necesite distinto, que lo copie. */
export const JOURNEY_SUN_DIRECTION: Readonly<Vector3> = sunDirectionAt(SUN_AZIMUTH_DEG, SUN_ELEVATION_DEG);
/** La luz direccional del recorrido (sombras, translucidez). */
export const JOURNEY_LIGHT_DIRECTION: Readonly<Vector3> = sunDirectionAt(SUN_AZIMUTH_DEG, LIGHT_ELEVATION_DEG);
