/**
 * GAMEPAD.win Centralized Scoring, Stars, Coins & Weekly XP — Single Source of Truth (SOT v2)
 *
 * All platform games, worker APIs, leaderboards, and UI cards derive scoring constants,
 * 0–1,000 puzzle normalization, 0–5 star bands, Coins rewards, Weekly XP rewards,
 * Free Practice policy, and Google-Auth-gated persistence rules from this single file.
 */

export const SCORING_SOT_VERSION = 2;

export type GameArchetype = 'puzzle' | 'arcade' | 'cards' | 'kids';
export type ScorePlayMode = 'daily' | 'practice' | 'arcade' | 'match';
export type StarRating = 0 | 1 | 2 | 3 | 4 | 5;

export const PLATFORM_SCORING_CONFIG = {
  /** Unified 5-star scale across all games */
  MAX_STARS: 5 as const,

  /** Standard ceiling for all daily & logic puzzles (eliminates 0-700 conversion math) */
  PUZZLE_MAX_SCORE: 1000,

  /** Daily Grand Slam sweep bonus threshold (any 3+ distinct daily puzzles on same UTC date) */
  GRAND_SLAM_SWEEP_MIN_GAMES: 3,
  GRAND_SLAM_SWEEP_BONUS: 200,

  /** Free Practice policy (practice is always free; monetized via ads, Coins spent on Bhabi/hints/cosmetics) */
  PRACTICE_IS_FREE: true,
  PRACTICE_COIN_COST: 0,

  /** Server persistence policy: only Google-authenticated players persist to D1 leaderboards, XP & Coins */
  REQUIRE_GOOGLE_AUTH_FOR_PERSISTENCE: true,

  /** Unified soft currency (Coins only — Gems retired) */
  COINS: {
    DAILY_PUZZLE_WIN: 25,
    FIVE_STAR_BONUS: 15,
    DAILY_SWEEP_3_GAMES_BONUS: 50,
    PRACTICE_PUZZLE_WIN: 5,
    ARCADE_RUN_COMPLETE: 15,
    MAX_REWARDED_ARCADE_RUNS_PER_DAY: 5,
    MAX_REWARDED_PRACTICE_WINS_PER_DAY: 5,
  },

  /** Weekly All-Stars Platform XP (fair cross-genre progression) */
  XP: {
    DAILY_PUZZLE_WIN: 100,
    FIVE_STAR_BONUS: 25,
    DAILY_SWEEP_3_GAMES_BONUS: 100,
    PRACTICE_PUZZLE_WIN: 15,
    ARCADE_MILESTONE: 50,
    ARCADE_FIVE_STAR_BONUS: 25,
    BHABI_FIRST_PLACE: 75,
    BHABI_SECOND_PLACE: 35,
    MAX_REWARDED_ARCADE_XP_RUNS_PER_DAY: 5,
    MAX_REWARDED_PRACTICE_XP_WINS_PER_DAY: 5,
  },

  /** 0-1,000 puzzle score thresholds for 1..5 stars */
  PUZZLE_STAR_THRESHOLDS: [1, 350, 550, 750, 900] as const,

  /** Unbounded arcade high-score thresholds for 1..5 stars */
  ARCADE_STAR_THRESHOLDS: {
    brickit: [250, 1000, 2200, 4000, 6500] as const,
    'galaxy-invaders': [400, 1500, 3500, 6500, 10000] as const,
    'cosmic-dash': [1500, 6000, 18000, 45000, 90000] as const,
    default: [300, 1200, 3000, 6000, 10000] as const,
  },

  /** Raw score ceilings used to cleanly map legacy/multi-difficulty puzzles onto 0..1,000 */
  PUZZLE_RAW_CEILINGS: {
    crickiq: 650,
    gridlock: 1000,
    minefield: 1000,
    codebreak: 1000,
    'target-six': 1250,
    'word-ladder-duel': 1000,
    'word-ladder': 1000,
    'daily-flip': 1000,
    'number-steps': 1000,
    'merge-rush': 1300,
    'circuit-run': 1800,
    floodit: 1400,
    sweepit: 1100,
    'courtyard-craft': 3000,
  } as Record<string, number>,
} as const;

export const ARCADE_GAME_IDS = [
  'brickit',
  'galaxy-invaders',
  'cosmic-dash',
  'slice-balance',
  'snack-drop',
  'orbit-snap',
  'tiny-horde',
  'stack-crush',
  'flip-stick',
  'pocket-golf',
] as const;
export const KIDS_GAME_IDS = ['piano', 'virtual-piano', 'bubbles', 'melody-bubbles'] as const;
export const CARD_GAME_IDS = ['bhaabi', 'card-table', 'getaway', 'rung'] as const;
export const PUZZLE_GAME_IDS = [
  'gridlock',
  'codebreak',
  'daily-flip',
  'target-six',
  'word-ladder-duel',
  'number-steps',
  'floodit',
  'sweepit',
  'minefield',
  'merge-rush',
  'circuit-run',
  'courtyard-craft',
  'crickiq',
] as const;

/** Resolves a canonical game ID alias (e.g. `word-ladder` -> `word-ladder-duel`) */
export function canonicalizeGameId(gameId: string): string {
  const id = (gameId || '').trim().toLowerCase();
  if (id === 'word-ladder') return 'word-ladder-duel';
  if (id === 'card-table' || id === 'getaway') return 'bhaabi';
  if (id === 'virtual-piano') return 'piano';
  if (id === 'melody-bubbles') return 'bubbles';
  return id;
}

/** Classifies any game ID into its platform scoring archetype */
export function getGameArchetype(gameId: string): GameArchetype {
  const id = canonicalizeGameId(gameId);
  if ((ARCADE_GAME_IDS as readonly string[]).includes(id)) return 'arcade';
  if ((CARD_GAME_IDS as readonly string[]).includes(id)) return 'cards';
  if (id === 'piano' || id === 'bubbles') return 'kids';
  return 'puzzle';
}

/** Whether a game is COPPA Kids-isolated (zero Coins, zero public leaderboards, zero auth pressure) */
export function isKidsIsolatedGame(gameId: string): boolean {
  const id = canonicalizeGameId(gameId);
  return id === 'piano' || id === 'bubbles';
}

/**
 * Normalizes any puzzle raw score into the standardized 0–1,000 range.
 * Optional `difficulty` refines raw ceiling for difficulty-scaled games (`merge-rush`, `circuit-run`).
 */
export function normalizePuzzleScoreTo1000(
  gameId: string,
  rawScore: number,
  won: boolean,
  difficulty?: 'easy' | 'medium' | 'hard'
): number {
  if (!won || !Number.isFinite(rawScore) || rawScore <= 0) return 0;

  const id = canonicalizeGameId(gameId);
  let ceiling = PLATFORM_SCORING_CONFIG.PUZZLE_RAW_CEILINGS[id] ?? 1000;

  if (id === 'merge-rush' && difficulty) {
    ceiling = difficulty === 'easy' ? 800 : difficulty === 'hard' ? 2300 : 1300;
  } else if (id === 'circuit-run' && difficulty) {
    ceiling = difficulty === 'easy' ? 1300 : difficulty === 'hard' ? 2300 : 1800;
  }

  const normalized = Math.round((rawScore / ceiling) * PLATFORM_SCORING_CONFIG.PUZZLE_MAX_SCORE);
  return Math.max(1, Math.min(PLATFORM_SCORING_CONFIG.PUZZLE_MAX_SCORE, normalized));
}

/**
 * Computes a unified 0–5 star rating for any game on the platform.
 */
export function calculatePlatformStars(
  gameId: string,
  canonicalScore: number,
  won: boolean = true,
  placement?: number
): StarRating {
  const id = canonicalizeGameId(gameId);
  const archetype = getGameArchetype(id);

  if (archetype === 'cards') {
    if (placement === 1) return 5;
    if (placement === 2) return 3;
    if (placement === 3) return 2;
    return 1;
  }

  if (archetype === 'kids') {
    if (!Number.isFinite(canonicalScore) || canonicalScore <= 0) return won ? 1 : 0;
    const t = [1, 200, 500, 900, 1500] as const;
    if (canonicalScore >= t[4]) return 5;
    if (canonicalScore >= t[3]) return 4;
    if (canonicalScore >= t[2]) return 3;
    if (canonicalScore >= t[1]) return 2;
    return 1;
  }

  if (archetype === 'arcade') {
    if (!Number.isFinite(canonicalScore) || canonicalScore <= 0) return 0;
    const thresholds =
      PLATFORM_SCORING_CONFIG.ARCADE_STAR_THRESHOLDS[
        id as keyof typeof PLATFORM_SCORING_CONFIG.ARCADE_STAR_THRESHOLDS
      ] ?? PLATFORM_SCORING_CONFIG.ARCADE_STAR_THRESHOLDS.default;

    if (canonicalScore >= thresholds[4]) return 5;
    if (canonicalScore >= thresholds[3]) return 4;
    if (canonicalScore >= thresholds[2]) return 3;
    if (canonicalScore >= thresholds[1]) return 2;
    if (canonicalScore >= thresholds[0]) return 1;
    return won ? 1 : 0;
  }

  // Puzzle archetype (standardized 0..1,000)
  if (!won || !Number.isFinite(canonicalScore) || canonicalScore <= 0) return 0;
  const [s1, s2, s3, s4, s5] = PLATFORM_SCORING_CONFIG.PUZZLE_STAR_THRESHOLDS;
  if (canonicalScore >= s5) return 5;
  if (canonicalScore >= s4) return 4;
  if (canonicalScore >= s3) return 3;
  if (canonicalScore >= s2) return 2;
  if (canonicalScore >= s1) return 1;
  return 0;
}

/** Formats a 0–5 star rating as filled/empty stars (e.g. `★★★★☆`). */
export function formatFiveStars(stars: StarRating): string {
  const clamped = Math.max(0, Math.min(5, Math.round(stars)));
  return '★'.repeat(clamped) + '☆'.repeat(5 - clamped);
}

export interface EvaluatePlatformScoreInput {
  gameId: string;
  rawScore: number;
  won?: boolean;
  mode?: ScorePlayMode;
  difficulty?: 'easy' | 'medium' | 'hard';
  /** Card game finish rank: 1 = 1st, 2 = 2nd, 3 = 3rd, 4 = Bhaabi */
  placement?: number;
  /** Number of rewarded practice/arcade runs already claimed today (for anti-farm cap) */
  rewardedRunsToday?: number;
}

export interface CanonicalScoreEvaluation {
  gameId: string;
  archetype: GameArchetype;
  mode: ScorePlayMode;
  rawScore: number;
  /** 0–1,000 for puzzles, unbounded positive integer for arcade/kids */
  canonicalScore: number;
  stars: StarRating;
  maxStars: 5;
  starsDisplay: string;
  coinsEarned: number;
  xpEarned: number;
  qualifiesForGrandSlam: boolean;
  qualifiesForArcadeLeaderboard: boolean;
  requiresGoogleAuthToPersist: boolean;
}

/**
 * Master Single Source of Truth evaluator for any completed game run.
 * Used identically on both Cloudflare Workers API (authoritative) and Web Client (instant UI feedback).
 */
export function evaluatePlatformScore(input: EvaluatePlatformScoreInput): CanonicalScoreEvaluation {
  const gameId = canonicalizeGameId(input.gameId);
  const archetype = getGameArchetype(gameId);
  const won = input.won ?? input.rawScore > 0;
  const mode: ScorePlayMode =
    input.mode ??
    (archetype === 'arcade' ? 'arcade' : archetype === 'cards' ? 'match' : 'daily');
  const safeRaw = Number.isFinite(input.rawScore) ? Math.max(0, Math.round(input.rawScore)) : 0;

  // Canonical score
  const canonicalScore =
    archetype === 'puzzle'
      ? normalizePuzzleScoreTo1000(gameId, safeRaw, won, input.difficulty)
      : safeRaw;

  const stars = calculatePlatformStars(gameId, canonicalScore, won, input.placement);
  const starsDisplay = formatFiveStars(stars);

  // Kids Zone: strictly isolated from Coins, public leaderboards, and auth gating
  if (isKidsIsolatedGame(gameId)) {
    return {
      gameId,
      archetype: 'kids',
      mode,
      rawScore: safeRaw,
      canonicalScore,
      stars,
      maxStars: 5,
      starsDisplay,
      coinsEarned: 0,
      xpEarned: 0,
      qualifiesForGrandSlam: false,
      qualifiesForArcadeLeaderboard: false,
      requiresGoogleAuthToPersist: false,
    };
  }

  let coinsEarned = 0;
  let xpEarned = 0;
  const runsToday = Math.max(0, input.rewardedRunsToday ?? 0);

  if (archetype === 'puzzle') {
    if (won && canonicalScore > 0) {
      if (mode === 'daily') {
        coinsEarned =
          PLATFORM_SCORING_CONFIG.COINS.DAILY_PUZZLE_WIN +
          (stars === 5 ? PLATFORM_SCORING_CONFIG.COINS.FIVE_STAR_BONUS : 0);
        xpEarned =
          PLATFORM_SCORING_CONFIG.XP.DAILY_PUZZLE_WIN +
          (stars === 5 ? PLATFORM_SCORING_CONFIG.XP.FIVE_STAR_BONUS : 0);
      } else {
        if (runsToday < PLATFORM_SCORING_CONFIG.COINS.MAX_REWARDED_PRACTICE_WINS_PER_DAY) {
          coinsEarned = PLATFORM_SCORING_CONFIG.COINS.PRACTICE_PUZZLE_WIN;
        }
        if (runsToday < PLATFORM_SCORING_CONFIG.XP.MAX_REWARDED_PRACTICE_XP_WINS_PER_DAY) {
          xpEarned = PLATFORM_SCORING_CONFIG.XP.PRACTICE_PUZZLE_WIN;
        }
      }
    }
  } else if (archetype === 'arcade') {
    if (stars >= 1) {
      if (runsToday < PLATFORM_SCORING_CONFIG.COINS.MAX_REWARDED_ARCADE_RUNS_PER_DAY) {
        coinsEarned = PLATFORM_SCORING_CONFIG.COINS.ARCADE_RUN_COMPLETE;
      }
      if (runsToday < PLATFORM_SCORING_CONFIG.XP.MAX_REWARDED_ARCADE_XP_RUNS_PER_DAY) {
        xpEarned =
          PLATFORM_SCORING_CONFIG.XP.ARCADE_MILESTONE +
          (stars === 5 ? PLATFORM_SCORING_CONFIG.XP.ARCADE_FIVE_STAR_BONUS : 0);
      }
    }
  } else if (archetype === 'cards') {
    // Pot coins are handled by room settlement; platform XP rewards top placements
    if (input.placement === 1) {
      xpEarned = PLATFORM_SCORING_CONFIG.XP.BHABI_FIRST_PLACE;
    } else if (input.placement === 2) {
      xpEarned = PLATFORM_SCORING_CONFIG.XP.BHABI_SECOND_PLACE;
    }
  }

  return {
    gameId,
    archetype,
    mode,
    rawScore: safeRaw,
    canonicalScore,
    stars,
    maxStars: 5,
    starsDisplay,
    coinsEarned,
    xpEarned,
    qualifiesForGrandSlam: archetype === 'puzzle' && mode === 'daily' && won && canonicalScore > 0,
    qualifiesForArcadeLeaderboard: archetype === 'arcade' && canonicalScore > 0,
    requiresGoogleAuthToPersist: PLATFORM_SCORING_CONFIG.REQUIRE_GOOGLE_AUTH_FOR_PERSISTENCE,
  };
}

/** ISO week key (UTC) e.g. `2026-W50` for consistent Weekly All-Stars XP & Arcade Weekly buckets */
export function getUtcWeekKey(date: Date = new Date()): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}
