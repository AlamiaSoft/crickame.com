import type {
  GameAdapter,
  GameContext,
  GameManifest,
  GameTransition,
  GameValidationResult,
} from '../../contracts';
import { DEFAULT_BRICKIT_CONFIG } from './levels';
import { applyBrickItCommand, calculateBrickItScore, createInitialBrickItState } from './rules';
import type { BrickItCommand, BrickItConfig, BrickItState } from './types';

export const BRICKIT_MANIFEST: GameManifest = {
  id: 'brickit',
  slug: 'brickit',
  name: 'BrickIt',
  description: 'Fast-paced 60 FPS neon brick breaker with 5 progressive stages, armored gold bricks, combo streaks, and fluid touch/mouse paddle steering.',
  version: '1.0.0',
  contractVersion: 1,
  status: 'active',
  mode: 'endless',
  audience: 'general',
  ageBand: 'all',
  category: 'arcade',
  difficulty: ['easy', 'medium', 'hard'],
  estimatedMinutes: 3,
};

export const brickItAdapter: GameAdapter<BrickItConfig, BrickItState, BrickItCommand> = {
  manifest: BRICKIT_MANIFEST,

  createInitialState(config: BrickItConfig = DEFAULT_BRICKIT_CONFIG, _context: GameContext): BrickItState {
    return createInitialBrickItState(config, 1);
  },

  applyCommand(
    state: BrickItState,
    command: BrickItCommand,
    config: BrickItConfig = DEFAULT_BRICKIT_CONFIG,
    _context: GameContext
  ): GameTransition<BrickItState> {
    const nextState = applyBrickItCommand(state, command, config);
    return {
      accepted: true,
      state: nextState,
      complete: nextState.phase === 'GAME_OVER' || nextState.phase === 'VICTORY',
      reason:
        nextState.phase === 'VICTORY'
          ? 'All 5 BrickIt stages cleared'
          : nextState.phase === 'GAME_OVER'
            ? 'Out of lives'
            : undefined,
    };
  },

  validateProgress(state: BrickItState, _config: BrickItConfig, _context: GameContext): GameValidationResult {
    const errors: string[] = [];
    if (state.score < 0) errors.push('Score cannot be negative');
    if (state.lives < 0) errors.push('Lives cannot be negative');
    return { valid: errors.length === 0, errors };
  },

  validateCompletion(state: BrickItState, _config: BrickItConfig, _context: GameContext): GameValidationResult {
    const done = state.phase === 'GAME_OVER' || state.phase === 'VICTORY';
    return { valid: done, errors: done ? [] : ['Game still in progress'] };
  },

  calculateScore(state: BrickItState, _config: BrickItConfig, _context: GameContext): number {
    return calculateBrickItScore(state);
  },
};
