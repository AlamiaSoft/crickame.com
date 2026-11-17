import type {
  GameAdapter,
  GameContext,
  GameManifest,
  GameTransition,
  GameValidationResult,
} from '../contract/gamepad-contract-v1';
import { applyGameCommand, createInitialState } from '../domain/rules';
import { calculateGameScore } from '../domain/scoring';
import type {
  NumberStepsCommand,
  NumberStepsConfig,
  NumberStepsState,
} from '../domain/types';
import { validateGameCompletion, validateGameState } from '../domain/validation';

export const manifest: GameManifest = {
  id: 'number-steps',
  slug: 'number-steps',
  name: 'Number Steps',
  description: 'Reach the exact target number from your start number in the fewest addition and subtraction moves.',
  version: '1.0.0',
  contractVersion: 1,
  status: 'draft',
  mode: 'daily',
  audience: 'general',
  ageBand: 'all',
  category: 'logic',
  difficulty: ['easy', 'medium', 'hard'],
  estimatedMinutes: 3,
};

/**
 * Platform-facing GameAdapter Contract v1 implementation.
 */
export const gameAdapter: GameAdapter<
  NumberStepsConfig,
  NumberStepsState,
  NumberStepsCommand
> = {
  manifest,

  createInitialState(
    config: NumberStepsConfig,
    _context: GameContext,
  ): NumberStepsState {
    return createInitialState(config);
  },

  applyCommand(
    state: NumberStepsState,
    command: NumberStepsCommand,
    config: NumberStepsConfig,
    _context: GameContext,
  ): GameTransition<NumberStepsState> {
    return applyGameCommand(state, command, config);
  },

  validateProgress(
    state: NumberStepsState,
    config: NumberStepsConfig,
    _context: GameContext,
  ): GameValidationResult {
    return validateGameState(state, config);
  },

  validateCompletion(
    state: NumberStepsState,
    config: NumberStepsConfig,
    _context: GameContext,
  ): GameValidationResult {
    return validateGameCompletion(state, config);
  },

  calculateScore(
    state: NumberStepsState,
    config: NumberStepsConfig,
    context: GameContext,
  ): number {
    return calculateGameScore(state, config, context);
  },
};
