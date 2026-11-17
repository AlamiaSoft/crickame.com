export type Difficulty = 'easy' | 'medium' | 'hard';
export type Operator = '+' | '-' | '*' | '/';

export interface TargetSixConfig {
  /** Use dailySeed() for daily challenges; any string for friend challenges / random play. */
  seed: string;
  difficulty: Difficulty;
}

export interface SolutionStep { a: number; b: number; op: Operator; result: number }

export interface TargetSixPuzzle {
  id?: string;
  date?: string;
  seed: string;
  requestedDifficulty: Difficulty;
  /** Actual tier, derived from parSteps. May differ from requested if no match was found. */
  difficulty: Difficulty;
  numbers: number[];
  target: number;
  parSteps: number;
  solution: SolutionStep[];
}

export interface Tile { id: number; value: number }
export type TargetSixTile = Tile;

export interface AppliedStep {
  aId: number; bId: number; aValue: number; bValue: number;
  op: Operator; result: number; resultId: number;
}

export interface TargetSixState {
  seed: string;
  difficulty: Difficulty;
  numbers: number[];
  target: number;
  parSteps: number;
  tiles: Tile[];
  nextTileId: number;
  steps: AppliedStep[];
  /** Closest value ever reached (initial numbers included). Undo does not lose it. */
  bestValue: number;
  bestDistance: number;
  status: 'playing' | 'finished';
  finishedBy?: 'exact' | 'submit';
}

export type TargetSixCommand =
  | { type: 'combine'; a: number; b: number; op: Operator }
  | { type: 'undo' }
  | { type: 'reset' }
  | { type: 'submit' };

export interface TargetSixScore {
  score: number;
  maxScore: number;
  exact: boolean;
  distance: number;
  /** Steps in the dependency chain that produced the target (exact only, else 0). */
  chainSteps: number;
  parSteps: number;
  stars: 0 | 1 | 2 | 3;
}
