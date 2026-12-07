export type SweepItDifficulty = 'easy' | 'medium' | 'hard';

export interface SweepItConfig {
  id: string;
  difficulty: SweepItDifficulty;
  rows: number;
  cols: number;
  mines: number;
  seed: number;
}

export interface SweepItCell {
  index: number;
  row: number;
  col: number;
  hasMine: boolean;
  adjacentMines: number;
  revealed: boolean;
  flagged: boolean;
  exploded: boolean;
}

export interface SweepItState {
  rows: number;
  cols: number;
  mineCount: number;
  minesPlaced: boolean;
  cells: SweepItCell[];
  revealedCount: number;
  flaggedCount: number;
  safeCellsTotal: number;
  elapsedSeconds: number;
  clicks: number;
  status: 'ready' | 'playing' | 'won' | 'lost';
}

export type SweepItCommand =
  | { type: 'DIG'; index: number }
  | { type: 'FLAG'; index: number }
  | { type: 'CHORD'; index: number }
  | { type: 'RESET' };
