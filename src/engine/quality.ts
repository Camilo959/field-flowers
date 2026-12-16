import type { QualityTier } from "@/types/journey";

export interface TierSettings {
  /** Multiplicador sobre `chapter.count`. */
  flowerMultiplier: number;
  /** 0 = sin sombras. */
  shadowMapSize: 0 | 1024 | 2048;
  maxPixelRatio: number;
}

/** Valores de docs/PERFORMANCE.md. */
export const TIER_SETTINGS: Record<QualityTier, TierSettings> = {
  high: { flowerMultiplier: 1, shadowMapSize: 2048, maxPixelRatio: 2 },
  medium: { flowerMultiplier: 0.6, shadowMapSize: 1024, maxPixelRatio: 1.5 },
  low: { flowerMultiplier: 0.35, shadowMapSize: 0, maxPixelRatio: 1.5 },
};

export interface DeviceHints {
  coarsePointer: boolean;
  cores: number;
}

/**
 * Tier inicial. Pura: el llamador lee `matchMedia` y `hardwareConcurrency`.
 * La bajada en caliente con `PerformanceMonitor` llega en H4/H9.
 */
export function detectTier({ coarsePointer, cores }: DeviceHints): QualityTier {
  if (!coarsePointer) return cores >= 4 ? "high" : "medium";
  return cores >= 6 ? "medium" : "low";
}
