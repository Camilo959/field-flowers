import type { Atmosphere, Chapter, JourneyConfig, JourneyStage } from "@/types/journey";

/** Capítulo activo para un `progress`. Los campos no son estados: se derivan. */
export function chapterIndexAt(chapters: readonly Chapter[], progress: number): number {
  for (let i = chapters.length - 1; i >= 0; i--) {
    if (progress >= chapters[i].range[0]) return i;
  }
  return 0;
}

/** Atmósfera hacia la que interpolar: la del capítulo, o la del final. */
export function targetAtmosphere(
  config: JourneyConfig,
  stage: JourneyStage,
  chapterIndex: number,
): Atmosphere {
  if (stage === "handoff" || stage === "bouquet") return config.finale.atmosphere;
  return config.chapters[chapterIndex]?.atmosphere ?? config.chapters[0].atmosphere;
}
