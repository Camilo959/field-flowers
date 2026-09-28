import type { Atmosphere, JourneyConfig } from "@/types/journey";

// PROVISIONAL(art): reemplazar con la paleta derivada de las referencias.
const base: Atmosphere = {
  skyTop: "#5A4A86",
  skyHorizon: "#F7B267",
  sun: "#FFD98A",
  fog: "#F4C7A1",
  fogDensity: 0.018,
  ground: "#8FA35E",
  path: "#E2B98C",
  shadowTint: "#4A3552",
  sunIntensity: 2.4,
  ambientIntensity: 0.55,
};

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

  timing: { walkSec: 54, handoffSec: 10, transitionSec: 3 },

  camera: { fov: 55, eyeHeight: 1.6, bobAmplitude: 0.03, lookAroundDeg: 8 },

  glove: { fingerCount: 3, color: "#FFFFFF", cuffColor: "#F4EFE6" },

  // El archivo lo aporta el autor. Si no existe, la experiencia funciona en silencio.
  audio: { src: "/audio/ambient.mp3", volume: 0.5, fadeInSec: 3, fadeOutSec: 2 },

  chapters: [
    {
      id: "sunflowers",
      flower: "sunflower",
      range: [0.0, 0.333],
      count: 240,
      spread: { min: 2.2, max: 14 },
      atmosphere: base,
      bouquetCount: 5,
      ambient: { pollen: 0.6, wind: 0.5 },
    },
    {
      id: "daisies",
      flower: "daisy",
      range: [0.333, 0.667],
      count: 700,
      spread: { min: 2.2, max: 14 },
      atmosphere: {
        ...base,
        skyHorizon: "#F9B98A",
        fog: "#F6CDB0",
        ground: "#9BB068",
      },
      bouquetCount: 9,
      ambient: { pollen: 0.4, wind: 0.7 },
    },
    {
      id: "tulips",
      flower: "tulip",
      range: [0.667, 1.0],
      count: 420,
      spread: { min: 2.2, max: 14 },
      atmosphere: {
        ...base,
        skyTop: "#4E3F7A",
        skyHorizon: "#F29A5E",
        fog: "#EFB58C",
        ground: "#86995A",
        sunIntensity: 2.1,
      },
      bouquetCount: 7,
      ambient: { pollen: 0.5, wind: 0.4 },
    },
  ],

  finale: {
    atmosphere: {
      skyTop: "#2F2B5C",
      skyHorizon: "#E98F5D",
      sun: "#FFC978",
      fog: "#C99A95",
      fogDensity: 0.03,
      ground: "#6F8555",
      path: "#C9A27E",
      shadowTint: "#2E2447",
      sunIntensity: 1.4,
      ambientIntensity: 0.6,
    },
  },

  copy: {
    introTitle: "¿Me das la mano?",
    // BORRADOR — el autor lo edita. Alternativas:
    //  B: "Para Yuli: que nuestro amor siga floreciendo como un campo de girasoles, cada año más alegre, más fuerte y más lleno de vida."
    //  C: "Yuli, prometo cuidar lo nuestro como se cuidan los girasoles: buscando la luz juntos, año tras año."
    finalMessage:
      "Yuli, que lo nuestro sea como estas flores amarillas: que crezca, que siempre busque la luz y que siga floreciendo año tras año.",
    restartLabel: "Volver a empezar",
    pauseHintDesktop: "Espacio para pausar",
    pauseHintTouch: "Mantén presionado para pausar",
    muteLabel: "Silenciar",
    unmuteLabel: "Activar sonido",
  },
};
