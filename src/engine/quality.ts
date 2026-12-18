import type { QualityTier } from "@/types/journey";

export interface TierSettings {
  /** Multiplicador sobre `chapter.count`. */
  flowerMultiplier: number;
  /** 0 = sin sombras. */
  shadowMapSize: 0 | 1024 | 2048;
  /** Si las flores de campo proyectan sombra. El guante y la flor plantada, siempre que haya sombras (D-077). */
  flowerShadows: boolean;
  maxPixelRatio: number;
  /** Motas de polen (ambiente / halo / ramo). PERFORMANCE: ≤ 400 escritorio, ≤ 150 móvil. */
  pollen: { ambient: number; halo: number; bouquet: number };
}

/** Valores de docs/PERFORMANCE.md. */
export const TIER_SETTINGS: Record<QualityTier, TierSettings> = {
  high: { flowerMultiplier: 1, shadowMapSize: 2048, flowerShadows: true, maxPixelRatio: 2, pollen: { ambient: 260, halo: 36, bouquet: 104 } },
  medium: { flowerMultiplier: 0.5, shadowMapSize: 1024, flowerShadows: false, maxPixelRatio: 1.5, pollen: { ambient: 84, halo: 18, bouquet: 48 } },
  low: { flowerMultiplier: 0.35, shadowMapSize: 0, flowerShadows: false, maxPixelRatio: 1.5, pollen: { ambient: 84, halo: 18, bouquet: 48 } },
};

export interface DeviceHints {
  coarsePointer: boolean;
  cores: number;
}

/**
 * Tier inicial. Pura: el llamador lee `matchMedia` y `hardwareConcurrency`.
 * La bajada en caliente con `PerformanceMonitor` llega en H9.
 */
export function detectTier({ coarsePointer, cores }: DeviceHints): QualityTier {
  if (!coarsePointer) return cores >= 4 ? "high" : "medium";
  return cores >= 6 ? "medium" : "low";
}

const TIERS: readonly QualityTier[] = ["high", "medium", "low"];

/**
 * `?debug&tier=low|medium|high` fuerza el tier para medir (D-043). Sin `debug`
 * no hace nada: el visitante siempre recibe `detectTier`.
 */
export function tierOverride(search: string): QualityTier | null {
  const params = new URLSearchParams(search);
  if (!params.has("debug")) return null;
  const tier = params.get("tier");
  return TIERS.find((candidate) => candidate === tier) ?? null;
}
