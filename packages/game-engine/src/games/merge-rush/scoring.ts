import type { Difficulty, MergeRushState } from './types';

export interface ScoreParams {
  finalValue: number;
  moveCount: number;
  timeMs: number;
  hintsUsed: number;
  difficulty: Difficulty;
  optimalMoves: number;
}

export function calculateScore(params: ScoreParams): number {
  const { moveCount, timeMs, hintsUsed, difficulty, optimalMoves } = params;

  const basePoints = {
    easy: 500,
    medium: 1000,
    hard: 2000,
  }[difficulty];

  // Move efficiency bonus
  const extraMoves = Math.max(0, moveCount - optimalMoves);
  const movePenalty = extraMoves * 25;

  // Time bonus: up to 300 points if finished under 60s, degrades over 3 minutes
  const seconds = Math.floor(timeMs / 1000);
  const timeBonus = Math.max(0, Math.floor(300 - seconds * 1.5));

  // Hint penalty: 100 points per hint used
  const hintPenalty = hintsUsed * 100;

  const total = Math.max(100, basePoints + timeBonus - movePenalty - hintPenalty);
  return total;
}

export function evaluateMergeRushScore(state: MergeRushState, optimalMoves: number, difficulty: Difficulty): number {
  if (state.status !== 'won') return 0;
  const elapsed = (state.completedAt ?? Date.now()) - (state.startTime ?? Date.now());
  const finalVal = state.grid.find((v) => v > 0) ?? 0;
  return calculateScore({
    finalValue: finalVal,
    moveCount: state.moveCount,
    timeMs: Math.max(1000, elapsed),
    hintsUsed: state.hintsUsed,
    difficulty,
    optimalMoves,
  });
}
