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
  difficulty: ['medium'], estimatedMinutes: 3
};

function baseSnake(size: number): number[] {
  const path: number[] = [];
  for (let row = 0; row < size; row += 1) {
    if (row % 2 === 0) for (let col = 0; col < size; col += 1) path.push(row * size + col);
    else for (let col = size - 1; col >= 0; col -= 1) path.push(row * size + col);
  }
  return path;
}
function transformCell(cell: number, size: number, transform: number): number {
  const row = Math.floor(cell / size), col = cell % size;
  if (transform === 1) return col * size + (size - 1 - row);
  if (transform === 2) return (size - 1 - row) * size + (size - 1 - col);
  if (transform === 3) return (size - 1 - col) * size + row;
  return cell;
}

/** Deterministic daily challenge. The construction route is never returned. */
export function createDailyGridLockPuzzle(date: string): GridLockPuzzle {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new Error('Challenge date must be a valid YYYY-MM-DD UTC date.');
  }
  const size = 5;
  const dayNumber = Math.floor((parsed.getTime() - Date.UTC(2020, 0, 1)) / 86400000);
  const transform = ((dayNumber % 4) + 4) % 4;
  const route = baseSnake(size).map((cell) => transformCell(cell, size, transform));
  return {
    id: `gridlock-${date}`, schemaVersion: 1, date, size,
    startCell: route[0]!, endCell: route[route.length - 1]!,
    checkpoints: route.filter((_, index) => index % 4 === 0),
    blockedCells: [], difficulty: 'medium'
  };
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
