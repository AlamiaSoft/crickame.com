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
