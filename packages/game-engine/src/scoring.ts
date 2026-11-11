import { BASE_SCORE_BY_ATTEMPT, MAX_ATTEMPTS } from '@crickiq/shared';

/**
 * Calculates game points based on guess economy and completion speed.
 * Maximum score: 650 (Guess 1 under 30 seconds).
 */
export function calculateScore(attemptNumber: number, timeTakenSeconds: number = 0): number {
  if (attemptNumber < 1 || attemptNumber > MAX_ATTEMPTS) {
    return 0;
  }

  const baseScore = BASE_SCORE_BY_ATTEMPT[attemptNumber] ?? 0;
  
  // Speed bonus: up to 50 points if completed within 60 seconds
  let speedBonus = 0;
  if (timeTakenSeconds > 0 && timeTakenSeconds <= 60) {
    speedBonus = Math.max(0, Math.round((60 - timeTakenSeconds) * (50 / 60)));
  }

  return baseScore + speedBonus;
}
