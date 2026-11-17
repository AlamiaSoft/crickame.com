import type { GameAdapter, GameContext, GameManifest } from '@crickiq/game-engine';

export interface GridLockPuzzle {
  id: string;
  schemaVersion: number;
  date: string;
  size: number;
  startCell: number;
  endCell: number;
  checkpoints: number[];
  blockedCells: number[];
  difficulty: 'easy' | 'medium' | 'hard';
}
export interface GridLockState { path: number[]; }
export type GridLockCommand = { type: 'append'; cell: number } | { type: 'undo' } | { type: 'reset' };

export const GRIDLOCK_MANIFEST: GameManifest = {
  id: 'gridlock', slug: 'gridlock', name: 'GridLock',
  description: 'Trace one continuous path, connect checkpoints in order and fill the board.',
  version: '1.0.0', contractVersion: 1, status: 'active', mode: 'daily',
  audience: 'general', category: 'logic',
  difficulty: ['easy', 'medium', 'hard'], estimatedMinutes: 3
};

function hashDate(date: string): number {
  let hash = 2166136261;
  for (let index = 0; index < date.length; index += 1) hash = Math.imul(hash ^ date.charCodeAt(index), 16777619) >>> 0;
  return hash || 1;
}

function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 0x100000000; };
}

function neighbors(cell: number, size: number): number[] {
  const row = Math.floor(cell / size), col = cell % size;
  return [row > 0 ? cell - size : -1, col + 1 < size ? cell + 1 : -1,
    row + 1 < size ? cell + size : -1, col > 0 ? cell - 1 : -1].filter((value) => value >= 0);
}

/** Randomized Warnsdorff search creates genuinely different Hamiltonian routes, not rotated copies of one snake. */
function generateHamiltonianRoute(size: number, seed: number): number[] {
  const rng = random(seed);
  const starts = Array.from({ length: size * size }, (_, index) => index);
  for (let i = starts.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [starts[i], starts[j]] = [starts[j]!, starts[i]!];
  }
  let budget = 5000;
  for (const start of starts) {
    const path = [start];
    const visited = new Set(path);
    const search = (cell: number): boolean => {
      if (path.length === size * size) return true;
      if (--budget <= 0) return false;
      const options = neighbors(cell, size).filter((next) => !visited.has(next)).map((next) => ({
        cell: next,
        onward: neighbors(next, size).filter((candidate) => !visited.has(candidate)).length,
        tie: rng()
      })).sort((a, b) => a.onward - b.onward || a.tie - b.tie);
      for (const option of options) {
        visited.add(option.cell); path.push(option.cell);
        if (search(option.cell)) return true;
        path.pop(); visited.delete(option.cell);
      }
      return false;
    };
    if (search(start)) return path;
    if (budget <= 0) break;
  }
  // A guaranteed Hamiltonian fallback. It is still classified by measured route complexity.
  const route: number[] = [];
  for (let row = 0; row < size; row++) {
    const cols = Array.from({ length: size }, (_, col) => col);
    if (row % 2) cols.reverse();
    for (const col of cols) route.push(row * size + col);
  }
  return route;
}

export interface GridLockDifficultyMetrics {
  turns: number;
  decisionPoints: number;
  checkpointSpread: number;
  score: number;
  difficulty: 'easy' | 'medium' | 'hard';
}

/** Estimate human route complexity from turns, local alternatives and checkpoint spacing. */
export function analyzeGridLockDifficulty(route: number[], size: number, checkpointPositions: number[] = []): GridLockDifficultyMetrics {
  let turns = 0, decisionPoints = 0;
  for (let i = 1; i < route.length - 1; i++) {
    const previous = route[i - 1]!, current = route[i]!, next = route[i + 1]!;
    const a = [Math.floor(current / size) - Math.floor(previous / size), current % size - previous % size];
    const b = [Math.floor(next / size) - Math.floor(current / size), next % size - current % size];
    if (a[0] !== b[0] || a[1] !== b[1]) turns++;
    const onward = neighbors(current, size).filter((cell) => !route.slice(0, i + 1).includes(cell)).length;
    if (onward > 1) decisionPoints += onward - 1;
  }
  const gaps = checkpointPositions.slice(1).map((position, index) => position - checkpointPositions[index]!);
  const average = gaps.length ? gaps.reduce((sum, value) => sum + value, 0) / gaps.length : 0;
  const variance = gaps.length ? gaps.reduce((sum, value) => sum + (value - average) ** 2, 0) / gaps.length : 0;
  const checkpointSpread = Math.sqrt(variance);
  const normalizedTurns = turns / Math.max(1, route.length - 2);
  const score = Math.round(normalizedTurns * 45 + decisionPoints / Math.max(1, route.length) * 35 + checkpointSpread / Math.max(1, size) * 20);
  const difficulty = score < 24 ? 'easy' : score < 39 ? 'medium' : 'hard';
  return { turns, decisionPoints, checkpointSpread: Math.round(checkpointSpread * 100) / 100, score, difficulty };
}

export interface GridLockGenerationOptions { size?: number; difficulty?: 'easy' | 'medium' | 'hard'; seed: number; candidateCount?: number; }
export function createGridLockPuzzle(options: GridLockGenerationOptions): GridLockPuzzle {
  const size = options.size ?? 5;
  if (!Number.isInteger(size) || size < 4 || size > 8) throw new Error('Grid size must be an integer from 4 to 8.');
  const target = options.difficulty ?? 'medium';
  const rng = random(options.seed || 1);
  const pool: Array<{ route: number[]; metrics: GridLockDifficultyMetrics; checkpoints: number[] }> = [];
  // Keep every valid candidate in its measured difficulty pool. Easy candidates are first-class puzzles.
  for (let attempt = 0; attempt < (options.candidateCount ?? 8); attempt++) {
    const route = generateHamiltonianRoute(size, (options.seed + attempt * 7919) >>> 0);
    const interiorCount = Math.max(2, Math.min(size + 1, Math.floor(size * 0.65) + Math.floor(rng() * 3)));
    const positions = [0];
    const available = Array.from({ length: route.length - 2 }, (_, index) => index + 1);
    for (let i = available.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [available[i], available[j]] = [available[j]!, available[i]!];
    }
    for (const position of available) {
      if (positions.length >= interiorCount + 1) break;
      if (positions.every((chosen) => Math.abs(chosen - position) >= 2)) positions.push(position);
    }
    positions.push(route.length - 1);
    positions.sort((a, b) => a - b);
    const metrics = analyzeGridLockDifficulty(route, size, positions);
    pool.push({ route, metrics, checkpoints: positions.map((position) => route[position]!) });
  }
  const ranked = [...pool].sort((a, b) => a.metrics.score - b.metrics.score);
  const tierSize = Math.max(1, Math.floor(ranked.length / 4));
  ranked.forEach((candidate, index) => {
    candidate.metrics.difficulty = index < tierSize ? 'easy' : index >= ranked.length - tierSize ? 'hard' : 'medium';
  });
  const matching = pool.filter((candidate) => candidate.metrics.difficulty === target);
  const chosen = (matching.length ? matching : pool).sort((a, b) =>
    Math.abs(a.metrics.score - ({ easy: 15, medium: 31, hard: 48 }[target])) -
    Math.abs(b.metrics.score - ({ easy: 15, medium: 31, hard: 48 }[target]))
  )[0]!;
  const date = 'practice-' + (options.seed >>> 0).toString(36);
  return {
    id: 'gridlock-custom-' + options.seed.toString(36), schemaVersion: 1, date, size,
    startCell: chosen.route[0]!, endCell: chosen.route[chosen.route.length - 1]!,
    checkpoints: chosen.checkpoints, blockedCells: [], difficulty: chosen.metrics.difficulty
  };
}

const DAILY_PUZZLE_CACHE = new Map<string, GridLockPuzzle>();

/** Deterministic daily board; candidate generation and difficulty classification are shared with custom play. */
export function createDailyGridLockPuzzle(date: string): GridLockPuzzle {
  const parsed = new Date(date + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new Error('Challenge date must be a valid YYYY-MM-DD UTC date.');
  }
  const cached = DAILY_PUZZLE_CACHE.get(date);
  if (cached) return cached;
  const seed = hashDate(date);
  const target = (['easy', 'medium', 'hard'] as const)[seed % 3]!;
  const puzzle = createGridLockPuzzle({ size: 5, difficulty: target, seed, candidateCount: 3 });
  const daily = { ...puzzle, id: 'gridlock-' + date, date };
  DAILY_PUZZLE_CACHE.set(date, daily);
  if (DAILY_PUZZLE_CACHE.size > 31) DAILY_PUZZLE_CACHE.delete(DAILY_PUZZLE_CACHE.keys().next().value!);
  return daily;
}

function adjacent(a: number, b: number, size: number): boolean {
  return Math.abs(Math.floor(a / size) - Math.floor(b / size)) + Math.abs((a % size) - (b % size)) === 1;
}

export function validateGridLockPath(puzzle: GridLockPuzzle, path: number[], requireComplete = true): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const totalCells = puzzle.size * puzzle.size;
  const blocked = new Set(puzzle.blockedCells);
  const playableCells = totalCells - blocked.size;
  if (!Array.isArray(path) || path.length > playableCells || (requireComplete && path.length !== playableCells) || (!requireComplete && path.length < 1)) {
    return { valid: false, errors: [requireComplete ? `Path must visit all ${playableCells} playable cells exactly once.` : 'Path must contain at least the starting cell and cannot exceed the board size.'] };
  }
  if (path[0] !== puzzle.startCell) errors.push('Path must begin at checkpoint 1.');
  if (requireComplete && path[path.length - 1] !== puzzle.endCell) errors.push('Path must finish at the final checkpoint.');
  if (!requireComplete && path.includes(puzzle.endCell) && path.length !== playableCells) errors.push('The final checkpoint can only be reached after every playable cell is filled.');
  if (!requireComplete && path.includes(puzzle.endCell) && path[path.length - 1] !== puzzle.endCell) errors.push('The final checkpoint must be the last cell in the path.');
  const seen = new Set<number>();
  for (let index = 0; index < path.length; index += 1) {
    const cell = path[index]!;
    if (!Number.isInteger(cell) || cell < 0 || cell >= totalCells) {
      errors.push(`Cell at position ${index + 1} is outside the board.`);
      continue;
    }
    if (blocked.has(cell)) errors.push(`Cell ${cell} is blocked.`);
    if (seen.has(cell)) errors.push(`Cell ${cell} is visited more than once.`);
    seen.add(cell);
    if (index > 0 && Number.isInteger(path[index - 1]) && !adjacent(path[index - 1]!, cell, puzzle.size)) {
      errors.push(`Move ${index} is not orthogonally adjacent.`);
    }
  }
  let checkpointCursor = 0;
  for (const cell of path) {
    if (cell === puzzle.checkpoints[checkpointCursor]) checkpointCursor += 1;
    else if (puzzle.checkpoints.slice(checkpointCursor + 1).includes(cell)) {
      errors.push('Numbered checkpoints must be visited in ascending order.');
      break;
    }
  }
  if (requireComplete && checkpointCursor !== puzzle.checkpoints.length) errors.push('Not all numbered checkpoints were visited in order.');
  return { valid: errors.length === 0, errors: Array.from(new Set(errors)) };
}

export function validateGridLockProgress(puzzle: GridLockPuzzle, path: number[]): { valid: boolean; errors: string[] } {
  return validateGridLockPath(puzzle, path, false);
}

export function calculateGridLockScore(elapsedSeconds: number): number {
  const seconds = Math.max(0, Math.min(86400, Math.floor(elapsedSeconds)));
  return Math.max(100, 1000 - Math.min(900, seconds * 2));
}

export const GridLockAdapter: GameAdapter<GridLockPuzzle, GridLockState, GridLockCommand> = {
  manifest: GRIDLOCK_MANIFEST,
  createInitialState: (puzzle) => ({ path: [puzzle.startCell] }),
  applyCommand: (state, command, puzzle) => {
    if (command.type === 'reset') return { accepted: true, state: { path: [puzzle.startCell] }, complete: false };
    if (command.type === 'undo') return { accepted: true, state: { path: state.path.length > 1 ? state.path.slice(0, -1) : state.path }, complete: false };
    const cell = command.cell;
    const last = state.path[state.path.length - 1]!;
    if (!Number.isInteger(cell) || cell < 0 || cell >= puzzle.size * puzzle.size || puzzle.blockedCells.includes(cell)) {
      return { accepted: false, state, complete: false, reason: 'Cell is outside the playable board.' };
    }
    if (state.path.includes(cell)) return { accepted: false, state, complete: false, reason: 'A cell cannot be visited twice.' };
    if (!adjacent(last, cell, puzzle.size)) return { accepted: false, state, complete: false, reason: 'Move to an adjacent cell.' };
    const checkpointIndex = puzzle.checkpoints.indexOf(cell);
    const visitedCheckpoints = state.path.filter((visited) => puzzle.checkpoints.includes(visited)).length;
    if (checkpointIndex >= 0 && checkpointIndex !== visitedCheckpoints) {
      return { accepted: false, state, complete: false, reason: 'Visit numbered checkpoints in order.' };
    }
    const nextState = { path: [...state.path, cell] };
    return { accepted: true, state: nextState, complete: nextState.path.length === puzzle.size * puzzle.size && cell === puzzle.endCell };
  },
  validateProgress: (state, puzzle) => validateGridLockProgress(puzzle, state.path),
  validateCompletion: (state, puzzle) => validateGridLockPath(puzzle, state.path),
  calculateScore: (_state, _puzzle, context: GameContext) => {
    const start = Date.parse(context.startedAt || context.now);
    const end = Date.parse(context.now);
    return calculateGridLockScore(Number.isFinite(start) && Number.isFinite(end) ? (end - start) / 1000 : 0);
  }
};
