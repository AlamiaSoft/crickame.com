import type {
  GameAdapter,
  GameContext,
  GameManifest,
  GameTransition,
  GameValidationResult,
} from '../../contracts';
import {
  applyGalaxyInvadersCommand,
  calculateGalaxyInvadersScore,
  createInitialGalaxyInvadersState,
} from './rules';
import type {
  GalaxyInvadersCommand,
  GalaxyInvadersConfig,
  GalaxyInvadersState,
} from './types';
import { DEFAULT_GALAXY_INVADERS_CONFIG } from './waves';

export const GALAXY_INVADERS_MANIFEST: GameManifest = {
  id: 'galaxy-invaders',
  slug: 'galaxy-invaders',
  name: 'Galaxy Invaders',
  description:
    'Tactical 60 FPS wave defense against descending alien swarms, adaptive dive-bombers, weapon upgrades, Sector 5 Dreadnought Boss, and Endless Mode.',
  version: '1.0.0',
  contractVersion: 1,
  status: 'active',
  mode: 'endless',
  audience: 'general',
  ageBand: 'all',
  category: 'arcade',
  difficulty: ['easy', 'medium', 'hard'],
  estimatedMinutes: 4,
};

export const galaxyInvadersAdapter: GameAdapter<
  GalaxyInvadersConfig,
  GalaxyInvadersState,
  GalaxyInvadersCommand
> = {
  manifest: GALAXY_INVADERS_MANIFEST,

  createInitialState(
    config: GalaxyInvadersConfig = DEFAULT_GALAXY_INVADERS_CONFIG,
    _context: GameContext
  ): GalaxyInvadersState {
    return createInitialGalaxyInvadersState(config, 1);
  },

  applyCommand(
    state: GalaxyInvadersState,
    command: GalaxyInvadersCommand,
    config: GalaxyInvadersConfig = DEFAULT_GALAXY_INVADERS_CONFIG,
    _context: GameContext
  ): GameTransition<GalaxyInvadersState> {
    const nextState = applyGalaxyInvadersCommand(state, command, config);
    return {
      accepted: true,
      state: nextState,
      complete: nextState.phase === 'GAME_OVER' || nextState.phase === 'VICTORY',
      reason:
        nextState.phase === 'VICTORY'
          ? 'Sector 5 Dreadnought defeated'
          : nextState.phase === 'GAME_OVER'
            ? 'Fleet overwhelmed'
            : undefined,
    };
  },

  validateProgress(
    state: GalaxyInvadersState,
    _config: GalaxyInvadersConfig,
    _context: GameContext
  ): GameValidationResult {
    const errors: string[] = [];
    if (state.score < 0) errors.push('Score cannot be negative');
    if (state.lives < 0) errors.push('Lives cannot be negative');
    if (state.wave < 1) errors.push('Wave must be >= 1');
    return { valid: errors.length === 0, errors };
  },

  validateCompletion(
    state: GalaxyInvadersState,
    _config: GalaxyInvadersConfig,
    _context: GameContext
  ): GameValidationResult {
    const done = state.phase === 'GAME_OVER' || state.phase === 'VICTORY';
    return { valid: done, errors: done ? [] : ['Run still active'] };
  },

  calculateScore(
    state: GalaxyInvadersState,
    _config: GalaxyInvadersConfig,
    _context: GameContext
  ): number {
    return calculateGalaxyInvadersScore(state);
  },
};
