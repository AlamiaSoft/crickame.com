/**
 * Merge Rush: Pure Domain Types & Cell Helpers
 * Based on mathematical un-merge and reverse-split tree mechanics.
 */

export type Grid = number[];
export type Move = { from: number; to: number };
export type Difficulty = 'easy' | 'medium' | 'hard';

export interface MergeRushPuzzle {
  game: 'merge-rush';
  level: Difficulty;
  seed: number;
  rows: number;
  cols: number;
  grid: Grid;
  solution: Move[];
  targetValue?: number;
}

export interface MergeRushConfig {
  id: string;
  game: 'merge-rush';
  level: Difficulty;
  seed: number;
  rows: number;
  cols: number;
  grid: Grid;
  solution: Move[];
  date?: string;
}

export interface MergeRushState {
  grid: Grid;
  history: Move[];
  states: Grid[];
  status: 'playing' | 'won' | 'stuck';
  moveCount: number;
  hintsUsed: number;
  score: number;
  startTime?: number;
  completedAt?: number;
}

export type MergeRushCommand =
  | { type: 'MOVE'; move: Move }
  | { type: 'UNDO' }
  | { type: 'RESET' }
  | { type: 'HINT' };

export interface Problem {
  kind: 'rule' | 'stuck';
  message: string;
  cells: number[];
}

export interface HintResult {
  rewindTo: number;
  move: Move;
  message?: string;
}

export const DIFFICULTIES: Record<
  Difficulty,
  { label: string; rows: number; cols: number; wild: [number, number]; finals: number[] }
> = {
  easy: { label: 'Easy', rows: 3, cols: 3, wild: [0, 1], finals: [64, 96, 128, 160, 192, 256] },
  medium: { label: 'Medium', rows: 4, cols: 4, wild: [1, 2], finals: [128, 192, 256, 320, 384, 512] },
  hard: { label: 'Hard', rows: 5, cols: 5, wild: [2, 3], finals: [256, 384, 512, 640, 768, 1024] },
};

/* ------------------------------------------------------------------ */
/* Cell helpers                                                        */
/* ------------------------------------------------------------------ */

export const isEmpty = (c: number): boolean => c === 0;
export const isWild = (c: number): boolean => c < 0;
export const isNum = (c: number): boolean => c > 0;

export function wildOf(c: number): { op: '+' | '×'; value: number } {
  const x = -c;
  return x > 100 ? { op: '×', value: x - 100 } : { op: '+', value: x };
}

export const plusWild = (w: number): number => -w;
export const timesWild = (w: number): number => -(100 + w);

export function cellLabel(c: number): string {
  if (c === 0) return '';
  if (c > 0) return String(c);
  const { op, value } = wildOf(c);
  return `${op}${value}`;
}

/** Result of dragging `src` onto `dst`, or null when the merge is illegal. */
export function mergeResult(src: number, dst: number): number | null {
  if (src === 0 || dst === 0) return null;
  const sw = src < 0;
  const dw = dst < 0;
  if (!sw && !dw) return src === dst ? src + dst : null;
  if (sw && dw) return null; // two wildcards never merge
  const wild = wildOf(sw ? src : dst);
  const num = sw ? dst : src;
  return wild.op === '+' ? num + wild.value : num * wild.value;
}

export function areAdjacent(a: number, b: number, cols: number): boolean {
  const ra = Math.floor(a / cols);
  const ca = a % cols;
  const rb = Math.floor(b / cols);
  const cb = b % cols;
  return Math.abs(ra - rb) + Math.abs(ca - cb) === 1;
}

export function canMerge(grid: Grid, from: number, to: number, cols: number): boolean {
  const f = grid[from];
  const t = grid[to];
  if (f === undefined || t === undefined) return false;
  return areAdjacent(from, to, cols) && mergeResult(f, t) !== null;
}
