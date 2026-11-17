export type Difficulty = 'easy' | 'medium' | 'hard';

export interface WordLadderConfig {
  seed: string;
  difficulty: Difficulty;
  wordLength: 3 | 4 | 5;
}

export interface WordLadderPuzzle {
  id?: string;
  date?: string;
  seed: string;
  requestedDifficulty: Difficulty;
  /** Actual tier, derived from par. */
  difficulty: Difficulty;
  wordLength: number;
  start: string;
  target: string;
  /** Length of the shortest ladder, in steps (edges). */
  par: number;
  /** One shortest ladder, start..target inclusive. */
  solution: string[];
}

export interface WordLadderState {
  seed: string;
  difficulty: Difficulty;
  wordLength: number;
  start: string;
  target: string;
  par: number;
  /** start .. current word */
  path: string[];
  undos: number;
  status: 'playing' | 'finished';
}

export type WordLadderCommand =
  | { type: 'step'; word: string }
  | { type: 'undo' }
  | { type: 'reset' };

export interface WordLadderScore {
  score: number;
  maxScore: number;
  solved: boolean;
  steps: number;
  par: number;
  extraSteps: number;
  undos: number;
  stars: 0 | 1 | 2 | 3;
}
