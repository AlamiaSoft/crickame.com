import { createRng } from '../shared/prng';
import { findSolution, solveMinSteps } from './solver';
import type { Difficulty, TargetSixConfig, TargetSixPuzzle } from './types';

const LARGE = [25, 50, 75, 100] as const;
const SMALL = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10] as const;
const LARGE_COUNT: Record<Difficulty, [number, number]> = { easy: [2, 3], medium: [1, 2], hard: [0, 1] };
const MIN_TARGET = 101;
const MAX_TARGET = 999;
const STRICT_ATTEMPTS = 40;
const TOTAL_ATTEMPTS = 200;

/** Difficulty is measured, not assumed: it is the minimum number of operations. */
export function tierForSteps(steps: number): Difficulty {
  return steps <= 3 ? 'easy' : steps === 4 ? 'medium' : 'hard';
}

export function generatePuzzle(config: TargetSixConfig): TargetSixPuzzle {
  const { seed, difficulty } = config;
  for (let attempt = 0; attempt < TOTAL_ATTEMPTS; attempt++) {
    const rng = createRng(`${seed}|${difficulty}|${attempt}`);
    const [lo, hi] = LARGE_COUNT[difficulty];
    const largeN = rng.int(lo, hi);
    const numbers = [
      ...rng.shuffle(LARGE).slice(0, largeN),
      ...rng.shuffle(SMALL).slice(0, 6 - largeN),
    ].sort((x, y) => y - x);

    const minSteps = solveMinSteps(numbers);
    const strict = attempt < STRICT_ATTEMPTS;
    const candidates: number[] = [];
    for (const [value, steps] of minSteps) {
      if (value < MIN_TARGET || value > MAX_TARGET) continue;
      if (strict && tierForSteps(steps) !== difficulty) continue;
      candidates.push(value);
    }
    if (candidates.length === 0) continue;
    candidates.sort((x, y) => x - y);

    const target = rng.pick(candidates);
    const solution = findSolution(numbers, target);
    if (!solution) continue; // cannot happen; defensive
    return {
      seed, requestedDifficulty: difficulty, difficulty: tierForSteps(solution.length),
      numbers, target, parSteps: solution.length, solution,
    };
  }
  throw new Error('Target Six: failed to generate a puzzle');
}
