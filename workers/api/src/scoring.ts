/**
 * Centralized Scoring, Personal Bests, Unified Coins & Weekly All-Stars XP Service
 *
 * Enforces the platform Single Source of Truth (`@crickiq/game-engine` scoring-sot.ts):
 * - All puzzle scores normalized to 0–1,000 + unified 0–5 star scale
 * - Arcade scores remain unbounded high scores with 0–5 star milestones
 * - Persistence (D1 records, Personal Bests, Leaderboards, Coins, Weekly XP) is strictly gated
 *   to Google-authenticated players (`players.google_sub IS NOT NULL AND is_anonymous = 0`).
 * - Kids Zone games (`piano`, `bubbles`) stay 100% COPPA-isolated (0 coins, 0 XP, no persistence).
 */

import { Hono } from 'hono';
import type { D1Database } from '@cloudflare/workers-types';
import {
  ARCADE_GAME_IDS,
  PLATFORM_SCORING_CONFIG,
  canonicalizeGameId,
  evaluatePlatformScore,
  getDailyArcadeRewardCap,
  getGameArchetype,
  getUtcWeekKey,
  isKidsIsolatedGame,
  validateRawScoreForGame,
  type CanonicalScoreEvaluation,
  type ScorePlayMode,
} from '@crickiq/game-engine';
import {
  getCurrentWeekRange,
  getGrandSlamLeaderboard,
  getPlayerAuthStatus,
  getTodayUTCDate,
  invalidateGrandSlamCache,
  type Env,
} from './db';
import { getActivePlayerPasses, getOrCreateWallet, grantCredits } from './wallet';
import { getPlatformAuthConfig } from './auth-config';
import {
  consumeRunTokenJti,
  extractSessionTokenFromRequest,
  signRunToken,
  verifyPlayerSessionToken,
  verifyRunToken,
} from './session-auth';

export interface RecordScoreInput {
  playerId: string;
  gameId: string;
  rawScore: number;
  won?: boolean;
  mode?: ScorePlayMode;
  difficulty?: 'easy' | 'medium' | 'hard';
  durationSeconds?: number;
  placement?: number;
  challengeDate?: string;
  idempotencyKey?: string;
  /** True when called from `/api/games/sessions/:id/complete` where `game_sessions` & `game_player_stats` were already updated */
  skipSessionMirror?: boolean;
  /** True for ranked/competitive submissions where coin multipliers must never apply */
  isRanked?: boolean;
  /** True when submission passed signed single-use gpr1. runToken attestation */
  runAttested?: boolean;
  meta?: Record<string, unknown>;
}

export interface RecordScoreResponse {
  persisted: boolean;
  requiresAuth: boolean;
  idempotent: boolean;
  reason?: string;
  evaluation: CanonicalScoreEvaluation;
  isNewBest: boolean;
  personalBest: number;
  coinsAwarded: number;
  xpAwarded: number;
  sweepBonusAwarded: boolean;
  runAttested?: boolean;
  walletBalance?: number;
  rewardedRunsToday?: number;
  dailyRewardCap?: number;
  coinCapReached?: boolean;
}

// In-memory fallback stores for Vitest & offline dev without D1
interface MemScoreRecord {
  id: string;
  playerId: string;
  nickname: string;
  gameId: string;
  archetype: string;
  mode: string;
  challengeDate: string;
  weekKey: string;
  canonicalScore: number;
  stars: number;
  durationSeconds: number;
  coinsAwarded: number;
  xpAwarded: number;
  idempotencyKey: string;
  createdAt: string;
}

const memScoreRecords = new Map<string, MemScoreRecord>();
const memIdempotency = new Map<string, RecordScoreResponse>();
const memPersonalBests = new Map<string, { bestScore: number; bestStars: number; bestDuration: number; totalPlays: number; nickname: string }>();
const memWeeklyXp = new Map<string, { totalXp: number; gamesPlayed: number; fiveStarCount: number; nickname: string }>();
const memSweepClaimed = new Set<string>();
const memDailyRewardCounters = new Map<string, number>();

const ARCADE_REWARD_COUNTER_GAME_ID = '__arcade_coin_runs__';

export function resetMemoryScoringStore(): void {
  memScoreRecords.clear();
  memIdempotency.clear();
  memPersonalBests.clear();
  memWeeklyXp.clear();
  memSweepClaimed.clear();
  memDailyRewardCounters.clear();
}

/**
 * Reads today's (server UTC) rewarded arcade run count for session hydration & preview estimates.
 */
export async function getDailyRewardedArcadeRuns(
  playerId: string,
  db?: D1Database
): Promise<number> {
  const today = getTodayUTCDate();
  if (db) {
    try {
      const row = await db
        .prepare(
          `SELECT free_plays_used FROM player_daily_practice
           WHERE player_id = ? AND game_id = ? AND play_date = ? LIMIT 1`
        )
        .bind(playerId, ARCADE_REWARD_COUNTER_GAME_ID, today)
        .first<{ free_plays_used: number }>();
      if (row && typeof row.free_plays_used === 'number') {
        return row.free_plays_used;
      }
      // Fallback to count in player_score_records for historical runs before atomic counter row exists
      const recRow = await db
        .prepare(
          `SELECT COUNT(*) AS cnt FROM player_score_records
           WHERE player_id = ? AND challenge_date = ? AND archetype = 'arcade' AND coins_awarded > 0`
        )
        .bind(playerId, today)
        .first<{ cnt: number }>();
      return recRow?.cnt ?? 0;
    } catch {
      return 0;
    }
  }
  return memDailyRewardCounters.get(`${playerId}:${today}`) ?? 0;
}

/**
 * Atomically reserves 1 daily rewarded arcade slot in D1 `player_daily_practice`
 * so concurrent submissions cannot bypass the 5-run free (or 20-run booster) ceiling.
 */
async function claimDailyArcadeRewardSlot(
  playerId: string,
  serverUtcDate: string,
  dailyCap: number,
  db?: D1Database
): Promise<{ claimed: boolean; countAfter: number }> {
  const now = new Date().toISOString();
  if (db) {
    try {
      await db
        .prepare(
          `INSERT OR IGNORE INTO player_daily_practice
           (player_id, game_id, play_date, free_plays_used, credits_spent, updated_at)
           VALUES (?, ?, ?, 0, 0, ?)`
        )
        .bind(playerId, ARCADE_REWARD_COUNTER_GAME_ID, serverUtcDate, now)
        .run();

      const updateRes = await db
        .prepare(
          `UPDATE player_daily_practice
           SET free_plays_used = free_plays_used + 1, updated_at = ?
           WHERE player_id = ? AND game_id = ? AND play_date = ? AND free_plays_used < ?`
        )
        .bind(now, playerId, ARCADE_REWARD_COUNTER_GAME_ID, serverUtcDate, dailyCap)
        .run();

      const changes = (updateRes as any)?.meta?.changes ?? 0;
      const row = await db
        .prepare(
          `SELECT free_plays_used FROM player_daily_practice
           WHERE player_id = ? AND game_id = ? AND play_date = ? LIMIT 1`
        )
        .bind(playerId, ARCADE_REWARD_COUNTER_GAME_ID, serverUtcDate)
        .first<{ free_plays_used: number }>();
      return { claimed: changes > 0, countAfter: row?.free_plays_used ?? dailyCap };
    } catch (err) {
      console.error('[Scoring] Atomic daily arcade slot claim failed:', err);
      return { claimed: false, countAfter: dailyCap };
    }
  }

  const key = `${playerId}:${serverUtcDate}`;
  const current = memDailyRewardCounters.get(key) ?? 0;
  if (current >= dailyCap) {
    return { claimed: false, countAfter: current };
  }
  memDailyRewardCounters.set(key, current + 1);
  return { claimed: true, countAfter: current + 1 };
}

export async function recordAuthenticatedScore(
  input: RecordScoreInput,
  db?: D1Database
): Promise<RecordScoreResponse> {
  const gameId = canonicalizeGameId(input.gameId);
  // Server-derived UTC day: never trust client-provided challengeDate for reward-day accounting
  const challengeDate = getTodayUTCDate();
  const weekKey = getUtcWeekKey(new Date(`${challengeDate}T00:00:00Z`));
  const durationSeconds = Math.max(0, Math.min(86400, Math.round(input.durationSeconds ?? 0)));

  // 0. Game-specific raw score validation (prevents fabricated scores/stars)
  const scoreValidation = validateRawScoreForGame(gameId, input.rawScore);
  if (!scoreValidation.valid) {
    const invalidEval = evaluatePlatformScore({
      gameId,
      rawScore: 0,
      won: false,
      mode: input.mode,
      difficulty: input.difficulty,
      placement: input.placement,
    });
    return {
      persisted: false,
      requiresAuth: false,
      idempotent: false,
      reason: scoreValidation.reason || 'INVALID_SCORE',
      evaluation: invalidEval,
      isNewBest: false,
      personalBest: 0,
      coinsAwarded: 0,
      xpAwarded: 0,
      sweepBonusAwarded: false,
      coinCapReached: false,
    };
  }
  const validatedRawScore = scoreValidation.sanitizedScore;

  // 1. Evaluate preview via Single Source of Truth
  const previewEval = evaluatePlatformScore({
    gameId,
    rawScore: validatedRawScore,
    won: input.won,
    mode: input.mode,
    difficulty: input.difficulty,
    placement: input.placement,
  });

  // 2. Kids Zone isolation (never persists to adult tables, never prompts login)
  if (isKidsIsolatedGame(gameId)) {
    return {
      persisted: false,
      requiresAuth: false,
      idempotent: false,
      reason: 'KIDS_LOCAL_ONLY',
      evaluation: previewEval,
      isNewBest: false,
      personalBest: previewEval.canonicalScore,
      coinsAwarded: 0,
      xpAwarded: 0,
      sweepBonusAwarded: false,
    };
  }

  // 3. Enforce Google Auth gate for ALL server-side score persistence (live Admin toggle + SOT default)
  const authCfg = await getPlatformAuthConfig(db);
  const authStatus = await getPlayerAuthStatus(input.playerId, db);
  if (authCfg.requireGoogleAuthForScores && !authStatus.isGoogleAuthenticated) {
    return {
      persisted: false,
      requiresAuth: true,
      idempotent: false,
      reason: 'SIGN_IN_TO_SAVE_SCORES',
      evaluation: previewEval,
      isNewBest: false,
      personalBest: previewEval.canonicalScore,
      coinsAwarded: 0,
      xpAwarded: 0,
      sweepBonusAwarded: false,
    };
  }

  const now = new Date().toISOString();
  const idempotencyKey =
    input.idempotencyKey ||
    (previewEval.mode === 'daily'
      ? `score_daily_${input.playerId}_${gameId}_${challengeDate}`
      : `score_${input.playerId}_${gameId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);

  // 4. Idempotency check
  if (db) {
    try {
      const prior = await db
        .prepare(
          'SELECT canonical_score, stars, coins_awarded, xp_awarded FROM player_score_records WHERE idempotency_key = ? LIMIT 1'
        )
        .bind(idempotencyKey)
        .first<{ canonical_score: number; stars: number; coins_awarded: number; xp_awarded: number }>();

      if (prior) {
        const [pb, currentWallet, runsToday, activePasses] = await Promise.all([
          db
            .prepare('SELECT best_score FROM player_personal_bests WHERE player_id = ? AND game_id = ? LIMIT 1')
            .bind(input.playerId, gameId)
            .first<{ best_score: number }>(),
          getOrCreateWallet(input.playerId, db),
          getDailyRewardedArcadeRuns(input.playerId, db),
          getActivePlayerPasses(input.playerId, db),
        ]);
        const cap = getDailyArcadeRewardCap(activePasses);
        return {
          persisted: true,
          requiresAuth: false,
          idempotent: true,
          evaluation: { ...previewEval, canonicalScore: prior.canonical_score, stars: prior.stars as any },
          isNewBest: false,
          personalBest: pb?.best_score ?? prior.canonical_score,
          coinsAwarded: prior.coins_awarded,
          xpAwarded: prior.xp_awarded,
          sweepBonusAwarded: false,
          walletBalance: currentWallet.balance,
          rewardedRunsToday: runsToday,
          dailyRewardCap: cap,
          coinCapReached: runsToday >= cap,
        };
      }
    } catch (err) {
      console.error('[Scoring] Idempotency check failed:', err);
    }
  } else if (memIdempotency.has(idempotencyKey)) {
    return { ...memIdempotency.get(idempotencyKey)!, idempotent: true, isNewBest: false };
  }

  // 5. Resolve active passes & today's rewarded runs for anti-farming daily caps
  const activePasses = await getActivePlayerPasses(input.playerId, db);
  const isRanked = Boolean(input.isRanked) || previewEval.mode === 'daily';
  let rewardedRunsToday =
    previewEval.archetype === 'arcade'
      ? await getDailyRewardedArcadeRuns(input.playerId, db)
      : 0;
  let distinctDailySolvedToday = 0;
  let sweepAlreadyClaimed = false;
  let prevBest = 0;
  const sweepIdempKey = `sweep_${input.playerId}_${challengeDate}`;

  if (db) {
    try {
      const [runsRow, dailySolvedRow, sweepRow, pbRow] = await Promise.all([
        previewEval.archetype === 'arcade'
          ? Promise.resolve({ cnt: rewardedRunsToday })
          : db
              .prepare(
                `SELECT COUNT(*) AS cnt FROM player_score_records
                 WHERE player_id = ? AND challenge_date = ? AND mode = ? AND coins_awarded > 0`
              )
              .bind(input.playerId, challengeDate, previewEval.mode)
              .first<{ cnt: number }>(),
        db
          .prepare(
            `SELECT COUNT(DISTINCT game_id) AS cnt FROM player_score_records
             WHERE player_id = ? AND challenge_date = ? AND mode = 'daily' AND archetype = 'puzzle' AND canonical_score > 0`
          )
          .bind(input.playerId, challengeDate)
          .first<{ cnt: number }>(),
        db
          .prepare('SELECT id FROM credit_ledger WHERE idempotency_key = ? LIMIT 1')
          .bind(sweepIdempKey)
          .first<{ id: string }>(),
        db
          .prepare('SELECT best_score FROM player_personal_bests WHERE player_id = ? AND game_id = ? LIMIT 1')
          .bind(input.playerId, gameId)
          .first<{ best_score: number }>(),
      ]);

      rewardedRunsToday = runsRow?.cnt ?? rewardedRunsToday;
      distinctDailySolvedToday = dailySolvedRow?.cnt ?? 0;
      sweepAlreadyClaimed = Boolean(sweepRow);
      prevBest = pbRow?.best_score ?? 0;
    } catch (err) {
      console.error('[Scoring] Daily cap query failed:', err);
    }
  } else {
    const distinctGames = new Set<string>();
    for (const rec of memScoreRecords.values()) {
      if (rec.playerId !== input.playerId || rec.challengeDate !== challengeDate) continue;
      if (previewEval.archetype !== 'arcade' && rec.mode === previewEval.mode && rec.coinsAwarded > 0) {
        rewardedRunsToday += 1;
      }
      if (rec.mode === 'daily' && rec.archetype === 'puzzle' && rec.canonicalScore > 0) {
        distinctGames.add(rec.gameId);
      }
    }
    distinctDailySolvedToday = distinctGames.size;
    sweepAlreadyClaimed = memSweepClaimed.has(sweepIdempKey);
    prevBest = memPersonalBests.get(`${input.playerId}:${gameId}`)?.bestScore ?? 0;
  }

  // Re-evaluate with exact active passes, ranked separation & daily rewarded run count
  let evaluation = evaluatePlatformScore({
    gameId,
    rawScore: validatedRawScore,
    won: input.won,
    mode: input.mode,
    difficulty: input.difficulty,
    placement: input.placement,
    rewardedRunsToday,
    activePasses,
    isRanked,
  });

  // Atomic daily reward slot reservation for arcade runs (prevents concurrent cap bypass)
  let rewardedRunsAfter = rewardedRunsToday;
  if (evaluation.archetype === 'arcade' && evaluation.coinsEarned > 0) {
    const slot = await claimDailyArcadeRewardSlot(
      input.playerId,
      challengeDate,
      evaluation.dailyRewardCap,
      db
    );
    rewardedRunsAfter = slot.countAfter;
    if (!slot.claimed) {
      evaluation = {
        ...evaluation,
        coinsEarned: 0,
        coinCapReached: true,
        dailyRewardedRunsRemaining: 0,
      };
    } else {
      evaluation = {
        ...evaluation,
        dailyRewardedRunsRemaining: Math.max(0, evaluation.dailyRewardCap - slot.countAfter),
      };
    }
  }

  // Check if this daily puzzle win triggers the Daily 3-Game Sweep Bonus (+50 Coins, +100 XP)
  const triggersSweepBonus =
    evaluation.qualifiesForGrandSlam &&
    !sweepAlreadyClaimed &&
    distinctDailySolvedToday + 1 >= PLATFORM_SCORING_CONFIG.GRAND_SLAM_SWEEP_MIN_GAMES;

  const coinsAwarded =
    evaluation.coinsEarned +
    (triggersSweepBonus ? PLATFORM_SCORING_CONFIG.COINS.DAILY_SWEEP_3_GAMES_BONUS : 0);
  const xpAwarded =
    evaluation.xpEarned +
    (triggersSweepBonus ? PLATFORM_SCORING_CONFIG.XP.DAILY_SWEEP_3_GAMES_BONUS : 0);

  const isNewBest = evaluation.canonicalScore > prevBest;
  const personalBest = Math.max(prevBest, evaluation.canonicalScore);
  const recordId = `scr_${crypto.randomUUID()}`;

  // 6. Atomic persistence in D1 (or memory fallback)
  let walletBalance: number | undefined;

  if (db) {
    // Core SOT tables (only depend on players(id) — zero risk of legacy games(id) FK or UNIQUE collisions)
    const batch: D1PreparedStatement[] = [
      db
        .prepare(
          `INSERT INTO player_score_records (
             id, player_id, game_id, archetype, mode, challenge_date, week_key,
             raw_score, canonical_score, stars, duration_seconds,
             coins_awarded, xp_awarded, idempotency_key, meta_json, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          recordId,
          input.playerId,
          gameId,
          evaluation.archetype,
          evaluation.mode,
          challengeDate,
          weekKey,
          evaluation.rawScore,
          evaluation.canonicalScore,
          evaluation.stars,
          durationSeconds,
          coinsAwarded,
          xpAwarded,
          idempotencyKey,
          input.meta ? JSON.stringify(input.meta).slice(0, 1024) : null,
          now
        ),
      db
        .prepare(
          `INSERT INTO player_personal_bests (
             player_id, game_id, archetype, best_score, best_stars, best_duration_seconds, total_plays, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, 1, ?)
           ON CONFLICT(player_id, game_id) DO UPDATE SET
             best_score = MAX(best_score, excluded.best_score),
             best_stars = MAX(best_stars, excluded.best_stars),
             best_duration_seconds = CASE WHEN excluded.best_score > best_score THEN excluded.best_duration_seconds ELSE best_duration_seconds END,
             total_plays = total_plays + 1,
             updated_at = excluded.updated_at`
        )
        .bind(
          input.playerId,
          gameId,
          evaluation.archetype,
          evaluation.canonicalScore,
          evaluation.stars,
          durationSeconds,
          now
        ),
      db
        .prepare(
          `INSERT INTO player_weekly_xp (
             week_key, player_id, total_xp, games_played, five_star_count, updated_at
           ) VALUES (?, ?, ?, 1, ?, ?)
           ON CONFLICT(week_key, player_id) DO UPDATE SET
             total_xp = total_xp + excluded.total_xp,
             games_played = games_played + 1,
             five_star_count = five_star_count + excluded.five_star_count,
             updated_at = excluded.updated_at`
        )
        .bind(
          weekKey,
          input.playerId,
          xpAwarded,
          evaluation.stars === 5 ? 1 : 0,
          now
        ),
    ];

    await db.batch(batch);

    // Best-effort sync to legacy game_player_stats & game_sessions (skipped when already updated by /sessions/:id/complete)
    if (!input.skipSessionMirror) {
      try {
        await db
          .prepare(
            `INSERT INTO game_player_stats (
               game_id, player_id, current_streak, max_streak, last_played_date, total_sessions_started, total_sessions_completed, updated_at
             ) VALUES (?, ?, 1, 1, ?, 1, 1, ?)
             ON CONFLICT(game_id, player_id) DO UPDATE SET
               current_streak = CASE
                 WHEN last_played_date = excluded.last_played_date THEN current_streak
                 WHEN date(last_played_date, '+1 day') = excluded.last_played_date THEN current_streak + 1
                 ELSE 1
               END,
               max_streak = MAX(max_streak, CASE
                 WHEN last_played_date = excluded.last_played_date THEN current_streak
                 WHEN date(last_played_date, '+1 day') = excluded.last_played_date THEN current_streak + 1
                 ELSE 1
               END),
               last_played_date = excluded.last_played_date,
               total_sessions_completed = total_sessions_completed + 1,
               updated_at = excluded.updated_at`
          )
          .bind(gameId, input.playerId, challengeDate, now)
          .run();
      } catch (err) {
        console.warn('[Scoring] Skipping game_player_stats sync (game not in legacy games table):', gameId, err);
      }
    }

    // Grant unified Coins via audited financial ledger
    if (evaluation.coinsEarned > 0) {
      const grant = await grantCredits(
        {
          playerId: input.playerId,
          amount: evaluation.coinsEarned,
          reason: `score_reward:${gameId}:${evaluation.mode}`,
          referenceId: recordId,
          idempotencyKey: `coins_${idempotencyKey}`,
        },
        db
      );
      walletBalance = grant.wallet.balance;
    }
    if (triggersSweepBonus) {
      const sweepGrant = await grantCredits(
        {
          playerId: input.playerId,
          amount: PLATFORM_SCORING_CONFIG.COINS.DAILY_SWEEP_3_GAMES_BONUS,
          reason: `daily_sweep_bonus:${challengeDate}`,
          referenceId: recordId,
          idempotencyKey: sweepIdempKey,
        },
        db
      );
      walletBalance = sweepGrant.wallet.balance;
    }

    invalidateGrandSlamCache();
  } else {
    const nickname = authStatus.nickname || `Player_${input.playerId.slice(0, 5)}`;
    memScoreRecords.set(recordId, {
      id: recordId,
      playerId: input.playerId,
      nickname,
      gameId,
      archetype: evaluation.archetype,
      mode: evaluation.mode,
      challengeDate,
      weekKey,
      canonicalScore: evaluation.canonicalScore,
      stars: evaluation.stars,
      durationSeconds,
      coinsAwarded,
      xpAwarded,
      idempotencyKey,
      createdAt: now,
    });

    const pbKey = `${input.playerId}:${gameId}`;
    const existingPb = memPersonalBests.get(pbKey);
    memPersonalBests.set(pbKey, {
      bestScore: Math.max(existingPb?.bestScore ?? 0, evaluation.canonicalScore),
      bestStars: Math.max(existingPb?.bestStars ?? 0, evaluation.stars),
      bestDuration:
        evaluation.canonicalScore > (existingPb?.bestScore ?? 0)
          ? durationSeconds
          : existingPb?.bestDuration ?? durationSeconds,
      totalPlays: (existingPb?.totalPlays ?? 0) + 1,
      nickname,
    });

    const xpKey = `${weekKey}:${input.playerId}`;
    const existingXp = memWeeklyXp.get(xpKey);
    memWeeklyXp.set(xpKey, {
      totalXp: (existingXp?.totalXp ?? 0) + xpAwarded,
      gamesPlayed: (existingXp?.gamesPlayed ?? 0) + 1,
      fiveStarCount: (existingXp?.fiveStarCount ?? 0) + (evaluation.stars === 5 ? 1 : 0),
      nickname,
    });

    if (triggersSweepBonus) {
      memSweepClaimed.add(sweepIdempKey);
    }

    if (coinsAwarded > 0) {
      const grant = await grantCredits(
        {
          playerId: input.playerId,
          amount: coinsAwarded,
          reason: `score_reward:${gameId}:${evaluation.mode}`,
          referenceId: recordId,
          idempotencyKey: `coins_${idempotencyKey}`,
        },
        undefined
      );
      walletBalance = grant.wallet.balance;
    }
  }

  // Ensure authoritative walletBalance is always returned (even for 0-coin runs)
  if (typeof walletBalance !== 'number') {
    const w = await getOrCreateWallet(input.playerId, db);
    walletBalance = w.balance;
  }

  const response: RecordScoreResponse = {
    persisted: true,
    requiresAuth: false,
    idempotent: false,
    evaluation,
    isNewBest,
    personalBest,
    coinsAwarded,
    xpAwarded,
    sweepBonusAwarded: triggersSweepBonus,
    ...(input.runAttested ? { runAttested: true } : {}),
    walletBalance,
    rewardedRunsToday: rewardedRunsAfter,
    dailyRewardCap: evaluation.dailyRewardCap,
    coinCapReached: evaluation.coinCapReached,
  };

  if (!db) {
    memIdempotency.set(idempotencyKey, response);
  }

  return response;
}

/**
 * Returns Arcade High-Score Leaderboard (Weekly or All-Time, Google-authenticated players only).
 */
export async function getArcadeLeaderboard(
  params: { gameId: string; timeframe: 'weekly' | 'alltime'; limit?: number },
  db?: D1Database
) {
  const gameId = canonicalizeGameId(params.gameId);
  const limit = Math.min(50, Math.max(1, params.limit ?? 30));
  const weekKey = getUtcWeekKey();

  if (db) {
    try {
      const rows =
        params.timeframe === 'weekly'
          ? await db
              .prepare(
                `SELECT r.player_id, pl.nickname, MAX(r.canonical_score) AS bestScore,
                        MAX(r.stars) AS bestStars, MIN(r.duration_seconds) AS durationSeconds,
                        COUNT(r.id) AS playsCount
                 FROM player_score_records r
                 JOIN players pl ON pl.id = r.player_id
                 WHERE r.game_id = ? AND r.week_key = ? AND r.canonical_score > 0
                   AND pl.google_sub IS NOT NULL AND pl.is_anonymous = 0
                 GROUP BY r.player_id
                 ORDER BY bestScore DESC, bestStars DESC, durationSeconds ASC
                 LIMIT ?`
              )
              .bind(gameId, weekKey, limit)
              .all<any>()
          : await db
              .prepare(
                `SELECT pb.player_id, pl.nickname, pb.best_score AS bestScore,
                        pb.best_stars AS bestStars, pb.best_duration_seconds AS durationSeconds,
                        pb.total_plays AS playsCount
                 FROM player_personal_bests pb
                 JOIN players pl ON pl.id = pb.player_id
                 WHERE pb.game_id = ? AND pb.best_score > 0
                   AND pl.google_sub IS NOT NULL AND pl.is_anonymous = 0
                 ORDER BY pb.best_score DESC, pb.best_stars DESC, pb.best_duration_seconds ASC
                 LIMIT ?`
              )
              .bind(gameId, limit)
              .all<any>();

      const entries = (rows.results || []).map((r, idx) => ({
        rank: idx + 1,
        playerId: r.player_id,
        nickname: r.nickname || 'Player',
        score: Number(r.bestScore || 0),
        stars: Number(r.bestStars || 0),
        durationSeconds: Number(r.durationSeconds || 0),
        playsCount: Number(r.playsCount || 1),
        isBot: false,
      }));
      return { gameId, timeframe: params.timeframe, weekKey, entries, podium: entries.slice(0, 3) };
    } catch (err) {
      console.error('[Scoring] Arcade leaderboard D1 query failed:', err);
    }
  }

  // Memory fallback
  const byPlayer = new Map<string, { playerId: string; nickname: string; score: number; stars: number; durationSeconds: number; playsCount: number }>();
  for (const rec of memScoreRecords.values()) {
    if (rec.gameId !== gameId) continue;
    if (params.timeframe === 'weekly' && rec.weekKey !== weekKey) continue;
    const prev = byPlayer.get(rec.playerId);
    if (!prev || rec.canonicalScore > prev.score) {
      byPlayer.set(rec.playerId, {
        playerId: rec.playerId,
        nickname: rec.nickname,
        score: rec.canonicalScore,
        stars: Math.max(prev?.stars ?? 0, rec.stars),
        durationSeconds: rec.durationSeconds,
        playsCount: (prev?.playsCount ?? 0) + 1,
      });
    } else {
      prev.playsCount += 1;
    }
  }
  const entries = Array.from(byPlayer.values())
    .sort((a, b) => b.score - a.score || b.stars - a.stars || a.durationSeconds - b.durationSeconds)
    .slice(0, limit)
    .map((e, idx) => ({ rank: idx + 1, ...e, isBot: false }));

  return { gameId, timeframe: params.timeframe, weekKey, entries, podium: entries.slice(0, 3) };
}

/**
 * Returns Weekly All-Stars XP Leaderboard across all genres (Google-authenticated players only).
 */
export async function getWeeklyXpLeaderboard(
  params: { weekKey?: string; requesterPlayerId?: string; limit?: number },
  db?: D1Database
) {
  const weekKey = params.weekKey || getUtcWeekKey();
  const limit = Math.min(50, Math.max(1, params.limit ?? 50));

  if (db) {
    try {
      const rows = await db
        .prepare(
          `SELECT x.player_id, pl.nickname, x.total_xp AS totalXp,
                  x.games_played AS gamesPlayed, x.five_star_count AS fiveStarCount
           FROM player_weekly_xp x
           JOIN players pl ON pl.id = x.player_id
           WHERE x.week_key = ? AND x.total_xp > 0
             AND pl.google_sub IS NOT NULL AND pl.is_anonymous = 0
           ORDER BY x.total_xp DESC, x.five_star_count DESC, x.games_played DESC
           LIMIT ?`
        )
        .bind(weekKey, limit)
        .all<any>();

      const entries = (rows.results || []).map((r, idx) => ({
        rank: idx + 1,
        playerId: r.player_id,
        nickname: r.nickname || 'Player',
        score: Number(r.totalXp || 0),
        totalXp: Number(r.totalXp || 0),
        gamesPlayed: Number(r.gamesPlayed || 0),
        fiveStarCount: Number(r.fiveStarCount || 0),
        isBot: false,
      }));
      const userEntry = params.requesterPlayerId
        ? entries.find((e) => e.playerId === params.requesterPlayerId) || null
        : null;
      return { weekKey, title: 'Weekly All-Stars XP', entries, podium: entries.slice(0, 3), userRank: userEntry };
    } catch (err) {
      console.error('[Scoring] Weekly XP leaderboard D1 query failed:', err);
    }
  }

  const entries = Array.from(memWeeklyXp.entries())
    .filter(([key]) => key.startsWith(`${weekKey}:`))
    .map(([key, val]) => ({
      playerId: key.slice(weekKey.length + 1),
      nickname: val.nickname,
      score: val.totalXp,
      totalXp: val.totalXp,
      gamesPlayed: val.gamesPlayed,
      fiveStarCount: val.fiveStarCount,
      isBot: false,
    }))
    .sort((a, b) => b.totalXp - a.totalXp || b.fiveStarCount - a.fiveStarCount)
    .slice(0, limit)
    .map((e, idx) => ({ rank: idx + 1, ...e }));

  const userEntry = params.requesterPlayerId
    ? entries.find((e) => e.playerId === params.requesterPlayerId) || null
    : null;
  return { weekKey, title: 'Weekly All-Stars XP', entries, podium: entries.slice(0, 3), userRank: userEntry };
}

export const scoringRouter = new Hono<{ Bindings: Env }>();

// POST /api/scores/run/start - Issues a short-lived signed gpr1. runToken when a gameplay run begins (S14.1)
scoringRouter.post('/run/start', async (c) => {
  const headerPlayerId = (c.req.header('X-Player-ID') || '').trim();
  const rawToken = extractSessionTokenFromRequest(c);
  const verified = rawToken ? await verifyPlayerSessionToken(rawToken, c.env) : null;

  if (rawToken && !verified) {
    return c.json({ error: 'SESSION_AUTH_REQUIRED' }, 401);
  }
  if (verified && headerPlayerId && verified.playerId !== headerPlayerId) {
    return c.json({ error: 'SESSION_PLAYER_MISMATCH' }, 401);
  }

  const playerId = verified?.playerId || headerPlayerId;
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(playerId)) {
    return c.json({ error: 'A valid player identity is required.' }, 400);
  }

  const body = await c.req.json().catch(() => ({}));
  const rawGameId = String(body.gameId || '').trim();
  if (!rawGameId) {
    return c.json({ error: 'gameId is required.' }, 400);
  }

  const gameId = canonicalizeGameId(rawGameId);
  const mode = String(body.mode || 'daily').trim() || 'daily';
  const signed = await signRunToken(playerId, gameId, mode, c.env);
  if (!signed) {
    return c.json({ error: 'RUN_TOKEN_UNAVAILABLE' }, 500);
  }

  return c.json({
    runToken: signed.token,
    gameId,
    mode,
    startedAt: signed.startedAt,
  });
});

// POST /api/scores/record - Centralized SOT score recorder (Google Auth + signed session required to persist)
scoringRouter.post('/record', async (c) => {
  const headerPlayerId = (c.req.header('X-Player-ID') || '').trim();
  const rawToken = extractSessionTokenFromRequest(c);
  const verified = rawToken ? await verifyPlayerSessionToken(rawToken, c.env) : null;

  if (rawToken && !verified) {
    return c.json({ persisted: false, requiresAuth: true, error: 'SESSION_AUTH_REQUIRED' }, 401);
  }
  if (verified && headerPlayerId && verified.playerId !== headerPlayerId) {
    return c.json({ persisted: false, requiresAuth: true, error: 'SESSION_PLAYER_MISMATCH' }, 401);
  }

  const playerId = verified?.playerId || headerPlayerId;
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(playerId)) {
    return c.json({ error: 'A valid player identity is required.' }, 400);
  }

  // Prevent impersonation: unsigned or guest-token requests targeting a Google-linked account MUST be rejected
  const authStatus = await getPlayerAuthStatus(playerId, c.env?.DB);
  if (authStatus.isGoogleAuthenticated && (!verified || verified.auth !== 'google')) {
    return c.json({ persisted: false, requiresAuth: true, error: 'SESSION_AUTH_REQUIRED' }, 401);
  }

  const body = await c.req.json().catch(() => ({}));
  const gameId = String(body.gameId || '').trim();
  const rawScore = Number(body.rawScore ?? body.score ?? 0);

  if (!gameId) {
    return c.json({ error: 'gameId is required.' }, 400);
  }
  if (!Number.isFinite(rawScore) || rawScore < 0 || rawScore > 10_000_000) {
    return c.json({ error: 'rawScore is out of valid bounds.' }, 400);
  }

  const canonicalGame = canonicalizeGameId(gameId);
  const runTokenRaw = typeof body.runToken === 'string' ? body.runToken.trim() : '';
  const clientDuration = Number(body.durationSeconds || 0);
  let effectiveDuration = clientDuration;
  let runAttested = false;

  const earlyEval = evaluatePlatformScore({
    gameId: canonicalGame,
    rawScore,
    won: body.won !== undefined ? Boolean(body.won) : undefined,
    mode: body.mode,
    difficulty: body.difficulty,
    placement: body.placement !== undefined ? Number(body.placement) : undefined,
  });
  const isHighTierRun = rawScore > 0 && (earlyEval.stars >= 4 || earlyEval.canonicalScore >= 800);

  if (runTokenRaw) {
    const tokenCheck = await verifyRunToken(runTokenRaw, c.env);
    if (!tokenCheck.ok || tokenCheck.payload.sub !== playerId || tokenCheck.payload.game !== canonicalGame) {
      return c.json({ persisted: false, requiresAuth: false, reason: 'INVALID_RUN_TOKEN', error: 'INVALID_RUN_TOKEN' }, 400);
    }

    const serverElapsedSeconds = Math.max(0, Math.floor(Date.now() / 1000) - tokenCheck.payload.iat);
    if (isHighTierRun && serverElapsedSeconds < 2) {
      return c.json(
        { persisted: false, requiresAuth: false, reason: 'IMPLAUSIBLE_RUN_DURATION', error: 'IMPLAUSIBLE_RUN_DURATION' },
        422
      );
    }

    if (!consumeRunTokenJti(tokenCheck.payload.jti, tokenCheck.payload.exp)) {
      return c.json(
        { persisted: false, requiresAuth: false, reason: 'RUN_TOKEN_REPLAYED', error: 'RUN_TOKEN_REPLAYED' },
        409
      );
    }

    effectiveDuration = Math.max(clientDuration, serverElapsedSeconds);
    runAttested = true;
  } else if (body.durationSeconds !== undefined && clientDuration > 0 && clientDuration < 1 && isHighTierRun) {
    return c.json(
      { persisted: false, requiresAuth: false, reason: 'IMPLAUSIBLE_RUN_DURATION', error: 'IMPLAUSIBLE_RUN_DURATION' },
      422
    );
  }

  const result = await recordAuthenticatedScore(
    {
      playerId,
      gameId,
      rawScore,
      won: body.won !== undefined ? Boolean(body.won) : undefined,
      mode: body.mode,
      difficulty: body.difficulty,
      durationSeconds: effectiveDuration,
      placement: body.placement !== undefined ? Number(body.placement) : undefined,
      challengeDate: typeof body.challengeDate === 'string' ? body.challengeDate : undefined,
      idempotencyKey: typeof body.idempotencyKey === 'string' ? body.idempotencyKey : undefined,
      isRanked: body.isRanked !== undefined ? Boolean(body.isRanked) : undefined,
      runAttested,
      meta: body.meta && typeof body.meta === 'object' ? body.meta : undefined,
    },
    c.env?.DB
  );

  return c.json(result, 200);
});

// GET /api/scores/bests - Authenticated player's Personal Bests across all games
scoringRouter.get('/bests', async (c) => {
  const playerId = c.req.header('X-Player-ID') || '';
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(playerId)) {
    return c.json({ error: 'A valid player identity is required.' }, 400);
  }

  const auth = await getPlayerAuthStatus(playerId, c.env?.DB);
  if (!auth.isGoogleAuthenticated) {
    return c.json({ requiresAuth: true, bests: {} });
  }

  const db = c.env?.DB;
  const bests: Record<string, { bestScore: number; bestStars: number; totalPlays: number }> = {};

  if (db) {
    try {
      const rows = await db
        .prepare('SELECT game_id, best_score, best_stars, total_plays FROM player_personal_bests WHERE player_id = ?')
        .bind(playerId)
        .all<any>();
      for (const r of rows.results || []) {
        bests[r.game_id] = {
          bestScore: Number(r.best_score || 0),
          bestStars: Number(r.best_stars || 0),
          totalPlays: Number(r.total_plays || 0),
        };
      }
    } catch (err) {
      console.error('[Scoring] Failed to load personal bests:', err);
    }
  } else {
    for (const [k, v] of memPersonalBests.entries()) {
      if (k.startsWith(`${playerId}:`)) {
        bests[k.slice(playerId.length + 1)] = {
          bestScore: v.bestScore,
          bestStars: v.bestStars,
          totalPlays: v.totalPlays,
        };
      }
    }
  }

  return c.json({ requiresAuth: false, bests });
});

// GET /api/scores/leaderboard - Canonical unified leaderboard reading strictly from player_score_records
scoringRouter.get('/leaderboard', async (c) => {
  const rawGame = String(c.req.query('game') || 'all').trim() || 'all';
  const game = rawGame === 'all' || rawGame === 'grand_slam' ? rawGame : canonicalizeGameId(rawGame);
  const timeframe = String(c.req.query('timeframe') || 'daily').trim();
  const date = String(c.req.query('date') || getTodayUTCDate()).trim();
  const playerId = c.req.header('X-Player-ID') || '';
  const db = c.env?.DB;

  // 0. Arcade High Scores Leaderboard (Weekly or All-Time across all ARCADE_GAME_IDS)
  const isArcadeGame = (ARCADE_GAME_IDS as readonly string[]).includes(game);
  if (timeframe === 'arcade' || isArcadeGame) {
    const arcadeGame = isArcadeGame ? game : 'galaxy-invaders';
    const arcadeScope = c.req.query('scope') === 'alltime' || timeframe === 'alltime' ? 'alltime' : 'weekly';
    const data = await getArcadeLeaderboard({ gameId: arcadeGame, timeframe: arcadeScope }, db);
    return c.json({
      timeframe: 'arcade',
      scope: arcadeScope,
      game: arcadeGame,
      title: 'Arcade Hall of Fame',
      entries: data.entries,
      podium: data.podium,
    });
  }

  // 1. Weekly All-Stars XP Leaderboard (Unified Cross-Genre XP)
  if (timeframe === 'weekly-xp' || (timeframe === 'weekly' && (game === 'all' || game === 'grand_slam'))) {
    const xpData = await getWeeklyXpLeaderboard({ requesterPlayerId: playerId }, db);
    return c.json({
      timeframe: 'weekly',
      game: 'all',
      title: 'Weekly All-Stars XP',
      weekKey: xpData.weekKey,
      entries: xpData.entries,
      podium: xpData.podium,
      userRank: xpData.userRank,
    });
  }

  if (timeframe === 'weekly') {
    const week = getCurrentWeekRange();
    if (db) {
      const rows = await db.prepare(
        `SELECT player_id, MAX(nickname) AS nickname, SUM(best_score) AS totalScore,
                SUM(best_duration) AS durationSeconds, COUNT(*) AS solvesCount
         FROM (
           SELECT COALESCE(pl.google_sub, sr.player_id) AS dedup_key, sr.player_id, pl.nickname, sr.challenge_date,
                  MAX(sr.canonical_score) AS best_score, MIN(sr.duration_seconds) AS best_duration
           FROM player_score_records sr
           JOIN players pl ON pl.id = sr.player_id
           WHERE sr.game_id = ? AND sr.challenge_date >= ? AND sr.challenge_date <= ? AND sr.canonical_score > 0
             AND pl.google_sub IS NOT NULL AND pl.google_sub != '' AND pl.is_anonymous = 0
           GROUP BY COALESCE(pl.google_sub, sr.player_id), sr.challenge_date
         )
         GROUP BY dedup_key
         ORDER BY totalScore DESC, durationSeconds ASC LIMIT 50`
      ).bind(game, week.startDate, week.endDate).all<any>();

      const entries = (rows.results || []).map((r: any, i: number) => ({
        rank: i + 1,
        nickname: r.nickname || 'Player',
        score: Number(r.totalScore || 0),
        durationSeconds: Number(r.durationSeconds || 0),
        isBot: false,
      }));
      return c.json({ timeframe: 'weekly', game, entries, podium: entries.slice(0, 3) });
    }
    return c.json({ timeframe: 'weekly', game, entries: [], podium: [] });
  }

  if (timeframe === 'alltime') {
    if (db) {
      const isAll = game === 'all' || game === 'grand_slam';
      const stmt = db.prepare(
        `SELECT player_id, MAX(nickname) AS nickname, SUM(best_score) AS totalScore,
                COUNT(*) AS solvesCount, SUM(best_duration) AS durationSeconds
         FROM (
           SELECT COALESCE(pl.google_sub, sr.player_id) AS dedup_key, sr.player_id, pl.nickname, sr.game_id, sr.challenge_date,
                  MAX(sr.canonical_score) AS best_score, MIN(sr.duration_seconds) AS best_duration
           FROM player_score_records sr
           JOIN players pl ON pl.id = sr.player_id
           WHERE ${isAll ? '' : 'sr.game_id = ? AND '}sr.canonical_score > 0
             AND pl.google_sub IS NOT NULL AND pl.google_sub != '' AND pl.is_anonymous = 0
           GROUP BY COALESCE(pl.google_sub, sr.player_id), sr.game_id, sr.challenge_date
         )
         GROUP BY dedup_key
         ORDER BY totalScore DESC, durationSeconds ASC LIMIT 50`
      );
      const rows = isAll ? await stmt.all<any>() : await stmt.bind(game).all<any>();
      const entries = (rows.results || []).map((r: any, i: number) => ({
        rank: i + 1,
        nickname: r.nickname || 'Player',
        score: Number(r.totalScore || 0),
        durationSeconds: Number(r.durationSeconds || 0),
        isBot: false,
      }));
      return c.json({ timeframe: 'alltime', game, entries, podium: entries.slice(0, 3) });
    }
    return c.json({ timeframe: 'alltime', game, entries: [], podium: [] });
  }

  if (game === 'all' || game === 'grand_slam') {
    const data = await getGrandSlamLeaderboard(date, playerId, db);
    return c.json(data);
  }

  // Individual game daily leaderboard strictly from player_score_records
  if (db) {
    const rows = await db.prepare(
      `SELECT sr.player_id, MAX(pl.nickname) AS nickname, MAX(sr.canonical_score) AS score,
              MIN(sr.duration_seconds) AS durationSeconds, MAX(sr.created_at) AS completedAt
       FROM player_score_records sr
       JOIN players pl ON pl.id = sr.player_id
       WHERE sr.game_id = ? AND sr.challenge_date = ? AND sr.canonical_score > 0
         AND pl.google_sub IS NOT NULL AND pl.google_sub != '' AND pl.is_anonymous = 0
       GROUP BY COALESCE(pl.google_sub, sr.player_id)
       ORDER BY score DESC, durationSeconds ASC, completedAt ASC LIMIT 50`
    ).bind(game, date).all<any>();
    const entries = (rows.results || []).map((r: any, i: number) => ({
      rank: i + 1,
      nickname: r.nickname || 'Player',
      score: Number(r.score || 0),
      durationSeconds: Number(r.durationSeconds || 0),
      completedAt: r.completedAt,
      isBot: false,
    }));
    return c.json({ date, game, entries, podium: entries.slice(0, 3) });
  }

  return c.json({ date, game, entries: [], podium: [] });
});

// GET /api/scores/arcade-leaderboard - Arcade High Scores (Weekly / All-Time)
scoringRouter.get('/arcade-leaderboard', async (c) => {
  const gameId = String(c.req.query('game') || 'galaxy-invaders').trim();
  const timeframe = c.req.query('timeframe') === 'alltime' ? 'alltime' : 'weekly';
  const data = await getArcadeLeaderboard({ gameId, timeframe }, c.env?.DB);
  return c.json(data);
});

// GET /api/scores/weekly-xp - Weekly All-Stars XP Leaderboard
scoringRouter.get('/weekly-xp', async (c) => {
  const requesterPlayerId = c.req.header('X-Player-ID');
  const data = await getWeeklyXpLeaderboard({ requesterPlayerId }, c.env?.DB);
  return c.json(data);
});

// GET /api/scores/rules - Public SOT config so web/admin never drift from server rules
scoringRouter.get('/rules', (c) => {
  return c.json({
    version: 2,
    archetypeCheck: { puzzle: getGameArchetype('gridlock'), arcade: getGameArchetype('galaxy-invaders') },
    config: PLATFORM_SCORING_CONFIG,
  });
});
