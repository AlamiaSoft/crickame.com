export const WEEKLY_POINTS_BY_ATTEMPT: Record<number, number> = {
  1: 100,
  2: 90,
  3: 80,
  4: 70,
  5: 60,
  6: 50
};

export interface WeeklyLeaderboardEntry {
  playerId: string;
  nickname: string;
  totalScore: number;
  puzzlesSolved: number;
  totalAttempts: number;
  totalTimeSeconds: number;
  lastSolvedAt: string | null;
  rank?: number;
  percentile?: number;
  isBot?: boolean;
}

/**
 * Calculates weekly competition points for a single puzzle play.
 * Scoring:
 * - 1st attempt: 100
 * - 2nd attempt: 90
 * - 3rd attempt: 80
 * - 4th attempt: 70
 * - 5th attempt: 60
 * - 6th attempt: 50
 * - Unsolved: 0
 */
export function calculateWeeklyPoints(attemptNumber: number, solved: boolean): number {
  if (!solved || attemptNumber < 1 || attemptNumber > 6) {
    return 0;
  }
  return WEEKLY_POINTS_BY_ATTEMPT[attemptNumber] ?? 0;
}

/**
 * Deterministic comparator for weekly competition ranking.
 * Sort order:
 * 1. Total score (descending)
 * 2. Puzzles solved (descending)
 * 3. Total attempts (ascending — fewer attempts is better)
 * 4. Total time seconds (ascending — faster is better)
 * 5. Last solved timestamp (ascending — earlier submission wins)
 */
export function compareWeeklyRanks(
  a: WeeklyLeaderboardEntry,
  b: WeeklyLeaderboardEntry
): number {
  // 1. Total Score (higher is better)
  if (b.totalScore !== a.totalScore) {
    return b.totalScore - a.totalScore;
  }

  // 2. Puzzles Solved (more is better)
  if (b.puzzlesSolved !== a.puzzlesSolved) {
    return b.puzzlesSolved - a.puzzlesSolved;
  }

  // 3. Total Attempts across solved puzzles (fewer is better)
  if (a.totalAttempts !== b.totalAttempts) {
    return a.totalAttempts - b.totalAttempts;
  }

  // 4. Total Time in seconds (faster is better)
  if (a.totalTimeSeconds !== b.totalTimeSeconds) {
    return a.totalTimeSeconds - b.totalTimeSeconds;
  }

  // 5. Earlier last solved timestamp (earlier is better)
  const timeA = a.lastSolvedAt ? new Date(a.lastSolvedAt).getTime() : Infinity;
  const timeB = b.lastSolvedAt ? new Date(b.lastSolvedAt).getTime() : Infinity;
  return timeA - timeB;
}

/**
 * Calculates human-friendly top percentile (e.g. Rank 4 of 100 is top 4%).
 * If rank is 1, returns 1. Always returns integer between 1 and 100.
 */
export function calculatePercentile(rank: number, totalPlayers: number): number {
  if (totalPlayers <= 0 || rank <= 0) return 100;
  if (rank === 1) return 1;
  const pct = Math.ceil((rank / totalPlayers) * 100);
  return Math.min(100, Math.max(1, pct));
}
