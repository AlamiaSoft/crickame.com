import type {
  GameAdapter,
  GameContext,
  GameManifest,
  GameTransition,
  GameValidationResult,
} from '../../contracts';
import { dailySeed } from '../../prng';
import { generatePuzzle, toPublicChallenge } from './generator';
import { applyGameCommand, createInitialState } from './rules';
import { calculateGameScore, evaluateGameScore } from './scoring';
import type {
  Difficulty,
  NumberStepsCommand,
  NumberStepsConfig,
  NumberStepsScore,
  NumberStepsState,
  PublicChallenge,
} from './types';
import { validateGameCompletion, validateGameState } from './validation';

export const NUMBER_STEPS_MANIFEST: GameManifest = {
  id: 'number-steps',
  slug: 'number-steps',
  name: 'Number Steps',
  description: 'Reach the exact target number from your start number in the fewest addition and subtraction moves.',
  version: '1.0.0',
  contractVersion: 1,
  status: 'active',
  mode: 'daily',
  audience: 'general',
  category: 'logic',
  difficulty: ['easy', 'medium', 'hard'],
  estimatedMinutes: 3,
};

const DAILY_NUMBER_STEPS_CACHE = new Map<string, NumberStepsConfig>();

export function getOrGenerateNumberStepsConfig(date: string, difficulty?: Difficulty): NumberStepsConfig {
  const cacheKey = `${date}:${difficulty ?? 'daily'}`;
  const cached = DAILY_NUMBER_STEPS_CACHE.get(cacheKey);
  if (cached) return cached;

  const dayNum = parseInt(date.replace(/-/g, ''), 10) || 0;
  const difficulties: Difficulty[] = ['easy', 'medium', 'hard'];
  const resolvedDifficulty = difficulty ?? difficulties[dayNum % 3] ?? 'medium';
  const seed = dailySeed('number-steps', `${date}-${resolvedDifficulty}`);

  const puzzle = generatePuzzle({
    seed,
    difficulty: resolvedDifficulty,
    date,
  });

  DAILY_NUMBER_STEPS_CACHE.set(cacheKey, puzzle);
  if (DAILY_NUMBER_STEPS_CACHE.size > 50) {
    DAILY_NUMBER_STEPS_CACHE.delete(DAILY_NUMBER_STEPS_CACHE.keys().next().value!);
  }
  return puzzle;
}

export function createDailyNumberSteps(date: string): PublicChallenge {
  const config = getOrGenerateNumberStepsConfig(date);
  return toPublicChallenge(config);
}

export interface NumberStepsAdapterType
  extends GameAdapter<NumberStepsConfig, NumberStepsState, NumberStepsCommand> {
  evaluateScore: (state: NumberStepsState, config: NumberStepsConfig) => NumberStepsScore;
}

export const NumberStepsAdapter: NumberStepsAdapterType = {
  manifest: NUMBER_STEPS_MANIFEST,

  createInitialState(config: NumberStepsConfig, _context: GameContext): NumberStepsState {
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
    _context: GameContext,
  ): number {
    return calculateGameScore(state, config);
  },

  evaluateScore(
    state: NumberStepsState,
    config: NumberStepsConfig,
  ): NumberStepsScore {
    return evaluateGameScore(state, config);
  },
};
