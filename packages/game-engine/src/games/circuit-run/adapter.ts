import type {
  GameAdapter,
  GameContext,
  GameManifest,
  GameTransition,
  GameValidationResult,
} from '../../contracts';
import { dailySeed, hashSeed } from '../../prng';
import { generateCircuitRunPuzzle } from './generator';
import { applyGameCommand, createInitialState, isSolved } from './rules';
import { evaluateCircuitRunScore } from './scoring';
import type {
  CircuitRunCommand,
  CircuitRunConfig,
  CircuitRunState,
  Difficulty,
} from './types';

export const CIRCUIT_RUN_MANIFEST: GameManifest = {
  id: 'circuit-run',
  slug: 'circuit-run',
  name: 'Circuit Run',
  description:
    'Connect numbered checkpoints in sequential order to complete a continuous power circuit across every cell without crossing barriers.',
  version: '1.0.0',
  contractVersion: 1,
  status: 'active',
  mode: 'daily',
  audience: 'general',
  category: 'puzzle',
  difficulty: ['easy', 'medium', 'hard'],
  estimatedMinutes: 3,
};

const DAILY_CIRCUIT_RUN_CACHE = new Map<string, CircuitRunConfig>();

export function getOrGenerateCircuitRunConfig(
  date: string,
  difficulty?: Difficulty
): CircuitRunConfig {
  const cacheKey = `${date}:${difficulty ?? 'daily'}`;
  const cached = DAILY_CIRCUIT_RUN_CACHE.get(cacheKey);
  if (cached) return cached;

  const dayNum = parseInt(date.replace(/-/g, ''), 10) || 0;
  const difficulties: Difficulty[] = ['easy', 'medium', 'hard'];
  const resolvedDifficulty = difficulty ?? difficulties[dayNum % 3] ?? 'medium';
  const seedStr = dailySeed('circuit-run', `${date}-${resolvedDifficulty}`);
  const seedNum = hashSeed(seedStr);

  const puzzle = generateCircuitRunPuzzle(resolvedDifficulty, seedNum);

  const config: CircuitRunConfig = {
    id: `circuit-run-${date}-${resolvedDifficulty}`,
    game: 'circuit-run',
    level: resolvedDifficulty,
    seed: seedNum,
    rows: puzzle.rows,
    cols: puzzle.cols,
    numbers: puzzle.numbers,
    walls: puzzle.walls,
    solution: puzzle.solution,
    date,
  };

  DAILY_CIRCUIT_RUN_CACHE.set(cacheKey, config);
  return config;
}

export class CircuitRunAdapter
  implements GameAdapter<CircuitRunConfig, CircuitRunState, CircuitRunCommand>
{
  readonly manifest = CIRCUIT_RUN_MANIFEST;

  createInitialState(config: CircuitRunConfig, _context: GameContext): CircuitRunState {
    return createInitialState(config);
  }

  applyCommand(
    state: CircuitRunState,
    command: CircuitRunCommand,
    config: CircuitRunConfig,
    _context: GameContext
  ): GameTransition<CircuitRunState> {
    const nextState = applyGameCommand(state, config, command);
    const solved = isSolved(config, nextState.path);
    return {
      accepted: true,
      state: nextState,
      complete: solved,
      reason: solved ? 'Circuit fully energized' : undefined,
    };
  }

  validateCompletion(
    state: CircuitRunState,
    config: CircuitRunConfig,
    _context: GameContext
  ): GameValidationResult {
    if (!isSolved(config, state.path)) {
      return {
        valid: false,
        errors: ['Circuit does not cover all cells or end at final checkpoint'],
      };
    }
    return { valid: true, errors: [] };
  }

  calculateScore(
    state: CircuitRunState,
    config: CircuitRunConfig,
    _context: GameContext
  ): number {
    return evaluateCircuitRunScore(config.level, 60, state.hintsUsed).score;
  }
}

export const circuitRunAdapter = new CircuitRunAdapter();
