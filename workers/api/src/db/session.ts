import type { D1Database } from '@cloudflare/workers-types';
import {
  computePlatformStreaks,
  evaluatePlatformBadges,
  calculateDailyGrandSlam,
  compareGrandSlamRankings,
  type DailyGameCompletionFact,
  type DailyGrandSlamPlayerSummary,
  type RawGameResult,
} from '@crickiq/game-engine';
import { getActivePlatformBrandSkins } from '../brand-skins';
import { getOrCreateWallet, getPendingMilestones, getPlayerShopEntitlements } from '../wallet';
import { getDailyRewardedArcadeRuns } from '../scoring';
import { getPlatformDailyGameIds } from '../registry';
import { getTodayUTCDate, memoryStore } from './types';
import { ensurePlayer } from './players';
import { getPuzzleByScheduledDate } from './puzzles';
import { getPlayerDuels, getWeeklyCompetition, getPlayerAchievements } from './duels';

/**
 * Consolidated Central Session State
 * Serves 100% of read data across all screens in a single edge round-trip.
 */
export const PLATFORM_DAILY_GAMES = getPlatformDailyGameIds();

export async function getSessionState(playerId: string, db?: D1Database) {
  const now = new Date();
  const serverTimeUTC = now.toISOString();

  // Seconds until next 00:00:00 UTC daily drop
  const nextMidnight = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0));
  const secondsUntilNextWicket = Math.max(0, Math.floor((nextMidnight.getTime() - now.getTime()) / 1000));

  const todayStr = getTodayUTCDate();

  // 1. Initial Batch: Ensure Player, Wallet, Shop Entitlements, Daily Arcade Runs, and Daily Puzzle concurrently (sub-100ms)
  const [player, wallet, shopEntitlements, dailyRewardedArcadeRuns, puzzle] = await Promise.all([
    ensurePlayer(playerId, db),
    getOrCreateWallet(playerId, db),
    getPlayerShopEntitlements(playerId, db),
    getDailyRewardedArcadeRuns(playerId, db),
    getPuzzleByScheduledDate(todayStr, db)
  ]);

  // 2. Parallel Secondary Batch: Run all independent queries concurrently via Promise.all
  const [
    todayResultRow,
    duelsData,
    weeklyData,
    grandSlamData,
    cricketRows,
    scoreRecordRows,
    playerAchievements,
    pendingMilestones
  ] = await Promise.all([
    db && puzzle
      ? db.prepare(
          'SELECT status, attempts_count, score, time_taken_seconds, share_grid FROM daily_results WHERE puzzle_id = ? AND player_id = ? LIMIT 1'
        ).bind(puzzle.id, playerId).first<any>().catch((e) => {
          console.error('getSessionState daily_results error:', e);
          return null;
        })
      : Promise.resolve(null),
    getPlayerDuels(playerId, db),
    getWeeklyCompetition(playerId, db),
    getGrandSlamLeaderboard(todayStr, playerId, db),
    db
      ? db.prepare(
          'SELECT p.scheduled_date AS date, r.score, r.time_taken_seconds AS duration, r.attempts_count FROM daily_results r JOIN puzzles p ON p.id = r.puzzle_id WHERE r.player_id = ? AND r.status = "WON"'
        ).bind(playerId).all<any>().catch((e) => {
          console.error('getSessionState cricketRows error:', e);
          return { results: [] };
        })
      : Promise.resolve({ results: [] }),
    db
      ? db.prepare(
          'SELECT game_id, challenge_date, MAX(canonical_score) AS score, MIN(duration_seconds) AS duration_seconds FROM player_score_records WHERE player_id = ? AND canonical_score > 0 GROUP BY game_id, challenge_date'
        ).bind(playerId).all<any>().catch(() => ({ results: [] }))
      : Promise.resolve({ results: [] }),
    getPlayerAchievements(playerId, db),
    getPendingMilestones(playerId, db)
  ]);

  // 3. Today's Puzzle & Player Outcome
  let todayWicket: any = {
    id: puzzle?.id || `puz_${todayStr.replace(/-/g, '')}`,
    dayNumber: 42,
    date: todayStr,
    category: puzzle?.category || 'cricketer',
    difficulty: puzzle?.difficulty || 'medium',
    hasPlayed: false,
    isCompleted: false,
    score: 0,
    attemptsCount: 0,
    timeTakenSeconds: 0,
    status: null
  };

  if (todayResultRow) {
    todayWicket.hasPlayed = true;
    todayWicket.isCompleted = true;
    todayWicket.status = todayResultRow.status;
    todayWicket.score = todayResultRow.score;
    todayWicket.attemptsCount = todayResultRow.attempts_count;
    todayWicket.timeTakenSeconds = todayResultRow.time_taken_seconds;
    todayWicket.shareGrid = todayResultRow.share_grid;
  } else {
    // Memory fallback for todayWicket
    const memResult = memoryStore.dailyResults.get(`${puzzle?.id || todayStr}_${playerId}`);
    if (memResult) {
      todayWicket.hasPlayed = true;
      todayWicket.isCompleted = true;
      todayWicket.status = memResult.status;
      todayWicket.score = memResult.score;
      todayWicket.attemptsCount = memResult.attemptsCount;
      todayWicket.timeTakenSeconds = memResult.timeTakenSeconds;
      todayWicket.shareGrid = memResult.shareGrid;
    }
  }

  // 4. Platform Streaks, Multi-Game Career Aggregations & Trophy Room
  const completionFacts: DailyGameCompletionFact[] = [];
  const activeGameIds = getPlatformDailyGameIds();
  const guessDist: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  let cricketWins = 0;
  let cricketPlayed = 0;

  const perGameWins: Record<string, number> = {
    crickiq: 0
  };
  const perGameTotals: Record<string, { started: number; completed: number; won: number; bestDuration: number | null }> = {
    crickiq: {
      started: 0,
      completed: 0,
      won: 0,
      bestDuration: todayWicket.timeTakenSeconds || null
    }
  };
  for (const gid of activeGameIds) {
    perGameWins[gid] = 0;
    perGameTotals[gid] = { started: 0, completed: 0, won: 0, bestDuration: null };
  }

  // CrickIQ historical wins from DB
  (cricketRows?.results || []).forEach((row: any) => {
    cricketWins += 1;
    cricketPlayed += 1;
    completionFacts.push({
      gameId: 'crickiq',
      challengeDate: row.date,
      won: true,
      score: row.score || 0,
      durationSeconds: row.duration || 0
    });
    if (row.attempts_count && row.attempts_count >= 1 && row.attempts_count <= 6) {
      guessDist[row.attempts_count] = (guessDist[row.attempts_count] || 0) + 1;
    }
  });

  // Memory fallback for CrickIQ
  if (todayWicket.hasPlayed && todayWicket.status === 'WON' && !completionFacts.some(f => f.gameId === 'crickiq' && f.challengeDate === todayStr)) {
    cricketWins += 1;
    cricketPlayed += 1;
    completionFacts.push({
      gameId: 'crickiq',
      challengeDate: todayStr,
      won: true,
      score: todayWicket.score,
      durationSeconds: todayWicket.timeTakenSeconds
    });
    if (todayWicket.attemptsCount >= 1 && todayWicket.attemptsCount <= 6) {
      guessDist[todayWicket.attemptsCount] = (guessDist[todayWicket.attemptsCount] || 0) + 1;
    }
  }

  perGameWins.crickiq = cricketWins;
  if (perGameTotals.crickiq) {
    perGameTotals.crickiq.won = cricketWins;
    perGameTotals.crickiq.completed = cricketPlayed;
    perGameTotals.crickiq.started = cricketPlayed;
  }

  // Unified player_score_records (deduplicated per game_id + challenge_date)
  const seenGameDateKeys = new Set<string>();
  (scoreRecordRows?.results || []).forEach((row: any) => {
    if (!row.game_id || !row.challenge_date) return;
    const gameId = String(row.game_id);
    const challengeDate = String(row.challenge_date);
    const key = `${gameId}::${challengeDate}`;
    if (seenGameDateKeys.has(key)) return;
    seenGameDateKeys.add(key);
    const score = Number(row.score || 0);
    const durationSeconds = Number(row.duration_seconds || 0);
    const isWon = score > 0;
    completionFacts.push({
      gameId,
      challengeDate,
      won: isWon,
      score,
      durationSeconds
    });
    if (isWon) {
      perGameWins[gameId] = (perGameWins[gameId] || 0) + 1;
    }
    if (perGameTotals[gameId]) {
      perGameTotals[gameId]!.completed += 1;
      if (isWon) perGameTotals[gameId]!.won += 1;
      if (durationSeconds && (!perGameTotals[gameId]!.bestDuration || durationSeconds < perGameTotals[gameId]!.bestDuration!)) {
        perGameTotals[gameId]!.bestDuration = durationSeconds;
      }
    }
  });

  const memStreak = memoryStore.streaks.get(playerId) ?? {
    current: 0,
    max: 0,
    played: 0,
    wins: 0,
    lastDate: null
  };

  const effectiveCricketPlayed = Math.max(cricketPlayed, memStreak.played || 0);
  const effectiveCricketWins = Math.max(cricketWins, memStreak.wins || 0);
  const effectiveCricketStreak = Math.max(memStreak.current || 0, cricketWins > 0 ? 1 : 0);

  let totalPlatformPlayed = effectiveCricketPlayed;
  let totalPlatformWins = effectiveCricketWins;
  let allDurations: number[] = [];

  for (const [gid, tot] of Object.entries(perGameTotals)) {
    if (gid !== 'crickiq') {
      totalPlatformPlayed += tot.completed;
      totalPlatformWins += tot.won;
    }
    if (tot.bestDuration) {
      allDurations.push(tot.bestDuration);
    }
  }

  const platformWinRate = totalPlatformPlayed > 0
    ? Math.round((totalPlatformWins / totalPlatformPlayed) * 100)
    : 0;

  // Average deliveries in CrickIQ wins
  let totalBallsInWins = 0;
  for (let b = 1; b <= 6; b++) {
    totalBallsInWins += (guessDist[b] || 0) * b;
  }
  const avgBallsPerSolve = effectiveCricketWins > 0 ? (totalBallsInWins / effectiveCricketWins).toFixed(1) : '—';

  // Median duration calculation
  let medianSolveSeconds = todayWicket.timeTakenSeconds || 52;
  if (allDurations.length > 0) {
    allDurations.sort((a, b) => a - b);
    const mid = Math.floor(allDurations.length / 2);
    const midVal = allDurations[mid] ?? 52;
    const prevVal = allDurations[mid - 1] ?? midVal;
    medianSolveSeconds = allDurations.length % 2 !== 0 ? midVal : Math.round((prevVal + midVal) / 2);
  }

  let fastestSolve: number | null = null;
  for (let i = 1; i <= 6; i++) {
    if ((guessDist[i] || 0) > 0) {
      fastestSolve = i;
      break;
    }
  }

  const platformStreaks = computePlatformStreaks(completionFacts, activeGameIds, todayStr);
  const badges = evaluatePlatformBadges({
    cricketStreak: effectiveCricketStreak,
    cricketTotalPlayed: effectiveCricketPlayed,
    cricketTotalWins: effectiveCricketWins,
    cricketGuessDistribution: guessDist,
    cricketDuelsWon: duelsData.record.wins,
    platformStreaks,
    perGameWins
  });

  const gsRankedList = grandSlamData.entries || [];
  const rankedList = weeklyData.leaderboard || [];

  const todayCompletedGameIds = Array.from(new Set(
    completionFacts
      .filter(f => f.challengeDate === todayStr && f.won)
      .map(f => f.gameId)
  ));

  const isAnonymous = !player.googleSub && Boolean(player.isAnonymous);

  return {
    serverTimeUTC,
    secondsUntilNextWicket,
    todayWicket,
    player: {
      id: player.id,
      nickname: player.nickname,
      email: player.email || null,
      avatarUrl: player.avatarUrl || null,
      isAnonymous,
      googleSub: player.googleSub || null,
      linkedAt: player.linkedAt || null,
      eloRating: player.eloRating || 1200,
      level: Math.max(1, Math.floor(totalPlatformWins / 5) + 1),
      streak: {
        current: Math.max(platformStreaks.platformStreak.current, effectiveCricketStreak),
        max: Math.max(platformStreaks.platformStreak.max, memStreak.max || 0),
        lastPlayedDate: platformStreaks.platformStreak.lastDate || memStreak.lastDate
      },
      stats: {
        totalPlayed: totalPlatformPlayed,
        totalWins: totalPlatformWins,
        winRate: platformWinRate,
        avgBallsPerSolve,
        fastestSolve,
        medianSolveSeconds,
        guessDistribution: guessDist
      },
      duels: {
        played: duelsData.record.totalPlayed,
        won: duelsData.record.wins,
        lost: duelsData.record.losses,
        draws: duelsData.record.draws,
        winRate: duelsData.record.winRate,
        activeCount: duelsData.activeDuels.length,
        items: duelsData.activeDuels.concat(duelsData.recentDuels)
      },
      badges,
      achievements: playerAchievements,
      wallet: {
        balance: wallet.balance,
        lifetimeEarned: wallet.lifetimeEarned,
        lifetimeSpent: wallet.lifetimeSpent
      },
      entitlements: {
        adFreePass: shopEntitlements.adFreePass,
        activePasses: shopEntitlements.activePasses,
        unlockedCosmetics: shopEntitlements.unlockedCosmetics,
        equippedCosmetics: shopEntitlements.equippedCosmetics
      },
      dailyRewardedArcadeRuns,
      pendingMilestones: pendingMilestones || [],
      preferences: {
        locale: player.preferredLanguage || 'en',
        hapticsEnabled: true,
        notificationsEnabled: false
      }
    },
    leaderboard: gsRankedList.length > 0 ? {
      competitionId: `grand_slam_${todayStr}`,
      competitionTitle: 'Daily Grand Slam',
      game: 'all',
      gamesTotal: activeGameIds.length,
      entries: gsRankedList.map((r: any) => ({
        ...r,
        isBot: Boolean(r.isBot || r.playerId?.startsWith('bot_'))
      })),
      podium: gsRankedList.slice(0, 3).map((r: any) => ({
        rank: r.rank,
        nickname: r.nickname,
        score: r.score,
        totalScore: r.score,
        durationSeconds: r.durationSeconds,
        totalDurationSeconds: r.durationSeconds,
        tries: r.durationSeconds ? `${r.durationSeconds}s` : '1 try',
        solved: r.gamesSolved,
        gamesSolved: r.gamesSolved,
        isBot: Boolean(r.isBot || r.playerId?.startsWith('bot_'))
      })),
      topPlayers: gsRankedList.slice(3, 8).map((r: any) => ({
        rank: r.rank,
        nickname: r.nickname,
        score: r.score,
        totalScore: r.score,
        durationSeconds: r.durationSeconds,
        totalDurationSeconds: r.durationSeconds,
        tries: r.durationSeconds ? `${r.durationSeconds}s` : '1 try',
        solved: r.gamesSolved,
        gamesSolved: r.gamesSolved,
        isBot: Boolean(r.isBot || r.playerId?.startsWith('bot_'))
      })),
      userRank: grandSlamData.personal ? {
        rank: grandSlamData.personal.rank,
        score: grandSlamData.personal.score || 0,
        totalScore: grandSlamData.personal.score || 0,
        durationSeconds: grandSlamData.personal.durationSeconds || 0,
        totalDurationSeconds: grandSlamData.personal.durationSeconds || 0,
        tries: `${grandSlamData.personal.durationSeconds || 0}s`,
        percentile: grandSlamData.personal.rank ? (grandSlamData.personal.percentile ? `Top ${grandSlamData.personal.percentile}%` : 'Top 10%') : 'Unranked'
      } : null
    } : {
      competitionId: weeklyData.competition.id,
      competitionTitle: 'Weekly Championship',
      game: 'all',
      gamesTotal: activeGameIds.length,
      entries: rankedList.map((r: any) => ({
        rank: r.rank,
        nickname: r.nickname,
        score: r.totalScore,
        totalScore: r.totalScore,
        durationSeconds: r.totalTimeSeconds,
        totalDurationSeconds: r.totalTimeSeconds,
        tries: r.totalAttempts ? `${r.totalAttempts} tries` : '1 try',
        solved: r.puzzlesSolved,
        gamesSolved: r.puzzlesSolved,
        isBot: Boolean(r.isBot || r.playerId?.startsWith('bot_'))
      })),
      podium: rankedList.slice(0, 3).map((r: any) => ({
        rank: r.rank,
        nickname: r.nickname,
        score: r.totalScore,
        totalScore: r.totalScore,
        durationSeconds: r.totalTimeSeconds,
        totalDurationSeconds: r.totalTimeSeconds,
        tries: r.totalAttempts ? `${r.totalAttempts} tries` : '1 try',
        solved: r.puzzlesSolved,
        gamesSolved: r.puzzlesSolved,
        isBot: Boolean(r.isBot || r.playerId?.startsWith('bot_'))
      })),
      topPlayers: rankedList.slice(3, 8).map((r: any) => ({
        rank: r.rank,
        nickname: r.nickname,
        score: r.totalScore,
        totalScore: r.totalScore,
        durationSeconds: r.totalTimeSeconds,
        totalDurationSeconds: r.totalTimeSeconds,
        tries: r.totalAttempts ? `${r.totalAttempts} tries` : '1 try',
        solved: r.puzzlesSolved,
        gamesSolved: r.puzzlesSolved,
        isBot: Boolean(r.isBot || r.playerId?.startsWith('bot_'))
      })),
      userRank: weeklyData.personal ? {
        rank: weeklyData.personal.rank,
        score: weeklyData.personal.totalScore,
        totalScore: weeklyData.personal.totalScore,
        tries: weeklyData.personal.totalAttempts,
        percentile: weeklyData.personal.percentile ? `Top ${weeklyData.personal.percentile}%` : 'Unranked'
      } : null
    },
    weekly: {
      competition: weeklyData.competition,
      entries: rankedList.map((r: any) => ({
        rank: r.rank,
        playerId: r.playerId,
        nickname: r.nickname,
        isBot: Boolean(r.isBot || r.playerId?.startsWith('bot_')),
        score: r.totalScore,
        totalScore: r.totalScore,
        puzzlesSolved: r.puzzlesSolved,
        totalTimeSeconds: r.totalTimeSeconds,
        percentile: r.percentile
      })),
      leaderboard: rankedList.map((r: any) => ({
        rank: r.rank,
        playerId: r.playerId,
        nickname: r.nickname,
        isBot: Boolean(r.isBot || r.playerId?.startsWith('bot_')),
        score: r.totalScore,
        totalScore: r.totalScore,
        puzzlesSolved: r.puzzlesSolved,
        totalTimeSeconds: r.totalTimeSeconds,
        percentile: r.percentile
      })),
      podium: rankedList.slice(0, 3).map((r: any) => ({
        rank: r.rank,
        playerId: r.playerId,
        nickname: r.nickname,
        isBot: Boolean(r.isBot || r.playerId?.startsWith('bot_')),
        score: r.totalScore,
        totalScore: r.totalScore
      })),
      personal: weeklyData.personal ? {
        rank: weeklyData.personal.rank,
        playerId: weeklyData.personal.playerId,
        nickname: weeklyData.personal.nickname,
        isBot: Boolean(weeklyData.personal.isBot),
        score: weeklyData.personal.totalScore,
        totalScore: weeklyData.personal.totalScore,
        puzzlesSolved: weeklyData.personal.puzzlesSolved,
        percentile: weeklyData.personal.percentile
      } : null
    },
    platform: {
      today: {
        date: todayStr,
        gamesTotal: activeGameIds.length,
        totalEligible: activeGameIds.length,
        gamesCompleted: platformStreaks.today.completedCount,
        completedCount: platformStreaks.today.completedCount,
        completedGameIds: todayCompletedGameIds,
        isGrandSlam: platformStreaks.today.isGrandSlam
      },
      streaks: {
        platformDaily: {
          current: platformStreaks.platformStreak.current,
          max: platformStreaks.platformStreak.max
        },
        grandSlam: {
          current: platformStreaks.grandSlamStreak.current,
          max: platformStreaks.grandSlamStreak.max
        }
      },
      career: perGameTotals
    },
    brandSkins: await getActivePlatformBrandSkins(db)
  };
}

interface GrandSlamCacheEntry {
  dateStr: string;
  cachedAt: number;
  summaries: DailyGrandSlamPlayerSummary[];
}

let grandSlamCache: GrandSlamCacheEntry | null = null;
const GRAND_SLAM_CACHE_TTL_MS = 10_000; // 10-second edge cache for multi-thousand player scalability

export function invalidateGrandSlamCache() {
  grandSlamCache = null;
}

/**
 * Multi-Game Daily Grand Slam Leaderboard
 * Computes deterministic multi-game rankings with 5,100 score cap and tie-breakers.
 * Optimized with Promise.all and edge caching for thousands of parallel users.
 */
export async function getGrandSlamLeaderboard(
  dateStr: string,
  requesterPlayerId?: string,
  db?: D1Database
) {
  const activeGameIds = PLATFORM_DAILY_GAMES;
  let summaries: DailyGrandSlamPlayerSummary[] = [];

  // Check 10s edge memory cache
  const now = Date.now();
  if (grandSlamCache && grandSlamCache.dateStr === dateStr && (now - grandSlamCache.cachedAt < GRAND_SLAM_CACHE_TTL_MS)) {
    summaries = grandSlamCache.summaries;
  } else {
    const playerResults = new Map<string, { playerId: string; nickname: string; results: RawGameResult[] }>();

    if (db) {
      try {
        // Query strictly from unified player_score_records (deduplicated by google_sub + game_id)
        const scoreRecordRows = await db.prepare(
          `SELECT sr.player_id, pl.google_sub, pl.nickname, sr.game_id, MAX(sr.canonical_score) AS score, MIN(sr.duration_seconds) AS duration_seconds, MAX(sr.created_at) AS completed_at
           FROM player_score_records sr
           JOIN players pl ON pl.id = sr.player_id
           WHERE sr.challenge_date = ? AND sr.archetype = 'puzzle' AND sr.canonical_score > 0 AND pl.google_sub IS NOT NULL AND pl.google_sub != '' AND pl.is_anonymous = 0
           GROUP BY COALESCE(pl.google_sub, sr.player_id), sr.game_id`
        ).bind(dateStr).all<any>().catch(() => ({ results: [] }));

        (scoreRecordRows?.results || []).forEach((row) => {
          const dedupKey = row.google_sub || row.player_id;
          let entry = playerResults.get(dedupKey);
          if (!entry) {
            entry = { playerId: row.player_id, nickname: row.nickname || 'Player', results: [] };
            playerResults.set(dedupKey, entry);
          }
          entry.results.push({
            gameId: row.game_id,
            challengeDate: dateStr,
            won: true,
            rawScore: row.score || 0,
            durationSeconds: row.duration_seconds || 0,
            completedAt: row.completed_at
          });
        });
      } catch (err) {
        console.error('Error fetching Grand Slam leaderboard data:', err);
      }
    }

    // Calculate summaries for each deduplicated player
    for (const [, data] of playerResults.entries()) {
      const summary = calculateDailyGrandSlam(data.playerId, data.nickname, dateStr, data.results, activeGameIds);
      summaries.push(summary);
    }

    // Sort deterministically
    summaries.sort(compareGrandSlamRankings);

    // Update edge cache
    grandSlamCache = {
      dateStr,
      cachedAt: now,
      summaries
    };
  }

  const rankedEntries = summaries.map((s, idx) => {
    const gameBreakdown: Record<string, number> = {
      crickiq: s.gameScores['crickiq']?.normalizedScore || 0
    };
    for (const gid of activeGameIds) {
      gameBreakdown[gid] = s.gameScores[gid]?.normalizedScore || 0;
    }

    return {
      rank: idx + 1,
      playerId: s.playerId,
      nickname: s.nickname,
      score: s.totalGrandSlamScore,
      totalScore: s.totalGrandSlamScore,
      gamesSolved: s.gamesSolvedCount,
      isGrandSlam: s.isGrandSlam,
      isBot: Boolean(s.playerId?.startsWith('bot_')),
      bonusScore: s.bonusScore,
      durationSeconds: s.totalDurationSeconds,
      totalDurationSeconds: s.totalDurationSeconds,
      gameBreakdown
    };
  });

  let personal: any = null;
  if (requesterPlayerId) {
    const idx = rankedEntries.findIndex((e) => e.playerId === requesterPlayerId);
    if (idx >= 0) {
      personal = rankedEntries[idx];
    } else {
      personal = {
        rank: null,
        playerId: requesterPlayerId,
        score: 0,
        gamesSolved: 0,
        isGrandSlam: false,
        bonusScore: 0,
        durationSeconds: 0
      };
    }
  }

  return {
    date: dateStr,
    game: 'all',
    title: 'Daily Grand Slam',
    formulaVersion: 1,
    maxScoreCap: 5100,
    gamesTotal: activeGameIds.length,
    entries: rankedEntries.slice(0, 50),
    personal
  };
}
