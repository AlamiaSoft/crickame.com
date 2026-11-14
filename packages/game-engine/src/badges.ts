/**
 * Platform Trophy Room & Achievement Evaluator.
 * Preserves the 6 legacy Cricket badges and adds 4 platform-wide achievements (10 total).
 */

import type { PlatformStreakResult } from './platform-streaks';

export interface BadgeDefinition {
  id: string;
  title: string;
  description: string;
  category: 'cricket' | 'platform';
  target: number;
  unlocked: boolean;
  progress: number;
}

export interface PlayerCareerInput {
  // Legacy cricket facts
  cricketStreak: number;
  cricketTotalPlayed: number;
  cricketTotalWins: number;
  cricketGuessDistribution: Record<number, number>;
  cricketDuelsWon: number;

  // Platform facts
  platformStreaks: PlatformStreakResult;
  perGameWins: Record<string, number>;
}

export function evaluatePlatformBadges(input: PlayerCareerInput): BadgeDefinition[] {
  const {
    cricketStreak,
    cricketTotalPlayed,
    cricketTotalWins,
    cricketGuessDistribution,
    cricketDuelsWon,
    platformStreaks,
    perGameWins
  } = input;

  const fourGameIds = ['crickiq', 'gridlock', 'minefield', 'codebreak'];
  const minWinsAcrossAllFour = Math.min(
    ...fourGameIds.map((id) => perGameWins[id] || 0)
  );

  return [
    // --- 6 Legacy Cricket Badges (Preserved) ---
    {
      id: 'hat_trick',
      title: 'Hat-trick Master',
      description: 'Solve 3 consecutive daily wickets in ≤ 3 deliveries.',
      category: 'cricket',
      unlocked: cricketStreak >= 3,
      progress: Math.min(3, cricketStreak),
      target: 3
    },
    {
      id: 'walking_cricinfo',
      title: 'Walking Cricinfo',
      description: 'Cracked mystery bowler on delivery #1 with no clues.',
      category: 'cricket',
      unlocked: (cricketGuessDistribution[1] || 0) >= 1,
      progress: (cricketGuessDistribution[1] || 0) >= 1 ? 1 : 0,
      target: 1
    },
    {
      id: 'banter_champion',
      title: 'Banter Champion',
      description: 'Won 15 head-to-head cricket duels.',
      category: 'cricket',
      unlocked: cricketDuelsWon >= 15,
      progress: Math.min(15, cricketDuelsWon),
      target: 15
    },
    {
      id: 'night_watchman',
      title: 'Night Watchman',
      description: 'Solved within 5 mins of midnight drop.',
      category: 'cricket',
      unlocked: false,
      progress: 0,
      target: 1
    },
    {
      id: 'century_club',
      title: 'Century Club',
      description: 'Complete 100 Daily Wickets.',
      category: 'cricket',
      unlocked: cricketTotalPlayed >= 100,
      progress: Math.min(100, cricketTotalPlayed),
      target: 100
    },
    {
      id: 'subcontinent_pro',
      title: 'Subcontinent Pro',
      description: 'Identify 25 IND/PAK/SL/BAN legends.',
      category: 'cricket',
      unlocked: cricketTotalWins >= 25,
      progress: Math.min(25, cricketTotalWins),
      target: 25
    },

    // --- 4 Platform-Wide Badges ---
    {
      id: 'daily_regular',
      title: 'Daily Regular',
      description: 'Maintain a 3-day platform streak across any games.',
      category: 'platform',
      unlocked: platformStreaks.platformStreak.max >= 3,
      progress: Math.min(3, platformStreaks.platformStreak.max),
      target: 3
    },
    {
      id: 'grand_slam_architect',
      title: 'Grand Slam Architect',
      description: 'Solve all 4 daily games on the same UTC date.',
      category: 'platform',
      unlocked: platformStreaks.grandSlamDaysCount >= 1,
      progress: Math.min(1, platformStreaks.grandSlamDaysCount),
      target: 1
    },
    {
      id: 'grand_slam_streak',
      title: 'Grand Slam Streak',
      description: 'Achieve back-to-back Grand Slams (all 4 games, 2 consecutive days).',
      category: 'platform',
      unlocked: platformStreaks.grandSlamStreak.max >= 2,
      progress: Math.min(2, platformStreaks.grandSlamStreak.max),
      target: 2
    },
    {
      id: 'four_corners',
      title: 'Four Corners',
      description: 'Achieve at least 5 wins across each of the 4 daily games.',
      category: 'platform',
      unlocked: minWinsAcrossAllFour >= 5,
      progress: Math.min(5, minWinsAcrossAllFour),
      target: 5
    }
  ];
}
