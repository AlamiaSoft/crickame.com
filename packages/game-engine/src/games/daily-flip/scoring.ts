import { DailyFlipScore, DailyFlipState } from './types';

export const MAX_SCORE = 1000;

/**
 * Standard Daily Flip score calculation:
 * Based on pairs vs total moves (efficiency) and elapsed time scaled by board size.
 * Formula: 1000 * (pairs / moves) / (1 + seconds / (pairs * 6))
 */
export function calculateDailyFlipScore(
  pairs: number,
  durationSeconds: number,
  moves: number,
): number {
  if (pairs <= 0 || moves <= 0) return 0;
  const safeSecs = Math.max(0, durationSeconds);
  const safeMoves = Math.max(pairs, moves);

  const base = 1000 * (pairs / safeMoves);
  const timeFactor = 1 + safeSecs / (pairs * 6);
  const score = Math.round(base / timeFactor);

  return Math.max(0, Math.min(MAX_SCORE, score));
}

export function starsForDailyFlipScore(rawScore: number): 1 | 2 | 3 {
  if (rawScore >= 500) return 3;
  if (rawScore >= 250) return 2;
  return 1;
}

export function scoreDailyFlipState(state: DailyFlipState, pairs: number): DailyFlipScore {
  const durationSeconds = state.durationMs > 0
    ? Math.round(state.durationMs / 1000)
    : state.startedAt && state.completedAt
    ? Math.round((state.completedAt - state.startedAt) / 1000)
    : 0;

  const rawScore = state.isComplete
    ? calculateDailyFlipScore(pairs, durationSeconds, state.moves)
    : 0;

  const efficiencyRatio = pairs > 0 && state.moves > 0
    ? Number((pairs / state.moves).toFixed(3))
    : 0;

  return {
    rawScore,
    stars: starsForDailyFlipScore(rawScore),
    moves: state.moves,
    durationSeconds,
    pairs,
    efficiencyRatio,
  };
}

export function compareDailyFlipResults(
  a: { score: number; moves: number; durationSeconds: number },
  b: { score: number; moves: number; durationSeconds: number },
): number {
  // Higher score wins
  if (a.score !== b.score) return a.score > b.score ? 1 : -1;
  // Fewer moves wins
  if (a.moves !== b.moves) return a.moves < b.moves ? 1 : -1;
  // Lower duration wins
  if (a.durationSeconds !== b.durationSeconds) return a.durationSeconds < b.durationSeconds ? 1 : -1;
  return 0;
}
