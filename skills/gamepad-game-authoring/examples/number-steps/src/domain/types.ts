/**
 * Number Steps - Domain Model
 * 
 * Reach the exact target number from your start number in the fewest addition and subtraction moves.
 */

export type Difficulty = 'easy' | 'medium' | 'hard';
export type StepOperator = '+' | '-';

export interface MoveStep {
  id: number;
  op: StepOperator;
  value: number;
  before: number;
  after: number;
}

export interface NumberStepsConfig {
  id: string;
  seed: string;
  date?: string;
  difficulty: Difficulty;
  startNumber: number;
  targetNumber: number;
  stepValues: number[];
  maxMoves: number;
  parMoves: number;
  /** Server-only solution trace for validation / debugging */
  solution?: Array<{ op: StepOperator; value: number }>;
}

export interface PublicChallenge {
  id: string;
  seed: string;
  date?: string;
  difficulty: Difficulty;
  startNumber: number;
  targetNumber: number;
  stepValues: number[];
  maxMoves: number;
  parMoves: number;
}

export interface NumberStepsState {
  startNumber: number;
  targetNumber: number;
  currentValue: number;
  stepValues: number[];
  maxMoves: number;
  parMoves: number;
  moves: MoveStep[];
  bestDistance: number;
  bestValue: number;
  status: 'playing' | 'finished';
  finishedBy?: 'exact' | 'submit' | 'moves-exhausted';
}

export type NumberStepsCommand =
  | { type: 'step'; op: StepOperator; value: number }
  | { type: 'undo' }
  | { type: 'reset' }
  | { type: 'submit' };

export interface NumberStepsScore {
  rawScore: number;
  stars: 1 | 2 | 3;
  movesUsed: number;
  parMoves: number;
  distance: number;
  reachedExact: boolean;
}
