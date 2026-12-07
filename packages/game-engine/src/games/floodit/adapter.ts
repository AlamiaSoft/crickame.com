import type {
  GameAdapter,
  GameContext,
  GameManifest,
  GameTransition,
  GameValidationResult,
} from '../../contracts';
import {
  applyFloodItCommand,
  calculateFloodItScore,
  createInitialFloodItState,
  getOrGenerateDailyFloodItConfig,
} from './rules';
import type { FloodItCommand, FloodItConfig, FloodItState } from './types';

export const FLOODIT_MANIFEST: GameManifest = {
  id: 'floodit',
  slug: 'floodit',
  name: 'FloodIt',
  description: 'Flood the entire grid in a single luminous color within the turn budget. Daily challenges plus unlimited practice boards.',
  version: '1.0.0',
  contractVersion: 1,
  status: 'active',
  mode: 'daily',
  audience: 'general',
  ageBand: 'all',
  category: 'puzzle',
  difficulty: ['easy', 'medium', 'hard'],
  estimatedMinutes: 2,
};

export const floodItAdapter: GameAdapter<FloodItConfig, FloodItState, FloodItCommand> = {
  manifest: FLOODIT_MANIFEST,

  createInitialState(config: FloodItConfig, _context: GameContext): FloodItState {
    const resolved = config ?? getOrGenerateDailyFloodItConfig(new Date().toISOString().slice(0, 10));
    return createInitialFloodItState(resolved);
  },

  applyCommand(
    state: FloodItState,
    command: FloodItCommand,
    config: FloodItConfig,
    _context: GameContext
  ): GameTransition<FloodItState> {
    const res = applyFloodItCommand(state, command, config);
    return {
      accepted: res.accepted,
      state: res.state,
      complete: res.state.status === 'won' || res.state.status === 'lost',
      reason: res.reason,
    };
  },

  validateProgress(state: FloodItState, _config: FloodItConfig, _context: GameContext): GameValidationResult {
    const errors: string[] = [];
    if (state.turnsUsed < 0 || state.turnsUsed > state.maxTurns) {
      errors.push('Turns out of range');
    }
    return { valid: errors.length === 0, errors };
  },

  validateCompletion(state: FloodItState, _config: FloodItConfig, _context: GameContext): GameValidationResult {
    const done = state.status === 'won' || state.status === 'lost';
    return { valid: done, errors: done ? [] : ['FloodIt game is still in progress'] };
  },

  calculateScore(state: FloodItState, _config: FloodItConfig, _context: GameContext): number {
    return calculateFloodItScore(state);
  },
};
