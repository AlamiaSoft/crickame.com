import { Difficulty, NumberStepsConfig, PublicChallenge, StepOperator } from './types';

/** FNV-1a 32-bit hash */
export function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export interface Rng {
  next(): number;
  int(min: number, maxInclusive: number): number;
  pick<T>(items: readonly T[]): T;
}

export function createRng(seed: string): Rng {
  let a = hashSeed(seed);
  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, maxInclusive: number) =>
    min + Math.floor(next() * (maxInclusive - min + 1));
  const pick = <T,>(items: readonly T[]): T => {
    if (items.length === 0) throw new Error('pick() from empty list');
    return items[int(0, items.length - 1)] as T;
  };
  return { next, int, pick };
}

export interface BFSResult {
  reachable: boolean;
  parMoves: number;
  path: Array<{ op: StepOperator; value: number; result: number }>;
}

/**
 * BFS Solver: find the shortest path from start to target using + and - with allowed steps.
 * Invariant: values must never be negative.
 */
export function findShortestPath(
  start: number,
  target: number,
  stepValues: number[],
  maxDepth = 12,
): BFSResult | null {
  if (start === target) {
    return { reachable: true, parMoves: 0, path: [] };
  }

  interface Node {
    val: number;
    path: Array<{ op: StepOperator; value: number; result: number }>;
  }

  const queue: Node[] = [{ val: start, path: [] }];
  const visited = new Set<number>([start]);

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.path.length >= maxDepth) continue;

    for (const step of stepValues) {
      // Branch 1: Addition
      const nextAdd = current.val + step;
      if (nextAdd === target) {
        return {
          reachable: true,
          parMoves: current.path.length + 1,
          path: [...current.path, { op: '+', value: step, result: nextAdd }],
        };
      }
      if (nextAdd <= 999 && !visited.has(nextAdd)) {
        visited.add(nextAdd);
        queue.push({
          val: nextAdd,
          path: [...current.path, { op: '+', value: step, result: nextAdd }],
        });
      }

      // Branch 2: Subtraction (must stay non-negative)
      const nextSub = current.val - step;
      if (nextSub === target) {
        return {
          reachable: true,
          parMoves: current.path.length + 1,
          path: [...current.path, { op: '-', value: step, result: nextSub }],
        };
      }
      if (nextSub >= 0 && !visited.has(nextSub)) {
        visited.add(nextSub);
        queue.push({
          val: nextSub,
          path: [...current.path, { op: '-', value: step, result: nextSub }],
        });
      }
    }
  }

  return null;
}

const DIFFICULTY_SPECS: Record<
  Difficulty,
  {
    stepPools: number[][];
    targetParMin: number;
    targetParMax: number;
    maxExtraMoves: number;
  }
> = {
  easy: {
    stepPools: [
      [2, 5, 10],
      [3, 5, 10],
      [2, 4, 8],
    ],
    targetParMin: 3,
    targetParMax: 4,
    maxExtraMoves: 3,
  },
  medium: {
    stepPools: [
      [3, 7, 11],
      [4, 7, 12],
      [3, 6, 9],
      [5, 8, 13],
    ],
    targetParMin: 4,
    targetParMax: 5,
    maxExtraMoves: 3,
  },
  hard: {
    stepPools: [
      [4, 9, 13, 17],
      [3, 8, 14, 19],
      [5, 11, 17, 23],
    ],
    targetParMin: 6,
    targetParMax: 7,
    maxExtraMoves: 2,
  },
};

export interface GenerateOptions {
  seed: string;
  difficulty?: Difficulty;
  date?: string;
}

export function generatePuzzle(options: GenerateOptions): NumberStepsConfig {
  const difficulty: Difficulty = options.difficulty ?? 'medium';
  const spec = DIFFICULTY_SPECS[difficulty];
  const maxAttempts = 60;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const rng = createRng(`${options.seed}|${difficulty}|${attempt}`);
    const stepValues = rng.pick(spec.stepPools);
    const startNumber = rng.int(10, 50);

    // Generate random candidate path by taking random walk
    const walkLength = rng.int(spec.targetParMin, spec.targetParMax);
    let target = startNumber;
    for (let s = 0; s < walkLength; s++) {
      const step = rng.pick(stepValues);
      const op: StepOperator = target - step >= 0 && rng.next() > 0.4 ? '+' : target - step >= 0 ? '-' : '+';
      target = op === '+' ? target + step : target - step;
    }

    if (target === startNumber || target <= 0 || target > 999) continue;

    // Verify BFS shortest path
    const bfs = findShortestPath(startNumber, target, stepValues);
    if (!bfs || !bfs.reachable) continue;

    // Strict par range verification
    if (bfs.parMoves < spec.targetParMin || bfs.parMoves > spec.targetParMax) continue;

    const maxMoves = bfs.parMoves + spec.maxExtraMoves;

    return {
      id: `number-steps-${options.seed}`,
      seed: options.seed,
      date: options.date,
      difficulty,
      startNumber,
      targetNumber: target,
      stepValues: [...stepValues],
      maxMoves,
      parMoves: bfs.parMoves,
      solution: bfs.path.map((p) => ({ op: p.op, value: p.value })),
    };
  }

  // Guaranteed fallback
  const fallbackSteps = [3, 7, 11];
  return {
    id: `number-steps-fallback`,
    seed: options.seed,
    date: options.date,
    difficulty,
    startNumber: 20,
    targetNumber: 42, // 20 + 11 + 11 = 42
    stepValues: fallbackSteps,
    maxMoves: 5,
    parMoves: 2,
    solution: [
      { op: '+', value: 11 },
      { op: '+', value: 11 },
    ],
  };
}

export function toPublicChallenge(config: NumberStepsConfig): PublicChallenge {
  return {
    id: config.id,
    seed: config.seed,
    date: config.date,
    difficulty: config.difficulty,
    startNumber: config.startNumber,
    targetNumber: config.targetNumber,
    stepValues: [...config.stepValues],
    maxMoves: config.maxMoves,
    parMoves: config.parMoves,
  };
}
