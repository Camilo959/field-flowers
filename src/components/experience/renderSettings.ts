import { NeutralToneMapping, type ToneMapping } from "three";

/**
 * Tone mapping común del recorrido y del `/lab`: el lab tiene que enseñar las
 * flores como se ven en el campo. Neutral (Khronos PBR Neutral) y no ACES: ACES
 * vira los amarillos saturados hacia naranja y aplana las sombras; Neutral
 * conserva el tono de los tokens de la paleta (A/B en H5, D-049).
 */
export const TONE_MAPPING: ToneMapping = NeutralToneMapping;
