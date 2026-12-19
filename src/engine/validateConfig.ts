import { BIRD_TRIANGLE_BUDGET, birdTriangles, FLOCK_MAX_BIRDS, FLOCK_MIN_BIRDS, flocksForTier, MAX_FLOCKS } from "@/engine/birds";
import { isKnownFlower } from "@/engine/flowers/registry";
import type { JourneyConfig } from "@/types/journey";

export class ConfigError extends Error {
  readonly problems: readonly string[];

  constructor(problems: readonly string[]) {
    super(
      `journey.config.ts tiene ${problems.length} problema(s):\n` +
        problems.map((problem) => `  - ${problem}`).join("\n"),
    );
    this.name = "ConfigError";
    this.problems = problems;
  }
}

export function validateConfig(config: JourneyConfig): void {
  const problems: string[] = [];
  const at = (path: string) => `JourneyConfig${path}`;

  if (config.path.controlPoints.length < 2) {
    problems.push(
      `${at(".path.controlPoints")} necesita al menos 2 puntos, tiene ${config.path.controlPoints.length}`,
    );
  }

  for (const [key, seconds] of Object.entries(config.timing)) {
    if (!(seconds > 0)) {
      problems.push(`${at(`.timing.${key}`)} = ${seconds} debe ser > 0`);
    }
  }

  if (config.audio) {
    if (config.audio.sources.length === 0) {
      problems.push(`${at(".audio.sources")} está vacío; usa \`audio: null\` para no tener música`);
    }
    const checkSources = (sources: readonly string[], key: string) =>
      sources.forEach((source, index) => {
        if (!/\.(ogg|m4a|mp3)$/i.test(source)) {
          problems.push(`${at(`.audio.${key}[${index}]`)} = "${source}" debe terminar en .ogg, .m4a o .mp3`);
        }
      });
    checkSources(config.audio.sources, "sources");
    if (config.audio.smell) checkSources(config.audio.smell.sources, "smell.sources");
  }

  config.chapters.forEach((chapter, index) => {
    const path = at(`.chapters[${index}] (id: "${chapter.id}")`);
    const [from, to] = chapter.range;

    if (!(0 <= from && from <= 1)) {
      problems.push(`${path}.range[0] = ${from} está fuera de [0, 1]`);
    }
    if (!(0 <= to && to <= 1)) {
      problems.push(`${path}.range[1] = ${to} está fuera de [0, 1]`);
    }
    if (from >= to) {
      problems.push(`${path}.range = [${from}, ${to}] no está ordenado (min < max)`);
    }
    if (chapter.count <= 0) {
      problems.push(`${path}.count = ${chapter.count} debe ser > 0`);
    }
    if (chapter.spread.min >= chapter.spread.max) {
      problems.push(
        `${path}.spread = [${chapter.spread.min}, ${chapter.spread.max}] no está ordenado (min < max)`,
      );
    }
    if (!isKnownFlower(chapter.flower)) {
      problems.push(
        `${path}.flower = "${chapter.flower}" no existe en engine/flowers/registry`,
      );
    }

    const previous = config.chapters[index - 1];
    if (previous && from < previous.range[1]) {
      problems.push(
        `${path}.range[0] = ${from} se solapa con chapters[${index - 1}] (termina en ${previous.range[1]})`,
      );
    }
  });

  const phrases = config.copy.bouquetPhrases;
  if (phrases.length < 2) {
    problems.push(`${at(".copy.bouquetPhrases")} necesita al menos 2 frases (para no repetir seguidas), tiene ${phrases.length}`);
  }
  const seenPhrases = new Set<string>();
  phrases.forEach((phrase, index) => {
    const path = at(`.copy.bouquetPhrases[${index}]`);
    const text = phrase.text.trim();
    if (!text) problems.push(`${path}.text está vacío`);
    if (!phrase.emoji.trim()) problems.push(`${path}.emoji está vacío`);
    if (text && seenPhrases.has(text)) problems.push(`${path}.text = "${text}" está repetida`);
    seenPhrases.add(text);
  });

  // Pájaros (Pulido 4): bandadas pequeñas y el presupuesto de < 100 triángulos.
  const birds = config.birds;
  if (birds.flocks.length > MAX_FLOCKS) {
    problems.push(`${at(".birds.flocks")} tiene ${birds.flocks.length} bandadas; el máximo es ${MAX_FLOCKS}`);
  }
  birds.flocks.forEach((flock, index) => {
    const path = at(`.birds.flocks[${index}]`);
    if (!(Number.isInteger(flock.count) && flock.count >= FLOCK_MIN_BIRDS && flock.count <= FLOCK_MAX_BIRDS)) {
      problems.push(`${path}.count = ${flock.count} debe ser un entero entre ${FLOCK_MIN_BIRDS} y ${FLOCK_MAX_BIRDS}`);
    }
    if (!(flock.crossSec > 0)) problems.push(`${path}.crossSec = ${flock.crossSec} debe ser > 0`);
    if (flock.azimuthDeg[0] === flock.azimuthDeg[1]) problems.push(`${path}.azimuthDeg no cruza: los dos extremos son iguales`);
    if (!(flock.distance > 0 && flock.distance < 150)) {
      problems.push(`${path}.distance = ${flock.distance} debe quedar entre 0 y 150 m (delante de las montañas)`);
    }
  });
  if (birds.flocks.filter((flock) => flock.finale).length > 1) {
    problems.push(`${at(".birds.flocks")}: como mucho una bandada con \`finale\``);
  }
  for (const tier of ["high", "medium", "low"] as const) {
    const triangles = birdTriangles(flocksForTier(birds, tier));
    if (triangles >= BIRD_TRIANGLE_BUDGET) {
      problems.push(`${at(".birds")} en ${tier}: ${triangles} triángulos; el presupuesto es < ${BIRD_TRIANGLE_BUDGET}`);
    }
  }
  if (!(birds.gapSec >= 0 && birds.firstSec >= 0)) problems.push(`${at(".birds")}: firstSec y gapSec deben ser ≥ 0`);
  if (!(birds.opacity > 0 && birds.opacity <= 1)) problems.push(`${at(".birds.opacity")} = ${birds.opacity} debe estar en (0, 1]`);

  if (problems.length > 0) {
    throw new ConfigError(problems);
  }
}
