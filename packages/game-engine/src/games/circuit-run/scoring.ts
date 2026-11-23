import type { Difficulty } from './types';

export interface ScoreBreakdown {
  score: number;
  stars: 1 | 2 | 3;
  basePoints: number;
  timeBonus: number;
  hintPenalty: number;
}

const BASE_POINTS: Record<Difficulty, number> = {
  easy: 1000,
  medium: 1500,
  hard: 2000,
};

const PAR_SECONDS: Record<Difficulty, number> = {
  easy: 120,
  medium: 180,
  hard: 240,
};

export function evaluateCircuitRunScore(
  level: Difficulty,
  elapsedSeconds: number,
  hintsUsed = 0,
  retracts = 0
): ScoreBreakdown {
  const basePoints = BASE_POINTS[level] ?? 1000;
  const par = PAR_SECONDS[level] ?? 120;

  // Time bonus/penalty: +2 pts per second under par (up to 300), or -2 pts per second over par
  const timeDiff = par - elapsedSeconds;
  const timeBonus = Math.max(-400, Math.min(300, timeDiff * 2));

  const hintPenalty = hintsUsed * 150 + Math.floor(retracts * 5);

  const rawScore = basePoints + timeBonus - hintPenalty;
  const score = Math.max(100, rawScore);

  let stars: 1 | 2 | 3 = 1;
  if (score >= (level === 'easy' ? 950 : level === 'medium' ? 1400 : 1850) && hintsUsed === 0) {
    stars = 3;
  } else if (score >= 600) {
    stars = 2;
  }

  return {
    score,
    stars,
    basePoints,
    timeBonus,
    hintPenalty,
  };
}
