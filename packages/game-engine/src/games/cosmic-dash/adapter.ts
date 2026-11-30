import type {
  GameAdapter,
  GameContext,
  GameManifest,
  GameTransition,
  GameValidationResult,
} from '../../contracts';
import {
  DEFAULT_CONFIG,
  applyCommand,
  createInitialState,
} from './rules';
import { calculateScore } from './scoring';
import type {
  CosmicCommand,
  CosmicConfig,
  CosmicState,
} from './types';

export const manifest: GameManifest = {
  id: 'cosmic-dash',
  slug: 'cosmic-dash',
  name: 'Cosmic Dash',
  description: 'Fast-paced 60 FPS retro space dodger with 5 progressive sectors, procedural asteroids, shield bursts, energy crystals, and audio juice.',
  version: '1.0.0',
  contractVersion: 1,
  status: 'active',
  mode: 'endless',
  audience: 'general',
  ageBand: 'all',
  category: 'arcade',
  difficulty: ['easy', 'medium', 'hard'],
  estimatedMinutes: 2,
};

export const cosmicDashAdapter: GameAdapter<CosmicConfig, CosmicState, CosmicCommand> = {
  manifest,

  createInitialState(config: CosmicConfig = DEFAULT_CONFIG, _context: GameContext): CosmicState {
    return createInitialState(config);
  },

  applyCommand(
    state: CosmicState,
    command: CosmicCommand,
    config: CosmicConfig = DEFAULT_CONFIG,
    _context: GameContext
  ): GameTransition<CosmicState> {
    const nextState = applyCommand(state, command, config);
    return {
      accepted: true,
      state: nextState,
      complete: nextState.isGameOver || nextState.isVictory,
      reason: nextState.isGameOver ? 'Ship destroyed' : nextState.isVictory ? 'All 5 sectors cleared' : undefined,
    };
  },

  validateProgress(state: CosmicState, _config: CosmicConfig, _context: GameContext): GameValidationResult {
    const errors: string[] = [];
    if (state.score < 0) errors.push('Negative score');
    if (state.lives < 0) errors.push('Lives cannot be negative');
    return { valid: errors.length === 0, errors };
  },

  validateCompletion(state: CosmicState, _config: CosmicConfig, _context: GameContext): GameValidationResult {
    const isFinished = state.isGameOver || state.isVictory;
    return {
      valid: isFinished,
      errors: isFinished ? [] : ['Mission in progress'],
    };
  },

  calculateScore(state: CosmicState, _config: CosmicConfig, _context: GameContext): number {
    return calculateScore(state);
  },
};
