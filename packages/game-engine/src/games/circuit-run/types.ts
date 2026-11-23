/**
 * Circuit Run: Pure Domain Types & Interfaces
 * Hamiltonian circuit path logic puzzle with sequential checkpoints and electrical barriers.
 */

export type Difficulty = 'easy' | 'medium' | 'hard';

export type Wall = [number, number]; // [a, b] where a < b

export interface CircuitRunPuzzle {
  game: 'circuit-run';
  level: Difficulty;
  seed: number;
  rows: number;
  cols: number;
  numbers: number[]; // 0 for empty, 1..K for checkpoints
  walls: Wall[];
  solution: number[]; // Full Hamiltonian path of cell indices
}

export interface CircuitRunConfig {
  id: string;
  game: 'circuit-run';
  level: Difficulty;
  seed: number;
  rows: number;
  cols: number;
  numbers: number[];
  walls: Wall[];
  solution: number[];
  date?: string;
}

export interface CircuitRunState {
  path: number[]; // Sequence of cell indices visited
  history: number[][]; // For multi-step undo
  status: 'playing' | 'won' | 'stuck';
  moveCount: number;
  hintsUsed: number;
  score: number;
  startTime?: number;
  completedAt?: number;
}

export type CircuitRunCommand =
  | { type: 'STEP'; cell: number }
  | { type: 'PATH'; path: number[] }
  | { type: 'CUT'; cell: number }
  | { type: 'UNDO' }
  | { type: 'RESET' }
  | { type: 'HINT' };

export interface Problem {
  kind: 'stuck';
  message: string;
  cells: number[];
}

export interface HintResult {
  rewindTo: number;
  state: number[];
  mark: number[];
  message: string;
}
