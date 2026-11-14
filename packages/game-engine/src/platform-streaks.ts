/**
 * Pure deterministic multi-game platform streak & completion aggregator.
 * Strictly adheres to UTC calendar date boundaries.
 */

export interface DailyGameCompletionFact {
  gameId: string;
  challengeDate: string; // YYYY-MM-DD
  won: boolean;
  score: number;
  durationSeconds: number;
}

export interface PlatformStreakSummary {
  current: number;
  max: number;
  lastDate: string | null;
}

export interface PlatformStreakResult {
  platformStreak: PlatformStreakSummary;
  grandSlamStreak: PlatformStreakSummary;
  today: {
    date: string;
    totalEligible: number;
    completedCount: number;
    wonCount: number;
    isGrandSlam: boolean;
  };
  historyDaysCount: number;
  grandSlamDaysCount: number;
}

function parseUTCDate(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Date.UTC(y!, m! - 1, d!);
}

function isNextCalendarDay(prevDateStr: string, nextDateStr: string): boolean {
  const prevMs = parseUTCDate(prevDateStr);
  const nextMs = parseUTCDate(nextDateStr);
  const diffDays = Math.round((nextMs - prevMs) / (1000 * 60 * 60 * 24));
  return diffDays === 1;
}

function getYesterdayUTC(todayStr: string): string {
  const todayMs = parseUTCDate(todayStr);
  const yesterday = new Date(todayMs - 86400000);
  return yesterday.toISOString().split('T')[0]!;
}

export function computePlatformStreaks(
  facts: DailyGameCompletionFact[],
  activeGameIds: string[],
  todayUTC: string
): PlatformStreakResult {
  const eligibleGameSet = new Set(activeGameIds);
  const totalEligible = eligibleGameSet.size;

  // Group qualifying wins by UTC date
  const winsByDate = new Map<string, Set<string>>();
  facts.forEach((fact) => {
    if (!fact.won || !eligibleGameSet.has(fact.gameId)) return;
    let set = winsByDate.get(fact.challengeDate);
    if (!set) {
      set = new Set<string>();
      winsByDate.set(fact.challengeDate, set);
    }
    set.add(fact.gameId);
  });

  // Calculate platform streak (dates with >= 1 game won)
  const platformDates = Array.from(winsByDate.keys()).sort();
  let maxPlatformStreak = 0;
  let runningPlatformStreak = 0;
  let lastPlatformDate: string | null = null;

  for (let i = 0; i < platformDates.length; i++) {
    const curDate = platformDates[i]!;
    if (i === 0 || !isNextCalendarDay(platformDates[i - 1]!, curDate)) {
      runningPlatformStreak = 1;
    } else {
      runningPlatformStreak += 1;
    }
    if (runningPlatformStreak > maxPlatformStreak) {
      maxPlatformStreak = runningPlatformStreak;
    }
    lastPlatformDate = curDate;
  }

  // Current platform streak: active if played today or yesterday
  const yesterdayStr = getYesterdayUTC(todayUTC);
  let currentPlatformStreak = 0;
  if (lastPlatformDate === todayUTC || lastPlatformDate === yesterdayStr) {
    currentPlatformStreak = runningPlatformStreak;
  }

  // Calculate Grand Slam streak (dates where ALL eligible games won)
  const grandSlamDates = platformDates.filter((date) => {
    const wonGames = winsByDate.get(date);
    return wonGames && wonGames.size >= totalEligible;
  });

  let maxGrandSlamStreak = 0;
  let runningGrandSlamStreak = 0;
  let lastGrandSlamDate: string | null = null;

  for (let i = 0; i < grandSlamDates.length; i++) {
    const curDate = grandSlamDates[i]!;
    if (i === 0 || !isNextCalendarDay(grandSlamDates[i - 1]!, curDate)) {
      runningGrandSlamStreak = 1;
    } else {
      runningGrandSlamStreak += 1;
    }
    if (runningGrandSlamStreak > maxGrandSlamStreak) {
      maxGrandSlamStreak = runningGrandSlamStreak;
    }
    lastGrandSlamDate = curDate;
  }

  let currentGrandSlamStreak = 0;
  if (lastGrandSlamDate === todayUTC || lastGrandSlamDate === yesterdayStr) {
    currentGrandSlamStreak = runningGrandSlamStreak;
  }

  // Today stats
  const todayWonGames = winsByDate.get(todayUTC) || new Set<string>();
  const isTodayGrandSlam = totalEligible > 0 && todayWonGames.size >= totalEligible;

  return {
    platformStreak: {
      current: currentPlatformStreak,
      max: maxPlatformStreak,
      lastDate: lastPlatformDate
    },
    grandSlamStreak: {
      current: currentGrandSlamStreak,
      max: maxGrandSlamStreak,
      lastDate: lastGrandSlamDate
    },
    today: {
      date: todayUTC,
      totalEligible,
      completedCount: todayWonGames.size,
      wonCount: todayWonGames.size,
      isGrandSlam: isTodayGrandSlam
    },
    historyDaysCount: platformDates.length,
    grandSlamDaysCount: grandSlamDates.length
  };
}
