import type {
  GameAdapter,
  GameContext,
  GameManifest,
  GameTransition,
  GameValidationResult,
} from '../../contracts';
import {
  applySweepItCommand,
  calculateSweepItScore,
  createInitialSweepItState,
  getOrGenerateDailySweepItConfig,
} from './rules';
import type { SweepItCommand, SweepItConfig, SweepItState } from './types';

export const SWEEPIT_MANIFEST: GameManifest = {
  id: 'sweepit',
  slug: 'sweepit',
  name: 'SweepIt',
  description: 'Classic tactile minesweeper deduction with safe first-click opening, chord reveals, and Daily + Practice boards.',
  version: '1.0.0',
  contractVersion: 1,
  status: 'active',
  mode: 'daily',
  audience: 'general',
  ageBand: 'all',
  category: 'puzzle',
  difficulty: ['easy', 'medium', 'hard'],
  estimatedMinutes: 3,
};

export const sweepItAdapter: GameAdapter<SweepItConfig, SweepItState, SweepItCommand> = {
  manifest: SWEEPIT_MANIFEST,

  createInitialState(config: SweepItConfig, _context: GameContext): SweepItState {
    const resolved = config ?? getOrGenerateDailySweepItConfig(new Date().toISOString().slice(0, 10));
    return createInitialSweepItState(resolved);
  },

  applyCommand(
    state: SweepItState,
    command: SweepItCommand,
    config: SweepItConfig,
    _context: GameContext
  ): GameTransition<SweepItState> {
    const res = applySweepItCommand(state, command, config);
    return {
      accepted: res.accepted,
      state: res.state,
      complete: res.state.status === 'won' || res.state.status === 'lost',
      reason: res.reason,
    };
  },

  validateProgress(state: SweepItState, _config: SweepItConfig, _context: GameContext): GameValidationResult {
    const errors: string[] = [];
    if (state.revealedCount < 0 || state.revealedCount > state.safeCellsTotal) {
      errors.push('Invalid revealed count');
    }
    return { valid: errors.length === 0, errors };
  },

  validateCompletion(state: SweepItState, _config: SweepItConfig, _context: GameContext): GameValidationResult {
    const done = state.status === 'won' || state.status === 'lost';
    return { valid: done, errors: done ? [] : ['SweepIt game is still in progress'] };
  },

  calculateScore(state: SweepItState, _config: SweepItConfig, _context: GameContext): number {
    return calculateSweepItScore(state);
  },
};
