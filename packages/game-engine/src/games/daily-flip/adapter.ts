import type { GameAdapter, GameContext, GameManifest, GameTransition, GameValidationResult } from '../../contracts';
import { generateDailyFlipPuzzle } from './generator';
import { createInitialState, reduce } from './rules';
import { scoreDailyFlipState } from './scoring';
import type { BoardSize, DailyFlipCommand, DailyFlipPuzzle, DailyFlipScore, DailyFlipState } from './types';

export interface DailyFlipConfig {
  date?: string;
  seed?: string | number;
  size?: BoardSize;
}

export const DAILY_FLIP_MANIFEST: GameManifest = {
  id: 'daily-flip',
  slug: 'daily-flip',
  name: 'Daily Flip',
  description: 'Match pairs of emojis on a memory board in the fewest moves.',
  version: '1.0.0',
  contractVersion: 1,
  status: 'active',
  mode: 'daily',
  audience: 'general',
  category: 'puzzle',
  difficulty: ['easy', 'medium', 'hard'],
  estimatedMinutes: 2,
};

const DAILY_FLIP_CACHE = new Map<string, DailyFlipPuzzle>();

export function createDailyFlip(date: string, size: BoardSize = '4x4'): DailyFlipPuzzle {
  const cacheKey = `${date}:${size}`;
  const cached = DAILY_FLIP_CACHE.get(cacheKey);
  if (cached) return cached;

  const puzzle = generateDailyFlipPuzzle({ date, size });
  DAILY_FLIP_CACHE.set(cacheKey, puzzle);
  if (DAILY_FLIP_CACHE.size > 31) {
    DAILY_FLIP_CACHE.delete(DAILY_FLIP_CACHE.keys().next().value!);
  }
  return puzzle;
}

export interface DailyFlipAdapterType extends GameAdapter<DailyFlipConfig, DailyFlipState, DailyFlipCommand> {
  reduce: typeof reduce;
  isComplete: (state: DailyFlipState) => boolean;
  computeScore: (state: DailyFlipState, pairs: number) => DailyFlipScore;
}

export function createDailyFlipAdapter(): DailyFlipAdapterType {
  return {
    manifest: DAILY_FLIP_MANIFEST,
    createInitialState: (_config: DailyFlipConfig, _context?: GameContext): DailyFlipState => {
      return createInitialState();
    },
    applyCommand: (
      state: DailyFlipState,
      command: DailyFlipCommand,
      config: DailyFlipConfig,
      _context?: GameContext,
    ): GameTransition<DailyFlipState> => {
      const puzzle = config.date ? createDailyFlip(config.date, config.size) : generateDailyFlipPuzzle(config);
      const nextState = reduce(state, command, puzzle);
      return {
        accepted: true,
        state: nextState,
        complete: nextState.isComplete,
      };
    },
    validateProgress: (state: DailyFlipState, _config: DailyFlipConfig, _context?: GameContext): GameValidationResult => {
      if (state.moves < 0) {
        return { valid: false, errors: ['Moves cannot be negative'] };
      }
      return { valid: true, errors: [] };
    },
    validateCompletion: (state: DailyFlipState, config?: DailyFlipConfig, _context?: GameContext): GameValidationResult => {
      if (!state.isComplete) {
        return { valid: false, errors: ['Daily Flip board has not reached completed state.'] };
      }
      const puzzle = config ? (config.date ? createDailyFlip(config.date, config.size) : generateDailyFlipPuzzle(config)) : null;
      if (puzzle && state.matchedPairsCount !== puzzle.pairs) {
        return { valid: false, errors: [`Expected ${puzzle.pairs} matched pairs, found ${state.matchedPairsCount}`] };
      }
      return { valid: true, errors: [] };
    },
    calculateScore: (state: DailyFlipState, config: DailyFlipConfig, _context?: GameContext): number => {
      const puzzle = config.date ? createDailyFlip(config.date, config.size) : generateDailyFlipPuzzle(config);
      return scoreDailyFlipState(state, puzzle.pairs).rawScore;
    },
    reduce,
    isComplete: (state: DailyFlipState) => state.isComplete,
    computeScore: scoreDailyFlipState,
  };
}

export const DailyFlipAdapter: DailyFlipAdapterType = createDailyFlipAdapter();
export const dailyFlipAdapter = DailyFlipAdapter;
