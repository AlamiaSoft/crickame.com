/**
 * Domain types for Daily Flip (Memory card matching duel)
 */

export type BoardSize = '3x4' | '4x4' | '4x5' | '5x6' | '6x6';

export interface BoardDimensions {
  cols: number;
  rows: number;
  totalCards: number;
  pairs: number;
}

export interface Card {
  /** Unique index of the card on the board (0..totalCards-1) */
  index: number;
  /** Pair ID (0..pairs-1). Cards with matching pairId are a pair */
  pairId: number;
  /** Emoji or symbol on the front face */
  symbol: string;
}

export interface DailyFlipPuzzle {
  id: string;
  date: string;
  seed: number;
  size: BoardSize;
  cols: number;
  rows: number;
  pairs: number;
  cards: Card[];
}

export interface DailyFlipState {
  /** Number of completed matching turns (moves) */
  moves: number;
  /** Number of successfully matched pairs */
  matchedPairsCount: number;
  /** Set of card indices that have been successfully matched */
  matchedCardIndices: number[];
  /** Currently face-up card indices awaiting evaluation (0, 1, or 2 cards) */
  faceUpCardIndices: number[];
  /** Record of how many times each card index was flipped */
  flipsPerCard: Record<number, number>;
  /** Game completion status */
  isComplete: boolean;
  /** Start time in epoch ms */
  startedAt: number | null;
  /** End time in epoch ms */
  completedAt: number | null;
  /** Duration in ms */
  durationMs: number;
}

export type DailyFlipCommand =
  | { type: 'flip'; cardIndex: number; timestamp?: number }
  | { type: 'clearMismatch' }
  | { type: 'reset' };

export interface DailyFlipScore {
  rawScore: number;
  stars: 1 | 2 | 3;
  moves: number;
  durationSeconds: number;
  pairs: number;
  efficiencyRatio: number;
}
