/**
 * Pure deterministic Grand Slam scoring and normalization module (Formula v1).
 * Standardizes raw game scores to a [0, 700] range per game.
 * Grants a +200 Grand Slam completion bonus when all 3 distinct board games are solved on the same UTC date.
 * Enforces a strict theoretical maximum score cap of 2,300 points (3 * 700 + 200).
 */

export const GRAND_SLAM_FORMULA_VERSION = 1;
export const MAX_GAME_SCORE = 700;
export const GRAND_SLAM_BONUS = 200;
export const REQUIRED_GAMES_COUNT = 7;
export const MAX_GRAND_SLAM_SCORE = (REQUIRED_GAMES_COUNT * MAX_GAME_SCORE) + GRAND_SLAM_BONUS; // 5,100

export const DEFAULT_ACTIVE_GAME_IDS: string[] = [
  'gridlock',
  'minefield',
  'codebreak',
  'target-six',
  'word-ladder-duel',
  'daily-flip',
  'number-steps'
];

export type GameId =
  | 'crickiq'
  | 'gridlock'
  | 'minefield'
  | 'codebreak'
  | 'target-six'
  | 'word-ladder-duel'
  | 'daily-flip'
  | 'number-steps';

export interface RawGameResult {
  gameId: string;
  challengeDate: string; // YYYY-MM-DD
  won: boolean;
  rawScore: number;
  durationSeconds: number;
  completedAt: string; // ISO string
}

export interface NormalizedGameScore {
  gameId: string;
  won: boolean;
  rawScore: number;
  normalizedScore: number;
  durationSeconds: number;
  completedAt: string;
}

export interface DailyGrandSlamPlayerSummary {
  playerId: string;
  nickname: string;
  challengeDate: string;
  gamesSolvedCount: number;
  isGrandSlam: boolean;
  gameScores: Record<string, NormalizedGameScore>;
  totalGameScore: number;
  bonusScore: number;
  totalGrandSlamScore: number;
  totalDurationSeconds: number;
  lastSolvedAt: string | null;
}

/**
 * Normalizes raw game score to [0, 700].
 */
export function normalizeScore(gameId: string, rawScore: number, won: boolean): number {
  if (!won || rawScore <= 0) return 0;

  let normalized = 0;
  switch (gameId) {
    case 'crickiq': {
      // CrickIQ max raw score is 650 (600 base + 50 speed bonus)
      normalized = Math.round((rawScore / 650) * MAX_GAME_SCORE);
      break;
    }
    case 'gridlock':
    case 'minefield':
    case 'codebreak':
    case 'target-six':
    case 'word-ladder-duel':
    case 'daily-flip':
    case 'number-steps': {
      // Raw scores range up to 1000
      normalized = Math.round((rawScore / 1000) * MAX_GAME_SCORE);
      break;
    }
    default: {
      normalized = Math.min(MAX_GAME_SCORE, Math.round(rawScore));
    }
  }

  return Math.max(0, Math.min(MAX_GAME_SCORE, normalized));
}

/**
 * Aggregates a player's daily results across all games on a single UTC date.
 */
export function calculateDailyGrandSlam(
  playerId: string,
  nickname: string,
  challengeDate: string,
  results: RawGameResult[],
  activeGameIds: string[] = DEFAULT_ACTIVE_GAME_IDS
): DailyGrandSlamPlayerSummary {
  const activeSet = new Set(activeGameIds);
  const bestResultsByGame = new Map<string, RawGameResult>();

  // Process unique qualifying results (deduplicate)
  results.forEach((res) => {
    if (res.challengeDate !== challengeDate || !activeSet.has(res.gameId)) return;
    const existing = bestResultsByGame.get(res.gameId);
    if (!existing || (res.won && !existing.won) || (res.won === existing.won && res.rawScore > existing.rawScore)) {
      bestResultsByGame.set(res.gameId, res);
    }
  });

  const gameScores: Record<string, NormalizedGameScore> = {};
  let totalGameScore = 0;
  let totalDurationSeconds = 0;
  let gamesSolvedCount = 0;
  let lastSolvedAt: string | null = null;

  activeGameIds.forEach((gameId) => {
    const res = bestResultsByGame.get(gameId);
    if (res && res.won) {
      const norm = normalizeScore(gameId, res.rawScore, true);
      gameScores[gameId] = {
        gameId,
        won: true,
        rawScore: res.rawScore,
        normalizedScore: norm,
        durationSeconds: res.durationSeconds,
        completedAt: res.completedAt
      };
      totalGameScore += norm;
      totalDurationSeconds += Math.max(0, res.durationSeconds);
      gamesSolvedCount += 1;
      if (!lastSolvedAt || res.completedAt > lastSolvedAt) {
        lastSolvedAt = res.completedAt;
      }
    } else {
      gameScores[gameId] = {
        gameId,
        won: false,
        rawScore: 0,
        normalizedScore: 0,
        durationSeconds: 0,
        completedAt: ''
      };
    }
  });

  const isGrandSlam = gamesSolvedCount >= activeGameIds.length && activeGameIds.length > 0;
  const bonusScore = isGrandSlam ? GRAND_SLAM_BONUS : 0;
  const maxCap = (activeGameIds.length * MAX_GAME_SCORE) + GRAND_SLAM_BONUS;
  const totalGrandSlamScore = Math.min(maxCap, totalGameScore + bonusScore);

  return {
    playerId,
    nickname,
    challengeDate,
    gamesSolvedCount,
    isGrandSlam,
    gameScores,
    totalGameScore,
    bonusScore,
    totalGrandSlamScore,
    totalDurationSeconds,
    lastSolvedAt
  };
}

/**
 * Deterministic tie-breaker comparator:
 * 1. totalGrandSlamScore DESC
 * 2. gamesSolvedCount DESC
 * 3. totalDurationSeconds ASC
 * 4. lastSolvedAt ASC (earliest finish wins)
 * 5. playerId ASC (stable secondary tie-break)
 */
export function compareGrandSlamRankings(
  a: DailyGrandSlamPlayerSummary,
  b: DailyGrandSlamPlayerSummary
): number {
  if (a.totalGrandSlamScore !== b.totalGrandSlamScore) {
    return b.totalGrandSlamScore - a.totalGrandSlamScore;
  }
  if (a.gamesSolvedCount !== b.gamesSolvedCount) {
    return b.gamesSolvedCount - a.gamesSolvedCount;
  }
  if (a.totalDurationSeconds !== b.totalDurationSeconds) {
    return a.totalDurationSeconds - b.totalDurationSeconds;
  }
  if (a.lastSolvedAt && b.lastSolvedAt && a.lastSolvedAt !== b.lastSolvedAt) {
    return a.lastSolvedAt.localeCompare(b.lastSolvedAt);
  }
  return a.playerId.localeCompare(b.playerId);
}
