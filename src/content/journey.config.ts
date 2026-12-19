import type { Atmosphere, JourneyConfig } from "@/types/journey";

/**
 * Paleta y atmósferas derivadas de `docs/references-img/` por colorimetría
 * (k-means k=8, semilla 7) — ver `docs/ART_PROPOSAL.md` y `docs/ART_DIRECTION.md`.
 * 6 colores base + `shadowTint`. Rampa continua, sin saltos entre capítulos:
 * `fogDensity` .016→.030 y `sunIntensity` 2.6→1.35. Pulido 1 (D-082): el cielo
 * sube de un horizonte naranja-dorado a un índigo profundo (refs. 4 y 5), sin
 * colores base nuevos.
 */
export const artAtmospheres: {
  chapter1: Atmosphere;
  chapter2: Atmosphere;
  chapter3: Atmosphere;
  finale: Atmosphere;
} = {
  chapter1: {
    skyTop: "#30509A",
    skyHorizon: "#FDA74A",
    sun: "#FFD45E",
    fog: "#F6C58E",
    fogDensity: 0.016,
    ground: "#7E9648",
    path: "#DDB07D",
    shadowTint: "#4A3552",
    sunIntensity: 2.6,
    ambientIntensity: 0.5,
  },
  chapter2: {
    skyTop: "#2E4B93",
    skyHorizon: "#FB9D47",
    sun: "#FFD05E",
    fog: "#F3BB86",
    fogDensity: 0.018,
    ground: "#819A4C",
    path: "#D6A878",
    shadowTint: "#41314E",
    sunIntensity: 2.4,
    ambientIntensity: 0.55,
  },
  chapter3: {
    skyTop: "#2A4487",
    skyHorizon: "#F58C40",
    sun: "#FFC95C",
    fog: "#ECA87A",
    fogDensity: 0.022,
    ground: "#71813E",
    path: "#C79C6E",
    shadowTint: "#352948",
    sunIntensity: 2.0,
    ambientIntensity: 0.55,
  },
  finale: {
    skyTop: "#24306A",
    skyHorizon: "#EE7A3E",
    sun: "#FFC56A",
    fog: "#D99A7E",
    fogDensity: 0.03,
    ground: "#66763C",
    path: "#B78D66",
    shadowTint: "#2E2447",
    sunIntensity: 1.35,
    ambientIntensity: 0.65,
  },
};

/** Tintes de flor, guante y texto. Derivados de los 6 colores base. */
export const artFlowers = {
  sunflower: "#F2B705",
  sunflowerCenter: "#6B3F10",
  // Margarita blanca (D-038): marfil de la paleta; el centro es el amarillo anterior.
  daisy: "#FFFBF0",
  daisyCenter: "#FFD84A",
  tulip: "#FFBE1E",
  leaf: "#57702E",
  stem: "#4E6A2A",
  glove: "#FFFBF0",
  cuff: "#EDD9B4",
  textOnSky: "#FFFBF0",
  // Pulido 3 (D-092): fondo y halo del texto en el azul noche del cielo (`skyTop` del
  // final, #24306A), no en el berenjena de `shadowTint`, que sigue en las sombras 3D.
  textScrim: "rgba(36,48,106,.65)",
  textShade: artAtmospheres.finale.skyTop,
} as const;

export const journey: JourneyConfig = {
  recipient: { name: "Yuli" },

  // Avance hacia -Z. Longitud aprox. 115 m (≈ 2 m/s durante walkSec).
  path: {
    controlPoints: [
      [0, 0, 0],
      [4, 0, -25],
      [-4, 0, -55],
      [3, 0, -85],
      [0, 0, -115],
    ],
  },

  timing: { handSec: 4.5, walkSec: 54, handoffSec: 10, transitionSec: 3 },

  camera: { fov: 55, eyeHeight: 1.6, bobAmplitude: 0.03, lookAroundDeg: 8 },

  glove: { fingerCount: 3, color: artFlowers.glove, cuffColor: artFlowers.cuff },

  // El archivo lo aporta el autor. Si no existe, la experiencia funciona en silencio.
  // `.m4a` es el respaldo para Safari antiguo, que no reproduce Ogg Vorbis.
  audio: {
    sources: ["/audio/ambient.ogg", "/audio/ambient.m4a"],
    volume: 0.5,
    fadeInSec: 3,
    fadeOutSec: 2,
    // H7: "oler" el ramo. Archivo opcional del autor; sin él, solo polen.
    smell: { sources: ["/audio/smell.ogg", "/audio/smell.m4a"], volume: 0.6 },
  },

  chapters: [
    {
      id: "sunflowers",
      flower: "sunflower",
      range: [0.0, 0.333],
      count: 240,
      spread: { min: 2.2, max: 14 },
      atmosphere: artAtmospheres.chapter1,
      bouquetCount: 5,
      ambient: { pollen: 0.6, wind: 0.5 },
    },
    {
      id: "daisies",
      flower: "daisy",
      range: [0.333, 0.667],
      count: 700,
      spread: { min: 2.2, max: 14 },
      atmosphere: artAtmospheres.chapter2,
      bouquetCount: 9,
      ambient: { pollen: 0.4, wind: 0.7 },
    },
    {
      id: "tulips",
      flower: "tulip",
      range: [0.667, 1.0],
      count: 420,
      spread: { min: 2.2, max: 14 },
      atmosphere: artAtmospheres.chapter3,
      bouquetCount: 7,
      ambient: { pollen: 0.5, wind: 0.4 },
    },
  ],

  finale: {
    atmosphere: artAtmospheres.finale,
  },

  // Pulido 4: siluetas de postal, lejos y de vez en cuando. Cruzan por turnos.
  // Acimut desde el rumbo del camino: positivo = izquierda (donde está el sol).
  birds: {
    flocks: [
      { count: 4, tiers: ["high", "medium", "low"], azimuthDeg: [-55, 45], elevationDeg: 12, distance: 115, crossSec: 42 },
      { count: 7, tiers: ["high"], azimuthDeg: [55, -25], elevationDeg: 16, distance: 100, crossSec: 44 },
      { count: 4, tiers: ["high", "medium"], azimuthDeg: [-36, -16], elevationDeg: 8, distance: 120, crossSec: 36, finale: true },
    ],
    firstSec: 5,
    gapSec: 24,
    wingspan: 2,
    spacing: 2.4,
    flapHz: 3,
    fogInShade: 0.25,
    aerial: 0.16,
    opacity: 0.9,
    reducedMotion: { speed: 0.6, flap: 0.4 },
  },

  copy: {
    introTitle: "¿Me das la mano?",
    loadingLabel: "Cultivando flores…",
    // Elegido por el autor (2026-12-15).
    finalMessage:
      "Para Yuli: que nuestro amor siga floreciendo como un campo de flores, cada año más alegre, más fuerte, lleno de vida y de aprendizajes.",
    restartLabel: "Volver a empezar",
    pauseHintDesktop: "Espacio para pausar",
    pauseHintTouch: "Mantén presionado para pausar",
    muteLabel: "Silenciar",
    unmuteLabel: "Activar sonido",
    bouquetLabel: "Ramo de flores. Mantén presionado para olerlo; arrastra o usa las flechas para girarlo.",
    bouquetHintDesktop: "Mantén presionado para oler · arrastra para girar",
    bouquetHintTouch: "Mantén presionado para oler · desliza para girar",
    // Escritas por el autor (Pulido 2). Una al azar con cada toque corto al ramo.
    bouquetPhrases: [
      { text: "¡Ay Yuli!", emoji: "🥰" },
      { text: "¡Amor!", emoji: "❤️" },
      { text: "¡Eres muy bonita!", emoji: "😍🌻" },
      { text: "¿Cierto que si?", emoji: "🥺💕" },
      { text: "Amor, quiero helado.", emoji: "🍦💗" },
      { text: "Noooooo, amor.", emoji: "😫💞" },
      { text: "¡Amorcito!", emoji: "💖" },
      { text: "Vamos a durar mucho mucho tiempo.", emoji: "💞🫶" },
      { text: "Holaa, preciosaaa.", emoji: "😘" },
      { text: "Te quiero mucho mi amorcito.", emoji: "💘" },
      { text: "Buenas noches mi amor, que descanses.", emoji: "😴💗" },
      { text: "Te mando muchos besos.", emoji: "😘💋" },
      { text: "Noooo, amorcito, no te tocaba.", emoji: "😝💕" },
      { text: "Muchas gracias mi amor.", emoji: "🤗💛" },
    ],
  },
};
