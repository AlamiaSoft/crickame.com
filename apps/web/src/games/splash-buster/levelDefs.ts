import {
  BIOME_META,
  OBSTACLE_META,
  TABLE_META,
  TOTAL_SPLASH_STAGES,
  generateSplashStage,
  getSplashStage,
  getUnlockedMaterials,
  getUnlockedObstacles,
  getUnlockedShapes,
  getUnlockedTables,
  getUnlockedThemes,
} from './stageGenerator';
import type { SplashLevelDef } from './types';

export {
  BIOME_META,
  OBSTACLE_META,
  TABLE_META,
  TOTAL_SPLASH_STAGES,
  generateSplashStage,
  getSplashStage,
  getUnlockedMaterials,
  getUnlockedObstacles,
  getUnlockedShapes,
  getUnlockedTables,
  getUnlockedThemes,
};

/**
 * First 30 materialized stages for lightweight previews & backward compatibility.
 * All 12,000 stages are generated deterministically on-demand via `getSplashStage(id)`.
 */
export const SPLASH_LEVELS: SplashLevelDef[] = Array.from({ length: 30 }, (_, i) =>
  generateSplashStage(i + 1)
);
