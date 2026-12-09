import type { D1Database } from '@cloudflare/workers-types';
import { SEED_PUZZLES } from '@crickiq/content';
import {
  PuzzleRecord,
  PublicPuzzleDTO,
  ProgressiveHint,
  TerminalResultDTO,
  MAX_ATTEMPTS,
  CATEGORY_LABELS,
} from '@crickiq/shared';
import {
  isGuessCorrect,
  calculateScore,
  calculateNextStreak,
  generateShareGrid,
  calculateWeeklyPoints,
} from '@crickiq/game-engine';
import { memoryStore, getCurrentWeekRange, type Env, type SponsorInfo } from './types';
import { ensurePlayer } from './players';

const puzzleCache = new Map<string, { puzzle: PuzzleRecord; expiresAt: number }>();

export function invalidatePuzzleCache() {
  puzzleCache.clear();
}

/**
 * Fetches a puzzle definition (seed fallback or D1 with edge isolate caching).
 */
export async function getPuzzleByScheduledDate(dateStr: string, db?: D1Database): Promise<PuzzleRecord | null> {
  const now = Date.now();
  const cached = puzzleCache.get(dateStr);
  if (cached && cached.expiresAt > now) {
    return cached.puzzle;
  }

  if (db) {
    try {
      const row = await db
        .prepare('SELECT * FROM puzzles WHERE scheduled_date = ? AND status = ? LIMIT 1')
        .bind(dateStr, 'published')
        .first<any>();

      if (row) {
        const hints = await db
          .prepare('SELECT hint_order as "order", hint_text as text FROM puzzle_hints WHERE puzzle_id = ? ORDER BY hint_order ASC')
          .bind(row.id)
          .all<{ order: number; text: string }>();

        const puzzle: PuzzleRecord = {
          id: row.id,
          schema_version: row.schema_version,
          category: row.category,
          difficulty: row.difficulty,
          scheduled_date: row.scheduled_date,
          question: row.question,
          correct_answer: row.correct_answer,
          accepted_variants: JSON.parse(row.accepted_variants || '[]'),
          progressive_hints: hints.results || [],
          explanation: row.explanation,
          source_notes: row.source_notes,
          status: row.status,
          created_at: row.created_at,
          updated_at: row.updated_at
        };

        // Cache for 5 minutes in isolate memory to withstand high concurrent traffic
        puzzleCache.set(dateStr, { puzzle, expiresAt: now + 300_000 });
        return puzzle;
      }
    } catch {
      // Fall through to memory/seed
    }
  }

  // Fallback to static seed datasets
  for (const p of memoryStore.customPuzzles.values()) {
    if (p.scheduled_date === dateStr) return p;
  }
  const found = SEED_PUZZLES.find((p) => p.scheduled_date === dateStr);
  return found ?? SEED_PUZZLES[0] ?? null;
}

/**
 * Fetches puzzle by ID.
 */
export async function getPuzzleById(id: string, db?: D1Database): Promise<PuzzleRecord | null> {
  if (db) {
    try {
      const row = await db
        .prepare('SELECT * FROM puzzles WHERE id = ? LIMIT 1')
        .bind(id)
        .first<any>();

      if (row) {
        const hints = await db
          .prepare('SELECT hint_order as "order", hint_text as text FROM puzzle_hints WHERE puzzle_id = ? ORDER BY hint_order ASC')
          .bind(row.id)
          .all<{ order: number; text: string }>();

        return {
          id: row.id,
          schema_version: row.schema_version,
          category: row.category,
          difficulty: row.difficulty,
          scheduled_date: row.scheduled_date,
          question: row.question,
          correct_answer: row.correct_answer,
          accepted_variants: JSON.parse(row.accepted_variants || '[]'),
          progressive_hints: hints.results || [],
          explanation: row.explanation,
          source_notes: row.source_notes,
          status: row.status,
          created_at: row.created_at,
          updated_at: row.updated_at
        };
      }
    } catch {
      // Fallback
    }
  }

  const custom = memoryStore.customPuzzles.get(id);
  if (custom) return custom;

  const found = SEED_PUZZLES.find((p) => p.id === id);
  return found ?? null;
}

/**
 * Fetches active sponsor for today's puzzle.
 */
export async function getActiveSponsorForPuzzle(puzzleId: string, scheduledDate: string, db?: D1Database): Promise<SponsorInfo | null> {
  if (db) {
    try {
      const row = await db
        .prepare(`
          SELECT s.name, s.logo_url, sc.campaign_tagline, sc.cta_url
          FROM sponsorship_campaigns sc
          JOIN sponsors s ON sc.sponsor_id = s.id
          WHERE sc.is_active = 1
            AND (sc.puzzle_id = ? OR (sc.start_date <= ? AND sc.end_date >= ?))
          LIMIT 1
        `)
        .bind(puzzleId, scheduledDate, scheduledDate)
        .first<any>();

      if (row) {
        return {
          name: row.name,
          logoUrl: row.logo_url,
          tagline: row.campaign_tagline,
          ctaUrl: row.cta_url
        };
      }
    } catch {
      // Fallback
    }
  }

  return {
    name: 'Castrol Cricket',
    tagline: 'Official Performance Partner of The Daily Wicket',
    ctaUrl: 'https://gamepad.win'
  };
}

export function sanitizePuzzleForPlayer(
  puzzle: PuzzleRecord,
  attemptsCount: number,
  isCompleted: boolean = false,
  sponsor?: SponsorInfo | null
): PublicPuzzleDTO & { sponsor?: SponsorInfo | null } {
  // Revealed hints: show hints up to the count of failed attempts
  const revealedHints = puzzle.progressive_hints.filter((h) => h.order <= attemptsCount);

  return {
    id: puzzle.id,
    category: puzzle.category,
    categoryLabel: CATEGORY_LABELS[puzzle.category] ?? puzzle.category,
    difficulty: puzzle.difficulty,
    scheduledDate: puzzle.scheduled_date,
    question: puzzle.question,
    revealedHints,
    totalHints: puzzle.progressive_hints.length,
    attemptsCount,
    maxAttempts: MAX_ATTEMPTS,
    isCompleted,
    sponsor: sponsor ?? null
  };
}

/**
 * Concedes / declares a puzzle for the player, revealing the result.
 */
export async function concedePuzzle(
  puzzle: PuzzleRecord,
  playerId: string,
  timeTakenSeconds: number = 0,
  db?: D1Database,
  env?: Env
) {
  const attemptKey = `${puzzle.id}:${playerId}`;
  const existingAttempts = memoryStore.attempts.get(attemptKey) ?? [];

  // Fill up remaining attempts as missed
  while (existingAttempts.length < MAX_ATTEMPTS) {
    existingAttempts.push({
      attemptNumber: existingAttempts.length + 1,
      guess: 'Declared / Conceded',
      isCorrect: false
    });
  }
  memoryStore.attempts.set(attemptKey, existingAttempts);

  return submitGuessAttempt(
    puzzle,
    playerId,
    'Declared / Conceded',
    timeTakenSeconds,
    db,
    true,
    env
  );
}

/**
 * Submits a guess attempt, validates server-side, updates state, and returns response.
 */
export async function submitGuessAttempt(
  puzzle: PuzzleRecord,
  playerId: string,
  guess: string,
  timeTakenSeconds: number = 0,
  db?: D1Database,
  isConcede: boolean = false,
  env?: Env
) {
  const player = await ensurePlayer(playerId, db);

  const attemptKey = `${puzzle.id}:${playerId}`;
  let existingAttempts = memoryStore.attempts.get(attemptKey) ?? [];

  if (isConcede) {
    // If concede, mark as lost
    existingAttempts = [
      { attemptNumber: 1, guess: 'Declared', isCorrect: false },
      { attemptNumber: 2, guess: 'Declared', isCorrect: false },
      { attemptNumber: 3, guess: 'Declared', isCorrect: false },
      { attemptNumber: 4, guess: 'Declared', isCorrect: false },
      { attemptNumber: 5, guess: 'Declared', isCorrect: false },
      { attemptNumber: 6, guess: 'Declared', isCorrect: false }
    ];
    memoryStore.attempts.set(attemptKey, existingAttempts);
  }

  const isAlreadyWon = existingAttempts.some((a) => a.isCorrect);
  if (!isConcede && isAlreadyWon) {
    throw new Error('Puzzle already solved');
  }

  if (!isConcede && existingAttempts.length >= MAX_ATTEMPTS) {
    throw new Error('Maximum attempts already exhausted for this puzzle');
  }

  let attemptNumber = existingAttempts.length;
  let isCorrect = false;

  if (!isConcede) {
    attemptNumber = existingAttempts.length + 1;
    isCorrect = isGuessCorrect(guess, puzzle.correct_answer, puzzle.accepted_variants);

    existingAttempts.push({
      attemptNumber,
      guess,
      isCorrect
    });
    memoryStore.attempts.set(attemptKey, existingAttempts);
  }

  const attemptsUsed = existingAttempts.length;
  const attemptsLeft = MAX_ATTEMPTS - attemptsUsed;
  const isTerminal = isCorrect || attemptsLeft === 0 || isConcede;

  let unlockedHint: ProgressiveHint | undefined;
  if (!isCorrect && attemptsLeft > 0 && !isConcede) {
    unlockedHint = puzzle.progressive_hints.find((h) => h.order === attemptNumber);
  }

  let terminalResult: TerminalResultDTO | undefined;

  if (isTerminal) {
    const status = isCorrect ? 'WON' : 'LOST';
    const score = isCorrect ? calculateScore(attemptNumber, timeTakenSeconds) : 0;
    const weeklyPoints = calculateWeeklyPoints(attemptNumber, isCorrect);

    // Track guess distribution
    if (isCorrect) {
      const dist = memoryStore.guessDistribution.get(playerId) ?? { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
      dist[attemptNumber] = (dist[attemptNumber] || 0) + 1;
      memoryStore.guessDistribution.set(playerId, dist);
    }

    // Calculate streak
    const playerStreak = memoryStore.streaks.get(playerId) ?? {
      current: 0,
      max: 0,
      played: 0,
      wins: 0,
      lastDate: null
    };

    const nextStreak = calculateNextStreak({
      lastPlayedDate: playerStreak.lastDate,
      currentPlayDate: puzzle.scheduled_date,
      won: isCorrect,
      currentStreak: playerStreak.current,
      maxStreak: playerStreak.max,
      totalGamesPlayed: playerStreak.played,
      totalWins: playerStreak.wins
    });

    memoryStore.streaks.set(playerId, {
      current: nextStreak.currentStreak,
      max: nextStreak.maxStreak,
      played: nextStreak.totalGamesPlayed,
      wins: nextStreak.totalWins,
      lastDate: nextStreak.lastPlayedDate
    });

    // Update weekly scores
    const currentWeekly = memoryStore.weeklyScores.get(playerId) ?? {
      playerId,
      nickname: player.nickname,
      totalScore: 0,
      puzzlesSolved: 0,
      totalAttempts: 0,
      totalTimeSeconds: 0,
      lastSolvedAt: null
    };

    currentWeekly.totalScore += weeklyPoints;
    if (isCorrect) {
      currentWeekly.puzzlesSolved += 1;
      currentWeekly.totalAttempts += attemptNumber;
      currentWeekly.totalTimeSeconds += timeTakenSeconds;
      currentWeekly.lastSolvedAt = new Date().toISOString();
    }
    memoryStore.weeklyScores.set(playerId, currentWeekly);

    const shareDomain = env?.WEB_APP_URL
      ? env.WEB_APP_URL.replace(/^https?:\/\//, '').replace(/\/+$/, '')
      : (env?.APP_DOMAIN || 'play.gamepad.win');

    const shareGrid = generateShareGrid({
      puzzleIdOrNumber: puzzle.scheduled_date,
      attempts: existingAttempts.map((a) => ({ isCorrect: a.isCorrect })),
      streakDays: nextStreak.currentStreak,
      domain: shareDomain
    });

    terminalResult = {
      status,
      correctAnswer: puzzle.correct_answer,
      explanation: puzzle.explanation,
      sourceNotes: puzzle.source_notes,
      score,
      attemptsCount: attemptsUsed,
      timeTakenSeconds,
      shareGrid,
      streak: {
        current: nextStreak.currentStreak,
        max: nextStreak.maxStreak
      }
    };

    memoryStore.dailyResults.set(attemptKey, terminalResult);

    // Persist to D1 if connected
    if (db) {
      try {
        const resultId = `res_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const now = new Date().toISOString();
        await db
          .prepare(
            'INSERT OR REPLACE INTO daily_results (id, puzzle_id, player_id, status, attempts_count, score, time_taken_seconds, share_grid, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
          )
          .bind(
            resultId,
            puzzle.id,
            playerId,
            status,
            attemptsUsed,
            score,
            timeTakenSeconds,
            shareGrid,
            now
          )
          .run();

        // Update or insert weekly_scores in D1
        const week = getCurrentWeekRange();
        await db
          .prepare(`
            INSERT INTO weekly_scores (id, competition_id, player_id, total_score, puzzles_solved, total_attempts, total_time_seconds, last_solved_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(competition_id, player_id) DO UPDATE SET
              total_score = total_score + excluded.total_score,
              puzzles_solved = puzzles_solved + excluded.puzzles_solved,
              total_attempts = total_attempts + excluded.total_attempts,
              total_time_seconds = total_time_seconds + excluded.total_time_seconds,
              last_solved_at = excluded.last_solved_at,
              updated_at = excluded.updated_at
          `)
          .bind(
            `ws_${week.year}_w${week.weekNumber}_${playerId}`,
            `comp_${week.year}_w${week.weekNumber}`,
            playerId,
            weeklyPoints,
            isCorrect ? 1 : 0,
            isCorrect ? attemptNumber : 0,
            isCorrect ? timeTakenSeconds : 0,
            isCorrect ? now : null,
            now
          )
          .run();
      } catch {
        // Continue
      }
    }
  }

  return {
    isCorrect,
    attemptsUsed,
    attemptsLeft,
    unlockedHint,
    terminalResult
  };
}
