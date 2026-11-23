import type {
  GameAdapter,
  GameContext,
  GameManifest,
  GameTransition,
  GameValidationResult,
} from '../../contracts';
import { dailySeed, hashSeed } from '../../prng';
import { generatePuzzle } from './generator';
import { applyGameCommand, createInitialState, isSolved } from './rules';
import { evaluateMergeRushScore } from './scoring';
import type {
  Difficulty,
  MergeRushCommand,
  MergeRushConfig,
  MergeRushState,
} from './types';

export const MERGE_RUSH_MANIFEST: GameManifest = {
  id: 'merge-rush',
  slug: 'merge-rush',
  name: 'Merge Rush',
  description: 'Drag and merge adjacent matching numbers and wildcards until exactly one final number remains.',
  version: '1.0.0',
  contractVersion: 1,
  status: 'active',
  mode: 'daily',
  audience: 'general',
  category: 'puzzle',
  difficulty: ['easy', 'medium', 'hard'],
  estimatedMinutes: 2,
};

const DAILY_MERGE_RUSH_CACHE = new Map<string, MergeRushConfig>();

export function getOrGenerateMergeRushConfig(date: string, difficulty?: Difficulty): MergeRushConfig {
  const cacheKey = `${date}:${difficulty ?? 'daily'}`;
  const cached = DAILY_MERGE_RUSH_CACHE.get(cacheKey);
  if (cached) return cached;

  const dayNum = parseInt(date.replace(/-/g, ''), 10) || 0;
  const difficulties: Difficulty[] = ['easy', 'medium', 'hard'];
  const resolvedDifficulty = difficulty ?? difficulties[dayNum % 3] ?? 'medium';
  const seedStr = dailySeed('merge-rush', `${date}-${resolvedDifficulty}`);
  const seedNum = hashSeed(seedStr);

  const puzzle = generatePuzzle(resolvedDifficulty, seedNum);

  const config: MergeRushConfig = {
    id: `merge-rush-${date}-${resolvedDifficulty}`,
    game: 'merge-rush',
    level: resolvedDifficulty,
    seed: seedNum,
    rows: puzzle.rows,
    cols: puzzle.cols,
    grid: puzzle.grid,
    solution: puzzle.solution,
    date,
  };

  DAILY_MERGE_RUSH_CACHE.set(cacheKey, config);
  if (DAILY_MERGE_RUSH_CACHE.size > 50) {
    DAILY_MERGE_RUSH_CACHE.delete(DAILY_MERGE_RUSH_CACHE.keys().next().value!);
  }
  return config;
}

export class MergeRushAdapter implements GameAdapter<MergeRushConfig, MergeRushState, MergeRushCommand> {
  readonly manifest: GameManifest = MERGE_RUSH_MANIFEST;

  createInitialState(config: MergeRushConfig, _context: GameContext): MergeRushState {
    return createInitialState(config);
  }

  applyCommand(
    state: MergeRushState,
    command: MergeRushCommand,
    config: MergeRushConfig,
    _context: GameContext,
  ): GameTransition<MergeRushState> {
    const res = applyGameCommand(state, command, config);
    return {
      accepted: res.accepted,
      state: res.state,
      complete: res.complete,
      reason: res.reason,
    };
  }

  validateCompletion(
    state: MergeRushState,
    config: MergeRushConfig,
    _context: GameContext,
  ): GameValidationResult {
    const solved = isSolved(state.grid);
    if (!solved) {
      return { valid: false, errors: ['Board is not in solved state (more than one tile remains)'] };
    }
    if (state.moveCount < config.solution.length) {
      return { valid: false, errors: ['Move count cannot be fewer than optimal splits'] };
    }
    return { valid: true, errors: [] };
  }

  calculateScore(state: MergeRushState, config: MergeRushConfig, _context: GameContext): number {
    return evaluateMergeRushScore(state, config.solution.length, config.level);
  }
}

export const mergeRushAdapter = new MergeRushAdapter();
