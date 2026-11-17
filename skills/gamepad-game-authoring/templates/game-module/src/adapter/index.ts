import type {
  GameAdapter,
  GameContext,
  GameManifest,
} from '../contract/gamepad-contract-v1';
import { applyGameCommand } from '../domain/rules';
import { validateGameState } from '../domain/validation';
import { calculateGameScore } from '../domain/scoring';
import type { GameCommand, GameConfig, GameState } from '../domain/types';

const manifest: GameManifest = {
  id: 'replace-with-stable-id',
  slug: 'replace-with-game-slug',
  name: 'Replace with game title',
  description: 'Replace with a concise game description.',
  version: '1.0.0',
  contractVersion: 1,
  status: 'draft',
  mode: 'daily',
  audience: 'general',
  ageBand: 'all',
  category: 'logic',
  difficulty: ['easy'],
  estimatedMinutes: 3,
};

/**
 * This is the platform-facing adapter boundary.
 * Keep game-specific behavior in domain modules; replace the placeholder config
 * and initial-state construction with the actual game's model.
 */
export const gameAdapter: GameAdapter<GameConfig, GameState, GameCommand> = {
  manifest,

  createInitialState(config: GameConfig, context: GameContext): GameState {
    void config;
    void context;
    throw new Error('TODO: create a valid initial state');
  },

  applyCommand(state, command, config) {
    return applyGameCommand(state, command, config);
  },

  validateProgress(state, config) {
    return validateGameState(state, config);
  },

  validateCompletion(state, config) {
    return validateGameState(state, config);
  },

  calculateScore(state, config, context) {
    return calculateGameScore(state, config, context);
  },
};
