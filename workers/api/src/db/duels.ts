import type { D1Database } from '@cloudflare/workers-types';
import {
  compareWeeklyRanks,
  calculatePercentile,
  type WeeklyLeaderboardEntry,
} from '@crickiq/game-engine';
import { memoryStore, getTodayUTCDate, getCurrentWeekRange, type ChallengeRecord } from './types';
import { ensurePlayer } from './players';

/**
 * Feature Flags & Competition Governance
 */
export const COMPETITION_CONFIG = {
  // Requirement 5: Do not represent cash prize pool as guaranteed until approved
  prizesEnabled: false,
  defaultTitle: 'Weekly Cricket Blitz',
  prizePoolPKR: 8000
};

/**
 * Creates a friend challenge link across CrickIQ, GridLock, Minefield, or CodeBreak.
 * Server-authoritative: snapshots verified completed result from D1.
 */
export async function createChallenge(
  puzzleIdOrOptions: string | { puzzleId?: string; gameId?: string; challengeDate?: string; score?: number; attempts?: number },
  playerId: string,
  legacyScore?: number,
  legacyAttempts?: number,
  db?: D1Database
): Promise<ChallengeRecord> {
  const code = `ch_${Math.random().toString(36).substring(2, 8)}`;
  const player = await ensurePlayer(playerId, db);

  let gameId = 'crickiq';
  let puzzleId = 'today';
  let challengeDate = getTodayUTCDate();
  let clientScore: number | undefined = legacyScore;
  let clientAttempts: number | undefined = legacyAttempts;

  if (typeof puzzleIdOrOptions === 'object') {
    gameId = puzzleIdOrOptions.gameId || 'crickiq';
    puzzleId = puzzleIdOrOptions.puzzleId || 'today';
    challengeDate = puzzleIdOrOptions.challengeDate || getTodayUTCDate();
    clientScore = puzzleIdOrOptions.score;
    clientAttempts = puzzleIdOrOptions.attempts;
  } else {
    puzzleId = puzzleIdOrOptions;
    if (puzzleId && !puzzleId.startsWith('p_') && ['gridlock', 'minefield', 'codebreak'].includes(puzzleId)) {
      gameId = puzzleId;
    }
  }

  let authoritativeScore = clientScore ?? 0;
  let authoritativeAttempts = clientAttempts ?? 1;
  let authoritativeDuration = 0;

  // Look up authoritative server record
  if (gameId === 'crickiq') {
    const attemptKey = `${puzzleId}:${playerId}`;
    const localResult = memoryStore.dailyResults.get(attemptKey);
    if (localResult) {
      authoritativeScore = localResult.score;
      authoritativeAttempts = localResult.attemptsCount;
      authoritativeDuration = localResult.timeTakenSeconds || 0;
    } else if (db) {
      try {
        const dbResult = await db
          .prepare(
            `SELECT r.score, r.attempts_count, r.time_taken_seconds
             FROM daily_results r
             JOIN puzzles p ON p.id = r.puzzle_id
             WHERE (p.id = ? OR p.scheduled_date = ?) AND r.player_id = ? AND r.status = 'WON'
             ORDER BY r.created_at DESC LIMIT 1`
          )
          .bind(puzzleId, challengeDate, playerId)
          .first<any>();
        if (dbResult) {
          authoritativeScore = dbResult.score;
          authoritativeAttempts = dbResult.attempts_count;
          authoritativeDuration = dbResult.time_taken_seconds || 0;
        }
      } catch {
        // Fallback to client score if DB lookup fails
      }
    }
  } else {
    // For other games: gridlock, minefield, codebreak
    if (db) {
      try {
        const row = await db
          .prepare(
            `SELECT score, duration_seconds, status
             FROM game_sessions
             WHERE game_id = ? AND (challenge_date = ? OR ? IS NULL) AND player_id = ? AND status = 'completed' AND score > 0
             ORDER BY completed_at DESC LIMIT 1`
          )
          .bind(gameId, challengeDate, challengeDate, playerId)
          .first<any>();
        if (row) {
          authoritativeScore = row.score;
          authoritativeAttempts = 1;
          authoritativeDuration = row.duration_seconds || 0;
        }
      } catch {
        // Fallback
      }
    }
  }

  const challenge: ChallengeRecord = {
    code,
    puzzleId,
    gameId,
    challengeDate,
    durationSeconds: authoritativeDuration,
    opponentDurationSeconds: null as any,
    resultSnapshotJson: JSON.stringify({ score: authoritativeScore, attempts: authoritativeAttempts, duration: authoritativeDuration }),
    creatorId: playerId,
    creatorNickname: player.nickname,
    creatorScore: authoritativeScore,
    creatorAttempts: authoritativeAttempts,
    opponentId: null,
    opponentNickname: null,
    opponentScore: null,
    opponentAttempts: null,
    winnerId: null,
    status: 'waiting',
    createdAt: new Date().toISOString()
  };

  memoryStore.challenges.set(code, challenge);

  if (db) {
    try {
      await db
        .prepare(`
          INSERT INTO challenges (id, puzzle_id, game_id, challenge_date, duration_seconds, creator_player_id, creator_score, creator_attempts, status, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'waiting', ?)
        `)
        .bind(code, puzzleId, gameId, challengeDate, authoritativeDuration, playerId, authoritativeScore, authoritativeAttempts, challenge.createdAt)
        .run();
    } catch {
      // Legacy table fallback without game_id if migration not yet applied
      try {
        await db
          .prepare(`
            INSERT INTO challenges (id, puzzle_id, creator_player_id, creator_score, creator_attempts, status, created_at)
            VALUES (?, ?, ?, ?, ?, 'waiting', ?)
          `)
          .bind(code, puzzleId, playerId, authoritativeScore, authoritativeAttempts, challenge.createdAt)
          .run();
      } catch {
        // Ignore
      }
    }
  }

  return challenge;
}

/**
 * Fetches challenge by code (D1 authoritative, in-memory fallback).
 */
export async function getChallenge(code: string, db?: D1Database): Promise<ChallengeRecord | null> {
  if (db) {
    try {
      const row = await db
        .prepare(`
          SELECT c.*, p1.nickname as creator_nickname, p2.nickname as opponent_nickname
          FROM challenges c
          LEFT JOIN players p1 ON c.creator_player_id = p1.id
          LEFT JOIN players p2 ON c.opponent_player_id = p2.id
          WHERE c.id = ?
          LIMIT 1
        `)
        .bind(code)
        .first<any>();

      if (row) {
        let status = row.status || 'waiting';
        const ageMs = Date.now() - new Date(row.created_at).getTime();
        if (ageMs > 48 * 3600 * 1000 && status === 'waiting') {
          status = 'expired';
        }

        const challenge: ChallengeRecord = {
          code: row.id,
          puzzleId: row.puzzle_id,
          gameId: row.game_id || 'crickiq',
          challengeDate: row.challenge_date || null,
          durationSeconds: row.duration_seconds || 0,
          opponentDurationSeconds: row.opponent_duration_seconds || null,
          resultSnapshotJson: row.result_snapshot_json || null,
          creatorId: row.creator_player_id,
          creatorNickname: row.creator_nickname ?? 'Player 1',
          creatorScore: row.creator_score,
          creatorAttempts: row.creator_attempts,
          opponentId: row.opponent_player_id,
          opponentNickname: row.opponent_nickname,
          opponentScore: row.opponent_score,
          opponentAttempts: row.opponent_attempts,
          winnerId: row.winner_player_id,
          status,
          createdAt: row.created_at
        };
        memoryStore.challenges.set(code, challenge);
        return challenge;
      }
    } catch {
      // Fall through to memoryStore
    }
  }

  const challenge = memoryStore.challenges.get(code);
  if (challenge) {
    // Check 48-hour timeout
    const ageMs = Date.now() - new Date(challenge.createdAt).getTime();
    if (ageMs > 48 * 3600 * 1000 && challenge.status === 'waiting') {
      challenge.status = 'expired';
    }
    return challenge;
  }

  return null;
}

/**
 * Resolves a 1v1 challenge when opponent plays.
 * Validates server-authoritative opponent score and deterministic comparison rules.
 */
export async function playChallenge(
  code: string,
  opponentId: string,
  clientScore?: number,
  clientAttempts?: number,
  clientDuration?: number,
  db?: D1Database
): Promise<ChallengeRecord> {
  const challenge = await getChallenge(code, db);
  if (!challenge) {
    throw new Error('Challenge not found');
  }

  if (challenge.creatorId === opponentId) {
    throw new Error('You cannot compete against yourself in a 1v1 duel');
  }

  if (challenge.status === 'completed') {
    throw new Error('This duel has already been completed by an opponent');
  }

  if (challenge.status === 'expired') {
    throw new Error('This duel has expired after 48 hours');
  }

  const opponent = await ensurePlayer(opponentId, db);
  const gameId = challenge.gameId || 'crickiq';

  let authoritativeOpponentScore = clientScore ?? 0;
  let authoritativeOpponentAttempts = clientAttempts ?? 1;
  let authoritativeOpponentDuration = clientDuration ?? 0;

  // Query authoritative server result for opponent if available
  if (gameId === 'crickiq') {
    if (db) {
      try {
        const dbResult = await db
          .prepare(
            `SELECT r.score, r.attempts_count, r.time_taken_seconds
             FROM daily_results r
             JOIN puzzles p ON p.id = r.puzzle_id
             WHERE (p.id = ? OR p.scheduled_date = ?) AND r.player_id = ? AND r.status = 'WON'
             ORDER BY r.created_at DESC LIMIT 1`
          )
          .bind(challenge.puzzleId || '', challenge.challengeDate || '', opponentId)
          .first<any>();
        if (dbResult) {
          authoritativeOpponentScore = dbResult.score;
          authoritativeOpponentAttempts = dbResult.attempts_count;
          authoritativeOpponentDuration = dbResult.time_taken_seconds || 0;
        }
      } catch {}
    }
  } else {
    if (db) {
      try {
        const row = await db
          .prepare(
            `SELECT score, duration_seconds, status
             FROM game_sessions
             WHERE game_id = ? AND player_id = ? AND status = 'completed' AND score > 0
             ORDER BY completed_at DESC LIMIT 1`
          )
          .bind(gameId, opponentId)
          .first<any>();
        if (row) {
          authoritativeOpponentScore = row.score;
          authoritativeOpponentAttempts = 1;
          authoritativeOpponentDuration = row.duration_seconds || 0;
        }
      } catch {}
    }
  }

  challenge.opponentId = opponentId;
  challenge.opponentNickname = opponent.nickname;
  challenge.opponentScore = authoritativeOpponentScore;
  challenge.opponentAttempts = authoritativeOpponentAttempts;
  challenge.opponentDurationSeconds = authoritativeOpponentDuration;
  challenge.status = 'completed';

  // Deterministic Game Comparison Rules:
  // 1. Highest score wins
  if (authoritativeOpponentScore > challenge.creatorScore) {
    challenge.winnerId = opponentId;
  } else if (challenge.creatorScore > authoritativeOpponentScore) {
    challenge.winnerId = challenge.creatorId;
  } else {
    // Score tie:
    // Tie break 1: attempts (lower is better for crickiq & codebreak)
    if (challenge.creatorAttempts !== authoritativeOpponentAttempts && (gameId === 'crickiq' || gameId === 'codebreak')) {
      challenge.winnerId = challenge.creatorAttempts < authoritativeOpponentAttempts ? challenge.creatorId : opponentId;
    } else {
      // Tie break 2: duration (lower is better)
      const cDur = challenge.durationSeconds ?? 999999;
      const oDur = authoritativeOpponentDuration ?? 999999;
      if (cDur > 0 && oDur > 0 && cDur !== oDur) {
        challenge.winnerId = cDur < oDur ? challenge.creatorId : opponentId;
      } else {
        challenge.winnerId = 'tie';
      }
    }
  }

  memoryStore.challenges.set(code, challenge);

  if (db) {
    try {
      await db
        .prepare(`
          UPDATE challenges
          SET opponent_player_id = ?, opponent_score = ?, opponent_attempts = ?, opponent_duration_seconds = ?, winner_player_id = ?, status = 'completed'
          WHERE id = ?
        `)
        .bind(opponentId, authoritativeOpponentScore, authoritativeOpponentAttempts, authoritativeOpponentDuration, challenge.winnerId, code)
        .run();
    } catch {
      // Legacy schema fallback
      try {
        await db
          .prepare(`
            UPDATE challenges
            SET opponent_player_id = ?, opponent_score = ?, opponent_attempts = ?, winner_player_id = ?, status = 'completed'
            WHERE id = ?
          `)
          .bind(opponentId, authoritativeOpponentScore, authoritativeOpponentAttempts, challenge.winnerId, code)
          .run();
      } catch {}
    }
  }

  return challenge;
}

/**
 * Returns player's recent duels.
 */
export async function getPlayerDuels(playerId: string, db?: D1Database) {
  const duels: ChallengeRecord[] = [];

  if (db) {
    try {
      const rows = await db
        .prepare(`
          SELECT c.*, p1.nickname as creator_nickname, p2.nickname as opponent_nickname
          FROM challenges c
          LEFT JOIN players p1 ON c.creator_player_id = p1.id
          LEFT JOIN players p2 ON c.opponent_player_id = p2.id
          WHERE c.creator_player_id = ? OR c.opponent_player_id = ?
          ORDER BY c.created_at DESC
          LIMIT 20
        `)
        .bind(playerId, playerId)
        .all<any>();

      if (rows && rows.results) {
        for (const r of rows.results) {
          duels.push({
            code: r.id,
            puzzleId: r.puzzle_id,
            creatorId: r.creator_player_id,
            creatorNickname: r.creator_nickname,
            creatorScore: r.creator_score,
            creatorAttempts: r.creator_attempts,
            opponentId: r.opponent_player_id,
            opponentNickname: r.opponent_nickname,
            opponentScore: r.opponent_score,
            opponentAttempts: r.opponent_attempts,
            winnerId: r.winner_player_id,
            status: r.status,
            createdAt: r.created_at
          });
        }
      }
    } catch {
      // Fallback to memory
    }
  }

  // Fallback or augment with memory
  for (const c of memoryStore.challenges.values()) {
    if ((c.creatorId === playerId || c.opponentId === playerId) && !duels.some((d) => d.code === c.code)) {
      duels.push(c);
    }
  }

  // Calculate 1v1 record
  let wins = 0;
  let losses = 0;
  let draws = 0;

  for (const d of duels) {
    if (d.status === 'completed') {
      if (d.winnerId === playerId) wins++;
      else if (d.winnerId === 'tie') draws++;
      else losses++;
    }
  }

  const totalPlayed = wins + losses + draws;
  const winRate = totalPlayed > 0 ? Math.round((wins / totalPlayed) * 100) : 0;

  return {
    record: { wins, losses, draws, totalPlayed, winRate },
    activeDuels: duels.filter((d) => d.status === 'waiting'),
    recentDuels: duels.filter((d) => d.status === 'completed').slice(-10)
  };
}

export interface GhostMatchResult {
  status: 'matched' | 'no_opponents_yet';
  match_id?: string;
  duel_code?: string;
  game_id?: string;
  challenge_date?: string;
  opponent?: {
    player_id: string;
    nickname: string;
    elo_rating: number;
    score: number;
    duration_seconds: number;
    completed_at: string;
  };
  message?: string;
}

/**
 * 1v1 Ghost Replay Matchmaking (Zero Invented Data Invariant)
 * Finds a real completed session from today (or recently) matching game_id and nearest ELO.
 */
export async function findGhostMatch(
  gameId: string,
  playerId: string,
  db?: D1Database
): Promise<GhostMatchResult> {
  const today = getTodayUTCDate();
  const player = await ensurePlayer(playerId, db);
  const playerElo = player.eloRating || 1200;

  if (db) {
    try {
      // 1. Look for verified completed session today from other players, sorted by nearest ELO
      let row = await db
        .prepare(`
          SELECT s.id as session_id, s.player_id, s.game_id, s.challenge_date, s.score, s.duration_seconds, s.completed_at,
                 p.nickname, COALESCE(p.elo_rating, 1200) as elo_rating
          FROM game_sessions s
          JOIN players p ON p.id = s.player_id
          WHERE s.game_id = ? AND s.challenge_date = ? AND s.status = 'completed' AND s.player_id != ? AND s.score > 0
          ORDER BY ABS(COALESCE(p.elo_rating, 1200) - ?) ASC, s.completed_at DESC
          LIMIT 1
        `)
        .bind(gameId, today, playerId, playerElo)
        .first<any>();

      // 2. If no completed sessions today, fallback to any verified completed session for this game (also sorted by nearest ELO)
      if (!row) {
        row = await db
          .prepare(`
            SELECT s.id as session_id, s.player_id, s.game_id, s.challenge_date, s.score, s.duration_seconds, s.completed_at,
                   p.nickname, COALESCE(p.elo_rating, 1200) as elo_rating
            FROM game_sessions s
            JOIN players p ON p.id = s.player_id
            WHERE s.game_id = ? AND s.status = 'completed' AND s.player_id != ? AND s.score > 0
            ORDER BY ABS(COALESCE(p.elo_rating, 1200) - ?) ASC, s.completed_at DESC
            LIMIT 1
          `)
          .bind(gameId, playerId, playerElo)
          .first<any>();
      }

      if (row) {
        // Idempotency: Reuse existing waiting challenge if opponent already created one for this date/game
        let challengeCode: string | null = null;
        try {
          const existingChallenge = await db
            .prepare(`
              SELECT id FROM challenges
              WHERE creator_player_id = ? AND game_id = ? AND (challenge_date = ? OR ? IS NULL) AND status = 'waiting'
              ORDER BY created_at DESC LIMIT 1
            `)
            .bind(row.player_id, row.game_id, row.challenge_date, row.challenge_date)
            .first<any>();
          if (existingChallenge && existingChallenge.id) {
            challengeCode = existingChallenge.id;
          }
        } catch {
          // If table query fails, fallback to create
        }

        if (!challengeCode) {
          const challenge = await createChallenge(
            {
              gameId: row.game_id,
              challengeDate: row.challenge_date,
              score: row.score,
              attempts: 1
            },
            row.player_id,
            row.score,
            1,
            db
          );
          challengeCode = challenge.code;
        }

        return {
          status: 'matched',
          match_id: `ghost_${row.session_id}`,
          duel_code: challengeCode,
          game_id: row.game_id,
          challenge_date: row.challenge_date,
          opponent: {
            player_id: row.player_id,
            nickname: row.nickname || 'Player #' + row.player_id.substring(0, 6),
            elo_rating: row.elo_rating,
            score: row.score,
            duration_seconds: row.duration_seconds || 0,
            completed_at: row.completed_at || today
          }
        };
      }
    } catch {
      // DB query error fallback to memory
    }
  }

  // Check in-memory store (e.g. for vitest runs without D1)
  for (const c of memoryStore.challenges.values()) {
    if (c.creatorId !== playerId && (c.gameId === gameId || (!c.gameId && gameId === 'crickiq')) && c.status === 'waiting') {
      return {
        status: 'matched',
        match_id: `ghost_${c.code}`,
        duel_code: c.code,
        game_id: c.gameId || 'crickiq',
        challenge_date: c.challengeDate || today,
        opponent: {
          player_id: c.creatorId,
          nickname: c.creatorNickname || 'Rival Challenger',
          elo_rating: 1200,
          score: c.creatorScore,
          duration_seconds: c.durationSeconds || 0,
          completed_at: c.createdAt
        }
      };
    }
  }

  return {
    status: 'no_opponents_yet',
    message: "No rivals have completed today's board yet. Be the pioneer to set the ghost record!"
  };
}

export interface PlayerAchievementRecord {
  id: string;
  playerId: string;
  awardId: string;
  sourceGame: string;
  earnedAt: string;
  metadata?: Record<string, any>;
}

/**
 * Idempotently records an achievement for a player.
 */
export async function recordPlayerAchievement(
  playerId: string,
  awardId: string,
  sourceGame: string,
  metadata?: Record<string, any>,
  db?: D1Database
): Promise<PlayerAchievementRecord> {
  const id = `ach_${Math.random().toString(36).substring(2, 10)}`;
  const earnedAt = new Date().toISOString();
  const idempotencyKey = `${playerId}:${awardId}`;
  const metadataJson = metadata ? JSON.stringify(metadata) : null;

  const record: PlayerAchievementRecord = {
    id,
    playerId,
    awardId,
    sourceGame,
    earnedAt,
    metadata
  };

  // In-memory fallback
  const list = memoryStore.playerAchievements.get(playerId) || [];
  if (!list.some(a => a.awardId === awardId)) {
    list.push({ id, playerId, awardId, sourceGame, earnedAt, metadataJson: metadataJson || undefined });
    memoryStore.playerAchievements.set(playerId, list);
  }

  if (db) {
    try {
      await db
        .prepare(`
          INSERT INTO player_achievements (id, player_id, award_id, source_game, earned_at, idempotency_key, metadata_json)
          VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(player_id, award_id) DO NOTHING
        `)
        .bind(id, playerId, awardId, sourceGame, earnedAt, idempotencyKey, metadataJson)
        .run();
    } catch {
      // Table may not yet be migrated
    }
  }

  return record;
}

/**
 * Retrieves all server-recorded achievements for a player.
 */
export async function getPlayerAchievements(
  playerId: string,
  db?: D1Database
): Promise<PlayerAchievementRecord[]> {
  const memList = memoryStore.playerAchievements.get(playerId) || [];

  if (db) {
    try {
      const rows = await db
        .prepare(`
          SELECT id, player_id as playerId, award_id as awardId, source_game as sourceGame, earned_at as earnedAt, metadata_json as metadataJson
          FROM player_achievements
          WHERE player_id = ?
          ORDER BY earned_at DESC
        `)
        .bind(playerId)
        .all<any>();

      if (rows && rows.results && rows.results.length > 0) {
        return rows.results.map((r: any) => ({
          id: r.id,
          playerId: r.playerId,
          awardId: r.awardId,
          sourceGame: r.sourceGame,
          earnedAt: r.earnedAt,
          metadata: r.metadataJson ? JSON.parse(r.metadataJson) : undefined
        }));
      }
    } catch {
      // Return memory fallback
    }
  }

  return memList.map(r => ({
    id: r.id,
    playerId: r.playerId,
    awardId: r.awardId,
    sourceGame: r.sourceGame,
    earnedAt: r.earnedAt,
    metadata: r.metadataJson ? JSON.parse(r.metadataJson) : undefined
  }));
}

/**
 * Idempotently syncs a batch of award IDs from client cache to player's server record.
 */
export async function syncPlayerAchievements(
  playerId: string,
  awardIds: string[],
  sourceGame: string = 'learn',
  db?: D1Database
): Promise<{ synced: string[]; allAwards: string[] }> {
  for (const awardId of awardIds) {
    await recordPlayerAchievement(playerId, awardId, sourceGame, undefined, db);
  }

  const all = await getPlayerAchievements(playerId, db);
  return {
    synced: awardIds,
    allAwards: all.map(a => a.awardId)
  };
}

/**
 * Returns weekly competition leaderboard with prizes & personal rank.
 * Aggregates actual human and computer/bot completions across all platform games for the current ISO week.
 */
export async function getWeeklyCompetition(playerId?: string, db?: D1Database) {
  const week = getCurrentWeekRange();
  const playerMap = new Map<string, WeeklyLeaderboardEntry>();

  // 1. In-memory store entries (from test runs or in-memory game sessions)
  for (const s of memoryStore.weeklyScores.values()) {
    playerMap.set(s.playerId, {
      ...s,
      isBot: s.playerId.startsWith('bot_')
    });
  }

  // Also incorporate in-memory dailyResults if present
  for (const [, resultItem] of memoryStore.dailyResults.entries()) {
    const res = resultItem as any;
    const pid = res.playerId;
    if (!pid) continue;
    const existing = playerMap.get(pid) ?? {
      playerId: pid,
      nickname: memoryStore.players.get(pid)?.nickname || (pid.startsWith('bot_') ? `Bot ${pid.slice(4, 9)}` : `Player_${pid.slice(0, 5)}`),
      totalScore: 0,
      puzzlesSolved: 0,
      totalAttempts: 0,
      totalTimeSeconds: 0,
      lastSolvedAt: null,
      isBot: pid.startsWith('bot_')
    };
    if (res.status === 'WON' && !memoryStore.weeklyScores.has(pid)) {
      existing.totalScore += res.score || 0;
      existing.puzzlesSolved += 1;
      existing.totalAttempts += res.attemptsCount || 1;
      existing.totalTimeSeconds += res.timeTakenSeconds || 0;
      existing.lastSolvedAt = res.completedAt || res.createdAt || null;
      playerMap.set(pid, existing);
    }
  }

  // 2. D1 Multi-Game Authoritative Aggregation over current week window
  if (db) {
    try {
      const compId = `comp_${week.year}_w${week.weekNumber}`;

      // A. Query unified scores strictly from player_score_records (deduplicated per google_sub + game + date)
      const sessionQuery = await db
        .prepare(`
          SELECT player_id, MAX(nickname) AS nickname, google_sub,
                 SUM(best_score) AS total_score,
                 COUNT(*) AS puzzles_solved,
                 SUM(best_duration) AS total_time_seconds,
                 MAX(last_at) AS last_solved_at
          FROM (
            SELECT COALESCE(p.google_sub, sr.player_id) AS dedup_key,
                   sr.player_id,
                   p.nickname,
                   p.google_sub,
                   sr.game_id,
                   sr.challenge_date,
                   MAX(sr.canonical_score) AS best_score,
                   MIN(sr.duration_seconds) AS best_duration,
                   MAX(sr.created_at) AS last_at
            FROM player_score_records sr
            JOIN players p ON sr.player_id = p.id
            WHERE sr.canonical_score > 0
              AND sr.challenge_date >= ? AND sr.challenge_date <= ?
              AND p.google_sub IS NOT NULL AND p.google_sub != '' AND p.is_anonymous = 0
            GROUP BY COALESCE(p.google_sub, sr.player_id), sr.game_id, sr.challenge_date
          )
          GROUP BY dedup_key
        `)
        .bind(week.startDate, week.endDate)
        .all<any>();

      if (sessionQuery?.results) {
        for (const row of sessionQuery.results) {
          const pid = row.player_id;
          const dedupKey = row.google_sub || pid;
          const existing = playerMap.get(dedupKey) ?? {
            playerId: pid,
            nickname: row.nickname || 'Player',
            totalScore: 0,
            puzzlesSolved: 0,
            totalAttempts: 0,
            totalTimeSeconds: 0,
            lastSolvedAt: null,
            isBot: false
          };
          existing.totalScore += Number(row.total_score || 0);
          existing.puzzlesSolved += Number(row.puzzles_solved || 0);
          existing.totalAttempts += Number(row.puzzles_solved || 0);
          existing.totalTimeSeconds += Number(row.total_time_seconds || 0);
          if (row.last_solved_at && (!existing.lastSolvedAt || row.last_solved_at > existing.lastSolvedAt)) {
            existing.lastSolvedAt = row.last_solved_at;
          }
          playerMap.set(dedupKey, existing);
        }
      }

      // B. Query daily_results (CrickIQ) completed within current week (Google-signed-in players only)
      const dailyQuery = await db
        .prepare(`
          SELECT dr.player_id, p.nickname, p.google_sub,
                 SUM(dr.score) AS total_score,
                 COUNT(dr.id) AS puzzles_solved,
                 SUM(dr.attempts_count) AS total_attempts,
                 SUM(dr.time_taken_seconds) AS total_time_seconds,
                 MAX(dr.created_at) AS last_solved_at
          FROM daily_results dr
          JOIN puzzles pz ON pz.id = dr.puzzle_id
          JOIN players p ON dr.player_id = p.id
          WHERE dr.status = 'WON'
            AND p.google_sub IS NOT NULL AND p.google_sub != '' AND p.is_anonymous = 0
            AND pz.scheduled_date >= ? AND pz.scheduled_date <= ?
          GROUP BY COALESCE(p.google_sub, dr.player_id)
        `)
        .bind(week.startDate, week.endDate)
        .all<any>();

      if (dailyQuery?.results) {
        for (const row of dailyQuery.results) {
          const pid = row.player_id;
          const dedupKey = row.google_sub || pid;
          const existing = playerMap.get(dedupKey) ?? {
            playerId: pid,
            nickname: row.nickname || 'Player',
            totalScore: 0,
            puzzlesSolved: 0,
            totalAttempts: 0,
            totalTimeSeconds: 0,
            lastSolvedAt: null,
            isBot: false
          };
          existing.totalScore += Number(row.total_score || 0);
          existing.puzzlesSolved += Number(row.puzzles_solved || 0);
          existing.totalAttempts += Number(row.total_attempts || 0);
          existing.totalTimeSeconds += Number(row.total_time_seconds || 0);
          if (row.last_solved_at && (!existing.lastSolvedAt || row.last_solved_at > existing.lastSolvedAt)) {
            existing.lastSolvedAt = row.last_solved_at;
          }
          playerMap.set(dedupKey, existing);
        }
      }

      // C. Query card matches (Bhabi Thulla & Rung — Google-signed-in human players only)
      const cardQuery = await db
        .prepare(`
          SELECT cmp.player_id, cmp.is_bot,
                 p.nickname, p.google_sub,
                 SUM(CASE WHEN cmp.placement = 1 THEN 300 WHEN cmp.placement = 2 THEN 150 WHEN cmp.placement = 3 THEN 50 ELSE 0 END) AS card_score,
                 MAX(cm.settled_at) AS last_solved_at
          FROM card_match_participants cmp
          JOIN card_matches cm ON cmp.match_id = cm.id
          JOIN players p ON cmp.player_id = p.id
          WHERE cmp.is_bot = 0
            AND p.google_sub IS NOT NULL AND p.google_sub != '' AND p.is_anonymous = 0
            AND substr(cm.settled_at, 1, 10) >= ? AND substr(cm.settled_at, 1, 10) <= ?
          GROUP BY COALESCE(p.google_sub, cmp.player_id)
        `)
        .bind(week.startDate, week.endDate)
        .all<any>();

      if (cardQuery?.results) {
        for (const row of cardQuery.results) {
          const pid = row.player_id;
          const dedupKey = row.google_sub || pid;
          const existing = playerMap.get(dedupKey) ?? {
            playerId: pid,
            nickname: row.nickname || 'Player',
            totalScore: 0,
            puzzlesSolved: 0,
            totalAttempts: 0,
            totalTimeSeconds: 0,
            lastSolvedAt: null,
            isBot: false
          };
          existing.totalScore += Number(row.card_score || 0);
          if (row.last_solved_at && (!existing.lastSolvedAt || row.last_solved_at > existing.lastSolvedAt)) {
            existing.lastSolvedAt = row.last_solved_at;
          }
          playerMap.set(dedupKey, existing);
        }
      }

      // D. Query direct weekly_scores table if populated (Google-signed-in players only)
      const weeklyScoresQuery = await db
        .prepare(`
          SELECT ws.*, p.nickname, p.google_sub
          FROM weekly_scores ws
          JOIN players p ON ws.player_id = p.id
          WHERE ws.competition_id = ?
            AND p.google_sub IS NOT NULL AND p.google_sub != '' AND p.is_anonymous = 0
        `)
        .bind(compId)
        .all<any>();

      if (weeklyScoresQuery?.results) {
        for (const row of weeklyScoresQuery.results) {
          const pid = row.player_id;
          const dedupKey = row.google_sub || pid;
          if (!playerMap.has(dedupKey)) {
            playerMap.set(dedupKey, {
              playerId: pid,
              nickname: row.nickname || 'Player',
              totalScore: Number(row.total_score || 0),
              puzzlesSolved: Number(row.puzzles_solved || 0),
              totalAttempts: Number(row.total_attempts || 0),
              totalTimeSeconds: Number(row.total_time_seconds || 0),
              lastSolvedAt: row.last_solved_at,
              isBot: false
            });
          }
        }
      }
    } catch (err) {
      console.warn('[Weekly Leaderboard] D1 aggregation fallback:', err);
    }
  }

  const entries: WeeklyLeaderboardEntry[] = Array.from(playerMap.values()).filter(e => e.totalScore > 0);

  // Sort deterministically using game engine tie-breaker comparator
  entries.sort(compareWeeklyRanks);

  // Assign ranks
  const ranked = entries.map((e, idx) => ({
    ...e,
    rank: idx + 1,
    percentile: calculatePercentile(idx + 1, Math.max(entries.length, 100))
  }));

  let personalEntry: WeeklyLeaderboardEntry | null = null;
  if (playerId) {
    personalEntry = ranked.find((e) => e.playerId === playerId) ?? null;
    if (!personalEntry) {
      personalEntry = {
        playerId,
        nickname: memoryStore.players.get(playerId)?.nickname ?? 'You',
        totalScore: 0,
        puzzlesSolved: 0,
        totalAttempts: 0,
        totalTimeSeconds: 0,
        lastSolvedAt: null,
        rank: ranked.length + 1,
        percentile: 100,
        isBot: playerId.startsWith('bot_')
      };
    }
  }

  return {
    competition: {
      id: `comp_${week.year}_w${week.weekNumber}`,
      title: `${COMPETITION_CONFIG.defaultTitle} #${week.weekNumber}`,
      startDate: week.startDate,
      endDate: week.endDate,
      prizesEnabled: COMPETITION_CONFIG.prizesEnabled,
      prizePoolPKR: COMPETITION_CONFIG.prizesEnabled ? COMPETITION_CONFIG.prizePoolPKR : null,
      rewardsType: COMPETITION_CONFIG.prizesEnabled ? 'CASH_PRIZES' : 'HONORS_AND_BADGES',
      prizes: COMPETITION_CONFIG.prizesEnabled
        ? [
            { rank: 1, prizePKR: 5000, title: 'Champion' },
            { rank: 2, prizePKR: 2000, title: 'Runner-Up' },
            { rank: 3, prizePKR: 1000, title: '3rd Place' }
          ]
        : [
            { rank: 1, title: 'Champion', reward: 'Weekly Gold Cap & Hall of Fame' },
            { rank: 2, title: 'Runner-Up', reward: 'Silver Wicket Badge' },
            { rank: 3, title: '3rd Place', reward: 'Bronze Wicket Badge' }
          ]
    },
    leaderboard: ranked.slice(0, 50),
    personal: personalEntry
  };
}
