import { SEED_PUZZLES } from '@crickiq/content';
import {
  PuzzleRecord,
  PublicPuzzleDTO,
  ProgressiveHint,
  TerminalResultDTO,
  MAX_ATTEMPTS,
  CATEGORY_LABELS
} from '@crickiq/shared';
import {
  isGuessCorrect,
  calculateScore,
  calculateNextStreak,
  generateShareGrid
} from '@crickiq/game-engine';

export interface Env {
  DB?: D1Database;
  ENVIRONMENT?: string;
  APP_DOMAIN?: string;
}

// In-memory fallback repository for local/testing when D1 is not bound
class InMemoryStore {
  players: Map<string, { id: string; nickname: string; createdAt: string }> = new Map();
  attempts: Map<string, Array<{ attemptNumber: number; guess: string; isCorrect: boolean }>> = new Map();
  dailyResults: Map<string, TerminalResultDTO> = new Map();
  streaks: Map<string, { current: number; max: number; played: number; wins: number; lastDate: string | null }> = new Map();
  challenges: Map<string, { code: string; puzzleId: string; score: number; attempts: number }> = new Map();
}

const memoryStore = new InMemoryStore();

/**
 * Returns today's UTC date in YYYY-MM-DD format.
 */
export function getTodayUTCDate(): string {
  const now = new Date();
  return now.toISOString().split('T')[0]!;
}

/**
 * Fetches a puzzle definition (seed fallback or D1).
 */
export async function getPuzzleByScheduledDate(dateStr: string, db?: D1Database): Promise<PuzzleRecord | null> {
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
      // Fall through to memory/seed
    }
  }

  // Fallback to static seed datasets
  const found = SEED_PUZZLES.find((p) => p.scheduled_date === dateStr);
  return found ?? SEED_PUZZLES[0] ?? null;
}

/**
 * Fetches puzzle by ID.
 */
export async function getPuzzleById(id: string, db?: D1Database): Promise<PuzzleRecord | null> {
  const found = SEED_PUZZLES.find((p) => p.id === id);
  return found ?? null;
}

/**
 * Ensures player exists in store.
 */
export async function ensurePlayer(playerId: string, db?: D1Database) {
  if (!memoryStore.players.has(playerId)) {
    memoryStore.players.set(playerId, {
      id: playerId,
      nickname: `Player_${playerId.slice(0, 5)}`,
      createdAt: new Date().toISOString()
    });
  }

  if (db) {
    try {
      const now = new Date().toISOString();
      await db
        .prepare('INSERT OR IGNORE INTO players (id, nickname, is_anonymous, created_at, updated_at) VALUES (?, ?, 1, ?, ?)')
        .bind(playerId, `Player_${playerId.slice(0, 5)}`, now, now)
        .run();
    } catch {
      // Ignore
    }
  }
}

/**
 * Sanitizes a puzzle for client delivery — NEVER LEAKS THE ANSWER!
 */
export function sanitizePuzzleForPlayer(
  puzzle: PuzzleRecord,
  attemptsCount: number,
  isCompleted: boolean = false
): PublicPuzzleDTO {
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
    isCompleted
  };
}

/**
 * Submits a guess attempt, validates server-side, updates state, and returns response.
 */
export async function submitGuessAttempt(
  puzzle: PuzzleRecord,
  playerId: string,
  guess: string,
  timeTakenSeconds: number = 0,
  db?: D1Database
) {
  await ensurePlayer(playerId, db);

  const attemptKey = `${puzzle.id}:${playerId}`;
  const existingAttempts = memoryStore.attempts.get(attemptKey) ?? [];

  if (existingAttempts.length >= MAX_ATTEMPTS) {
    throw new Error('Maximum attempts already exhausted for this puzzle');
  }

  const isAlreadyWon = existingAttempts.some((a) => a.isCorrect);
  if (isAlreadyWon) {
    throw new Error('Puzzle already solved');
  }

  const attemptNumber = existingAttempts.length + 1;
  const isCorrect = isGuessCorrect(guess, puzzle.correct_answer, puzzle.accepted_variants);

  existingAttempts.push({
    attemptNumber,
    guess,
    isCorrect
  });
  memoryStore.attempts.set(attemptKey, existingAttempts);

  const attemptsUsed = existingAttempts.length;
  const attemptsLeft = MAX_ATTEMPTS - attemptsUsed;
  const isTerminal = isCorrect || attemptsLeft === 0;

  let unlockedHint: ProgressiveHint | undefined;
  if (!isCorrect && attemptsLeft > 0) {
    unlockedHint = puzzle.progressive_hints.find((h) => h.order === attemptNumber);
  }

  let terminalResult: TerminalResultDTO | undefined;

  if (isTerminal) {
    const status = isCorrect ? 'WON' : 'LOST';
    const score = isCorrect ? calculateScore(attemptNumber, timeTakenSeconds) : 0;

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

    const shareGrid = generateShareGrid({
      puzzleIdOrNumber: puzzle.scheduled_date,
      attempts: existingAttempts.map((a) => ({ isCorrect: a.isCorrect })),
      streakDays: nextStreak.currentStreak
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
            new Date().toISOString()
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

/**
 * Retrieves player stats.
 */
export async function getPlayerStats(playerId: string, db?: D1Database) {
  const streak = memoryStore.streaks.get(playerId) ?? {
    current: 0,
    max: 0,
    played: 0,
    wins: 0,
    lastDate: null
  };

  const winRate = streak.played > 0 ? Math.round((streak.wins / streak.played) * 100) : 0;

  return {
    playerId,
    currentStreak: streak.current,
    maxStreak: streak.max,
    totalPlayed: streak.played,
    totalWins: streak.wins,
    winRate,
    guessDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
    lastPlayedDate: streak.lastDate
  };
}

/**
 * Creates a friend challenge link.
 */
export async function createChallenge(
  puzzleId: string,
  playerId: string,
  score: number,
  attempts: number
) {
  const code = `ch_${Math.random().toString(36).substring(2, 8)}`;
  const challenge = {
    code,
    puzzleId,
    score,
    attempts
  };
  memoryStore.challenges.set(code, challenge);
  return challenge;
}

/**
 * Fetches challenge by code.
 */
export async function getChallenge(code: string) {
  return memoryStore.challenges.get(code) ?? null;
}
