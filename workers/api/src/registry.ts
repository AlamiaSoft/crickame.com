import {
  GameRegistry,
  TargetSixAdapter,
  WordLadderAdapter,
  DailyFlipAdapter,
  NumberStepsAdapter,
  MergeRushAdapter,
  CircuitRunAdapter,
  cosmicDashAdapter,
  brickItAdapter,
  floodItAdapter,
  sweepItAdapter,
  galaxyInvadersAdapter,
} from '@crickiq/game-engine';
import { GridLockAdapter } from './games/gridlock';
import { MinefieldAdapter } from './games/minefield';
import { CodeBreakAdapter } from './games/codebreak';

export const gameRegistry = new GameRegistry();
gameRegistry.register(GridLockAdapter);
gameRegistry.register(MinefieldAdapter);
gameRegistry.register(CodeBreakAdapter);
gameRegistry.register(TargetSixAdapter);
gameRegistry.register(WordLadderAdapter);
gameRegistry.register(DailyFlipAdapter);
gameRegistry.register(NumberStepsAdapter);
gameRegistry.register(new MergeRushAdapter());
gameRegistry.register(new CircuitRunAdapter());
gameRegistry.register(cosmicDashAdapter);
gameRegistry.register(brickItAdapter);
gameRegistry.register(floodItAdapter);
gameRegistry.register(sweepItAdapter);
gameRegistry.register(galaxyInvadersAdapter);

/**
 * Dynamically resolves all active daily game IDs registered in the game registry.
 * Eliminates hardcoding across streaks, session hydration, and leaderboards.
 */
export function getPlatformDailyGameIds(): string[] {
  return gameRegistry
    .list()
    .filter((manifest) => manifest.status === 'active' && manifest.mode === 'daily')
    .map((manifest) => manifest.id);
}

/**
 * Dynamically resolves all active daily game slugs registered in the game registry.
 */
export function getPlatformDailyGameSlugs(): string[] {
  return gameRegistry
    .list()
    .filter((manifest) => manifest.status === 'active' && manifest.mode === 'daily')
    .map((manifest) => manifest.slug);
}
