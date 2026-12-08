/**
 * Pure deterministic Daily Grand Slam scoring and aggregation module (SOT v2).
 *
 * Delegates all score normalization & 5-star ratings to `scoring-sot.ts`:
 * - Every qualifying daily puzzle score is normalized directly to [0, 1000] (no hidden 0–700 conversion).
 * - Grants a +200 Grand Slam sweep bonus when 3+ distinct daily puzzles are solved on the same UTC date.
 */

import {
  PLATFORM_SCORING_CONFIG,
  calculatePlatformStars,
  normalizePuzzleScoreTo1000,
  type StarRating,
} from './scoring-sot';

export const GRAND_SLAM_FORMULA_VERSION = 2;
export const MAX_GAME_SCORE = PLATFORM_SCORING_CONFIG.PUZZLE_MAX_SCORE; // 1,000
export const GRAND_SLAM_BONUS = PLATFORM_SCORING_CONFIG.GRAND_SLAM_SWEEP_BONUS; // 200
export const GRAND_SLAM_SWEEP_MIN_GAMES = PLATFORM_SCORING_CONFIG.GRAND_SLAM_SWEEP_MIN_GAMES; // 3
export const REQUIRED_GAMES_COUNT = 7;
export const MAX_GRAND_SLAM_SCORE = REQUIRED_GAMES_COUNT * MAX_GAME_SCORE + GRAND_SLAM_BONUS; // 7,200

export const DEFAULT_ACTIVE_GAME_IDS: string[] = [
  'gridlock',
  'minefield',
  'codebreak',
  'target-six',
  'word-ladder-duel',
  'daily-flip',
  'number-steps',
  'floodit',
  'sweepit',
  'merge-rush',
  'circuit-run',
];

export type GameId =
  | 'crickiq'
  | 'gridlock'
  | 'minefield'
  | 'codebreak'
  | 'target-six'
  | 'word-ladder-duel'
  | 'daily-flip'
  | 'number-steps'
  | 'floodit'
  | 'sweepit'
  | 'merge-rush'
  | 'circuit-run';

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
  stars: StarRating;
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
 * Normalizes any daily puzzle raw score directly to the unified [0, 1000] scale.
 */
export function normalizeScore(gameId: string, rawScore: number, won: boolean): number {
  return normalizePuzzleScoreTo1000(gameId, rawScore, won);
}

/**
 * Aggregates a player's daily results across active daily puzzles on a single UTC date.
 * Awards the +200 Grand Slam Sweep Bonus once 3+ distinct daily puzzles are solved (or all active games if fewer than 3).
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

  // Deduplicate: keep best result per gameId for the UTC challengeDate
  results.forEach((res) => {
    if (res.challengeDate !== challengeDate || !activeSet.has(res.gameId)) return;
    const existing = bestResultsByGame.get(res.gameId);
    if (
      !existing ||
      (res.won && !existing.won) ||
      (res.won === existing.won && res.rawScore > existing.rawScore)
    ) {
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
      const stars = calculatePlatformStars(gameId, norm, true);
      gameScores[gameId] = {
        gameId,
        won: true,
        rawScore: res.rawScore,
        normalizedScore: norm,
        stars,
        durationSeconds: res.durationSeconds,
        completedAt: res.completedAt,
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
        stars: 0,
        durationSeconds: 0,
        completedAt: '',
      };
    }
  });

  const sweepRequired = Math.min(GRAND_SLAM_SWEEP_MIN_GAMES, activeGameIds.length);
  const isGrandSlam = activeGameIds.length > 0 && gamesSolvedCount >= sweepRequired;
  const bonusScore = isGrandSlam ? GRAND_SLAM_BONUS : 0;
  const maxCap = activeGameIds.length * MAX_GAME_SCORE + GRAND_SLAM_BONUS;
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
    lastSolvedAt,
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
