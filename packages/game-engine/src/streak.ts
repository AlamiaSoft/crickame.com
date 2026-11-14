import type { DailyGameCompletionFact } from './platform-streaks';

export interface StreakCalculationInput {
  lastPlayedDate: string | null; // YYYY-MM-DD
  currentPlayDate: string;       // YYYY-MM-DD
  won: boolean;
  currentStreak: number;
  maxStreak: number;
  totalGamesPlayed: number;
  totalWins: number;
}

export interface StreakCalculationOutput {
  currentStreak: number;
  maxStreak: number;
  totalGamesPlayed: number;
  totalWins: number;
  lastPlayedDate: string;
}

/**
 * Calculates updated streaks strictly following UTC day continuity.
 */
export function calculateNextStreak(input: StreakCalculationInput): StreakCalculationOutput {
  const {
    lastPlayedDate,
    currentPlayDate,
    won,
    currentStreak,
    maxStreak,
    totalGamesPlayed,
    totalWins
  } = input;

  const newTotalGames = totalGamesPlayed + 1;
  const newTotalWins = won ? totalWins + 1 : totalWins;

  if (!won) {
    return {
      currentStreak: 0,
      maxStreak,
      totalGamesPlayed: newTotalGames,
      totalWins: newTotalWins,
      lastPlayedDate: currentPlayDate
    };
  }

  // If player already played today, do not increment streak again
  if (lastPlayedDate === currentPlayDate) {
    return {
      currentStreak,
      maxStreak,
      totalGamesPlayed,
      totalWins,
      lastPlayedDate: currentPlayDate
    };
  }

  // Check if last played was yesterday
  let isConsecutive = false;
  if (lastPlayedDate) {
    const lastDate = new Date(`${lastPlayedDate}T00:00:00Z`);
    const currDate = new Date(`${currentPlayDate}T00:00:00Z`);
    const diffMs = currDate.getTime() - lastDate.getTime();
    const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays === 1) {
      isConsecutive = true;
    }
  } else {
    // First game ever won!
    isConsecutive = true;
  }

  const newCurrentStreak = isConsecutive ? currentStreak + 1 : 1;
  const newMaxStreak = Math.max(maxStreak, newCurrentStreak);

  return {
    currentStreak: newCurrentStreak,
    maxStreak: newMaxStreak,
    totalGamesPlayed: newTotalGames,
    totalWins: newTotalWins,
    lastPlayedDate: currentPlayDate
  };
}

/**
 * Calculates continuous consecutive streaks from an array of UTC dates (YYYY-MM-DD).
 * Deduplicates multiple plays on the same date and verifies calendar day continuity.
 */
export function calculateStreakFromDates(
  solvedDates: string[],
  todayUTC: string
): { currentStreak: number; maxStreak: number; playedToday: boolean } {
  if (!solvedDates || solvedDates.length === 0) {
    return { currentStreak: 0, maxStreak: 0, playedToday: false };
  }

  // Deduplicate and sort dates ascending
  const uniqueDates = Array.from(new Set(solvedDates.filter(Boolean))).sort();
  if (uniqueDates.length === 0) {
    return { currentStreak: 0, maxStreak: 0, playedToday: false };
  }

  function getDayDiff(dateStr1: string, dateStr2: string): number {
    const d1 = new Date(`${dateStr1}T00:00:00Z`).getTime();
    const d2 = new Date(`${dateStr2}T00:00:00Z`).getTime();
    return Math.round((d2 - d1) / 86400000);
  }

  // Calculate maximum consecutive streak across player history
  let maxStreak = 0;
  let running = 0;
  for (let i = 0; i < uniqueDates.length; i++) {
    if (i === 0) {
      running = 1;
    } else {
      const diff = getDayDiff(uniqueDates[i - 1]!, uniqueDates[i]!);
      if (diff === 1) {
        running += 1;
      } else if (diff > 1) {
        running = 1;
      }
    }
    if (running > maxStreak) {
      maxStreak = running;
    }
  }

  // Calculate current streak relative to todayUTC
  const playedToday = uniqueDates.includes(todayUTC);
  const lastDate = uniqueDates[uniqueDates.length - 1]!;
  const diffFromToday = getDayDiff(lastDate, todayUTC);

  let currentStreak = 0;
  if (diffFromToday === 0 || diffFromToday === 1) {
    currentStreak = 1;
    for (let i = uniqueDates.length - 1; i > 0; i--) {
      if (getDayDiff(uniqueDates[i - 1]!, uniqueDates[i]!) === 1) {
        currentStreak += 1;
      } else {
        break;
      }
    }
  } else {
    currentStreak = 0;
  }

  return {
    currentStreak,
    maxStreak: Math.max(maxStreak, currentStreak),
    playedToday
  };
}

export interface TwoTierStreakResult {
  platformDaily: {
    currentStreak: number;
    maxStreak: number;
    playedToday: boolean;
    solvedDatesCount: number;
  };
  grandSlam: {
    currentStreak: number;
    maxStreak: number;
    completedToday: boolean;
    grandSlamDatesCount: number;
  };
}

/**
 * Calculates Two-Tier Streaks per Phase 06 Guidelines:
 * 1. Platform Daily Streak: Solved >= 1 eligible daily game on a UTC date.
 * 2. Grand Slam Streak: Solved ALL 4 eligible daily games on the same UTC date.
 */
export function calculateTwoTierStreaks(
  facts: DailyGameCompletionFact[],
  todayUTC: string,
  eligibleGames: string[] = ['crickiq', 'gridlock', 'minefield', 'codebreak']
): TwoTierStreakResult {
  const wonFacts = (facts || []).filter((f) => f.won);

  // Group by date -> set of won game IDs
  const dateGameMap = new Map<string, Set<string>>();
  for (const f of wonFacts) {
    if (!eligibleGames.includes(f.gameId)) continue;
    let set = dateGameMap.get(f.challengeDate);
    if (!set) {
      set = new Set<string>();
      dateGameMap.set(f.challengeDate, set);
    }
    set.add(f.gameId);
  }

  const platformDates: string[] = [];
  const grandSlamDates: string[] = [];

  for (const [date, gamesWon] of dateGameMap.entries()) {
    if (gamesWon.size >= 1) {
      platformDates.push(date);
    }
    if (eligibleGames.every((g) => gamesWon.has(g))) {
      grandSlamDates.push(date);
    }
  }

  const platformStreak = calculateStreakFromDates(platformDates, todayUTC);
  const grandSlamStreak = calculateStreakFromDates(grandSlamDates, todayUTC);

  return {
    platformDaily: {
      currentStreak: platformStreak.currentStreak,
      maxStreak: platformStreak.maxStreak,
      playedToday: platformStreak.playedToday,
      solvedDatesCount: platformDates.length
    },
    grandSlam: {
      currentStreak: grandSlamStreak.currentStreak,
      maxStreak: grandSlamStreak.maxStreak,
      completedToday: grandSlamStreak.playedToday,
      grandSlamDatesCount: grandSlamDates.length
    }
  };
}
