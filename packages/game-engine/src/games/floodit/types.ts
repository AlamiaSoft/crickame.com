export type FloodItDifficulty = 'easy' | 'standard' | 'hard';

export interface FloodItColor {
  id: number;
  name: string;
  hex: string;
  swatchHex: string;
  emoji: string;
}

export const FLOODIT_COLORS: readonly FloodItColor[] = [
  { id: 0, name: 'Coral', hex: '#EF5350', swatchHex: '#D32F2F', emoji: '🟥' },
  { id: 1, name: 'Emerald', hex: '#66BB6A', swatchHex: '#388E3C', emoji: '🟩' },
  { id: 2, name: 'Indigo', hex: '#5C6BC0', swatchHex: '#3949AB', emoji: '🟪' },
  { id: 3, name: 'Rose', hex: '#EC407A', swatchHex: '#C2185B', emoji: '🩷' },
  { id: 4, name: 'Gold', hex: '#FFCA28', swatchHex: '#F9A825', emoji: '🟨' },
  { id: 5, name: 'Sky', hex: '#29B6F6', swatchHex: '#0288D1', emoji: '🟦' },
];

export interface FloodItConfig {
  id: string;
  difficulty: FloodItDifficulty;
  size: number;
  maxTurns: number;
  colorCount: number;
  seed: number;
  initialBoard: number[]; // length size * size, values 0..colorCount-1
}

export interface FloodItState {
  board: number[];
  size: number;
  maxTurns: number;
  turnsUsed: number;
  capturedCount: number;
  totalCells: number;
  lastCapturedGain: number;
  moveHistory: number[]; // chosen color IDs
  boardHistory: number[][]; // snapshots for Undo
  status: 'playing' | 'won' | 'lost';
}

export type FloodItCommand =
  | { type: 'FLOOD'; color: number }
  | { type: 'UNDO' }
  | { type: 'RESET' };
