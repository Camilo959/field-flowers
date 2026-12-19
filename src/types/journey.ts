export type Vec3 = [number, number, number];

export type JourneyStage = "intro" | "hand" | "walking" | "handoff" | "bouquet";

/** Para agregar un tipo: ampliar esta unión + receta + registry. */
export type FlowerType = "sunflower" | "daisy" | "tulip";

export type QualityTier = "high" | "medium" | "low";

export interface Atmosphere {
  skyTop: string;
  skyHorizon: string;
  sun: string;
  fog: string;
  fogDensity: number;
  ground: string;
  path: string;
  /** Color de las sombras (NO negro): da el look no genérico. */
  shadowTint: string;
  sunIntensity: number;
  ambientIntensity: number;
}

export interface Chapter {
  id: string;
  flower: FlowerType;
  /** Rango de progreso [0..1] sobre la curva. Ordenados y sin solaparse. */
  range: [number, number];
  /** Cantidad objetivo en calidad alta/escritorio. Se escala por QualityTier. */
  count: number;
  /** Distancia lateral (m) al eje del camino donde se dispersan las flores. */
  spread: { min: number; max: number };
  atmosphere: Atmosphere;
  /** Flores "héroe" de este campo que terminan en el ramo. */
  bouquetCount: number;
  ambient?: { pollen?: number; wind?: number };
  /** Frase opcional en el mundo. Apagada por defecto. */
  caption?: string;
}

/** Frase que aparece al tocar el ramo (Pulido 2). El emoji va aparte: se pinta con la fuente del sistema. */
export interface BouquetPhrase {
  text: string;
  emoji: string;
}

/**
 * Una bandada lejana (Pulido 4). Cruza el cielo de `azimuthDeg[0]` a
 * `azimuthDeg[1]` (grados desde −Z, el rumbo del camino, hacia −X: positivo =
 * izquierda, como el sol), a esa elevación y distancia de la cámara.
 */
export interface BirdFlock {
  /** Pájaros: 3–7. */
  count: number;
  /** En qué tiers vuela. */
  tiers: QualityTier[];
  azimuthDeg: [number, number];
  elevationDeg: number;
  /** Metros a la cámara: delante de las montañas (≥ 150 m) y lejos del campo. */
  distance: number;
  /** Segundos que tarda en cruzar (a velocidad normal). */
  crossSec: number;
  /** La única que sigue volando en la entrega y el ramo. */
  finale?: boolean;
}

export interface BirdsConfig {
  /** Como mucho 3. Cruzan por turnos, en este orden, nunca a la vez. */
  flocks: BirdFlock[];
  /** Cuándo empieza el primer cruce y el hueco entre un cruce y el siguiente (s). */
  firstSec: number;
  gapSec: number;
  /** Envergadura (m) y separación en la formación (m). */
  wingspan: number;
  spacing: number;
  /** Aleteos por segundo durante las ráfagas. */
  flapHz: number;
  /** Silueta: `shadowTint` mezclado con esta fracción de `fog` (cálida, nunca negra). */
  fogInShade: number;
  /** Perspectiva aérea: cuánto se funden con el cielo por metro × `fogDensity`. */
  aerial: number;
  /** Opacidad máxima de la silueta (0–1). */
  opacity: number;
  /** Con `prefers-reduced-motion`: factor de la velocidad de cruce y del aleteo. */
  reducedMotion: { speed: number; flap: number };
}

export interface JourneyConfig {
  recipient: { name: string };
  path: { controlPoints: Vec3[] };
  timing: {
    /** Etapa `hand`: la mano toma la tuya antes de echar a andar. */
    handSec: number;
    walkSec: number;
    handoffSec: number;
    transitionSec: number;
  };
  camera: {
    fov: number;
    eyeHeight: number;
    bobAmplitude: number;
    lookAroundDeg: number;
  };
  glove: { fingerCount: 3 | 4; color: string; cuffColor: string };
  audio: {
    /**
     * Fuentes en orden de preferencia (`.ogg`, `.m4a`, `.mp3`). Se usa la
     * primera que el navegador pueda reproducir; si ninguna existe, silencio.
     */
    sources: string[];
    volume: number;
    fadeInSec: number;
    fadeOutSec: number;
    /**
     * Sonido opcional de "oler" el ramo (H7). Mismas reglas que `sources`: se
     * usa la primera reproducible; si falta el archivo, el ramo huele en silencio.
     */
    smell?: { sources: string[]; volume: number };
  } | null;
  chapters: Chapter[];
  finale: { atmosphere: Atmosphere };
  /** Pájaros lejanos (Pulido 4). Sin colores propios: salen de la atmósfera. */
  birds: BirdsConfig;
  copy: {
    introTitle: string;
    /** Línea de la pantalla de carga (Pulido 3), bajo la flor que se abre. */
    loadingLabel: string;
    finalMessage: string;
    restartLabel: string;
    pauseHintDesktop: string;
    pauseHintTouch: string;
    muteLabel: string;
    unmuteLabel: string;
    /** `aria-label` del ramo (H7): qué es y cómo se toca. */
    bouquetLabel: string;
    /** Pista discreta del ramo; se apaga con la primera interacción. */
    bouquetHintDesktop: string;
    bouquetHintTouch: string;
    /**
     * Frases al tocar el ramo (Pulido 2): una al azar por toque corto, sin
     * repetir hasta que salgan todas y nunca dos iguales seguidas.
     */
    bouquetPhrases: BouquetPhrase[];
  };
}
